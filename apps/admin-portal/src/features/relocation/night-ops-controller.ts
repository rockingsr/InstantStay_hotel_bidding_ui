// apps/admin-portal/src/features/relocation/night-ops-controller.ts
import { InStayHttpClient } from '@instay/auction-client';
import { formatPaiseToINR } from '@instay/shared-types/financials';
import { PaiseBidSchema } from '@instay/shared-types/schemas';

export const INITIAL_CONTINGENCY_FLOAT_PAISE = 2_500_000; // ₹25,000.00
export const GUEST_RELOCATION_CREDIT_PAISE = -50_000;     // -₹500.00 drawdown
export const DEFAULTING_HOTEL_NET_PENALTY_PAISE = -100_000; // -₹1,000.00 net penalty debit

export interface RelocationLedgerAudit {
  bookingId: string;
  defaultingPropertyId: string;
  backupPropertyId: string;
  originalEscrowBidPaise: number;            // e.g. +220,000 (₹2,200.00)
  backupHotelTariffPaise: number;            // e.g. +260,000 (₹2,600.00)
  tariffDifferentialSignedPaise: number;     // e.g. -40,000 (-₹400.00)
  guestInconvenienceCreditSignedPaise: number; // -50,000 (-₹500.00)
  totalFloatDrawdownSignedPaise: number;     // e.g. -90,000 (-₹900.00)
  remainingFloatBalancePaise: number;        // e.g. 2,410,000 (₹24,100.00)
  defaultingHotelNetPenaltySignedPaise: number; // -100,000 (-₹1,000.00)
  defaultingHotelTotalLiabilitySignedPaise: number; // e.g. -320,000 (-₹3,200.00)
  formatted: {
    originalEscrowBid: string;
    backupHotelTariff: string;
    tariffDifferential: string;
    guestInconvenienceCredit: string;
    totalFloatDrawdown: string;
    remainingFloatBalance: string;
    defaultingHotelNetPenalty: string;
    defaultingHotelTotalLiability: string;
  };
}

export interface NoShowDisputeResolution {
  bookingId: string;
  verdict: 'GUEST_ARRIVED_HOTEL_DEFAULT' | 'CONFIRMED_GUEST_NO_SHOW' | 'REQUIRES_NIGHT_OPS_CALL';
  penalizeHotel: boolean;
  refundGuestEscrow: boolean;
}

export class NightOpsController {
  private currentFloatBalancePaise = INITIAL_CONTINGENCY_FLOAT_PAISE;

  constructor(private readonly httpClient: InStayHttpClient) {}

  public getFloatBalancePaise(): number {
    return this.currentFloatBalancePaise;
  }

  public computeRelocationLedgerAudit(params: {
    bookingId: string;
    defaultingPropertyId: string;
    backupPropertyId: string;
    originalEscrowBidPaise: number;
    backupHotelTariffPaise: number;
  }): RelocationLedgerAudit {
    const origPaise = PaiseBidSchema.parse(params.originalEscrowBidPaise);
    const backupPaise = PaiseBidSchema.parse(params.backupHotelTariffPaise);

    // If backup hotel is more expensive, differential is a negative drawdown on the float wallet
    const positiveGap = Math.max(0, backupPaise - origPaise);
    const tariffDifferentialSignedPaise = positiveGap === 0 ? 0 : -positiveGap;
    const guestInconvenienceCreditSignedPaise = GUEST_RELOCATION_CREDIT_PAISE;
    const totalFloatDrawdownSignedPaise =
      tariffDifferentialSignedPaise + guestInconvenienceCreditSignedPaise;

    const remainingFloatBalancePaise =
      this.currentFloatBalancePaise + totalFloatDrawdownSignedPaise;

    if (remainingFloatBalancePaise < 0) {
      throw new Error('CONTINGENCY_FLOAT_INSUFFICIENT');
    }

    const defaultingHotelNetPenaltySignedPaise = DEFAULTING_HOTEL_NET_PENALTY_PAISE;
    const defaultingHotelTotalLiabilitySignedPaise =
      -origPaise + defaultingHotelNetPenaltySignedPaise;

    return {
      bookingId: params.bookingId,
      defaultingPropertyId: params.defaultingPropertyId,
      backupPropertyId: params.backupPropertyId,
      originalEscrowBidPaise: origPaise,
      backupHotelTariffPaise: backupPaise,
      tariffDifferentialSignedPaise,
      guestInconvenienceCreditSignedPaise,
      totalFloatDrawdownSignedPaise,
      remainingFloatBalancePaise,
      defaultingHotelNetPenaltySignedPaise,
      defaultingHotelTotalLiabilitySignedPaise,
      formatted: {
        originalEscrowBid: formatPaiseToINR(origPaise),
        backupHotelTariff: formatPaiseToINR(backupPaise),
        tariffDifferential: formatPaiseToINR(tariffDifferentialSignedPaise),
        guestInconvenienceCredit: formatPaiseToINR(guestInconvenienceCreditSignedPaise),
        totalFloatDrawdown: formatPaiseToINR(totalFloatDrawdownSignedPaise),
        remainingFloatBalance: formatPaiseToINR(remainingFloatBalancePaise),
        defaultingHotelNetPenalty: formatPaiseToINR(defaultingHotelNetPenaltySignedPaise),
        defaultingHotelTotalLiability: formatPaiseToINR(defaultingHotelTotalLiabilitySignedPaise),
      },
    };
  }

  public async executeOneClickGuestRelocation(params: {
    bookingId: string;
    defaultingPropertyId: string;
    backupPropertyId: string;
    originalEscrowBidPaise: number;
    backupHotelTariffPaise: number;
    nightOpsLeadId: string;
  }): Promise<RelocationLedgerAudit> {
    const audit = this.computeRelocationLedgerAudit(params);

    await this.httpClient.request<{ relocated: boolean }>(
      `/api/v1/admin/night-ops/relocate`,
      {
        method: 'POST',
        body: JSON.stringify({
          booking_id: params.bookingId,
          defaulting_property_id: params.defaultingPropertyId,
          backup_property_id: params.backupPropertyId,
          original_bid_paise: audit.originalEscrowBidPaise,
          backup_tariff_paise: audit.backupHotelTariffPaise,
          float_drawdown_signed_paise: audit.totalFloatDrawdownSignedPaise,
          hotel_penalty_signed_paise: audit.defaultingHotelNetPenaltySignedPaise,
          night_ops_lead_id: params.nightOpsLeadId,
        }),
      }
    );

    this.currentFloatBalancePaise = audit.remainingFloatBalancePaise;
    return audit;
  }

  /**
   * Anti-No-Show Dispute Protocol: Corroborates guest <100m GPS arrival signal
   * against tablet scan logs and Night Ops phone verification.
   */
  public resolveNoShowDispute(params: {
    bookingId: string;
    guestArrivalSignalWithin100m: boolean;
    kioskQrScanRecorded: boolean;
    nightOpsPhoneVerified?: 'HOTEL_DENIED_CHECKIN' | 'GUEST_DID_NOT_ARRIVE';
  }): NoShowDisputeResolution {
    if (params.kioskQrScanRecorded || (params.guestArrivalSignalWithin100m && params.nightOpsPhoneVerified === 'HOTEL_DENIED_CHECKIN')) {
      return {
        bookingId: params.bookingId,
        verdict: 'GUEST_ARRIVED_HOTEL_DEFAULT',
        penalizeHotel: true,
        refundGuestEscrow: true,
      };
    }
    if (!params.guestArrivalSignalWithin100m && params.nightOpsPhoneVerified === 'GUEST_DID_NOT_ARRIVE') {
      return {
        bookingId: params.bookingId,
        verdict: 'CONFIRMED_GUEST_NO_SHOW',
        penalizeHotel: false,
        refundGuestEscrow: false,
      };
    }
    return {
      bookingId: params.bookingId,
      verdict: 'REQUIRES_NIGHT_OPS_CALL',
      penalizeHotel: false,
      refundGuestEscrow: false,
    };
  }
}
