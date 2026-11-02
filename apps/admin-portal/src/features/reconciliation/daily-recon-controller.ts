// apps/admin-portal/src/features/reconciliation/daily-recon-controller.ts
import {
  calculateV61Breakdown,
  formatPaiseToINR,
} from '@instay/shared-types/financials';
import { validateIndianGstin } from '@instay/shared-types/gstin';
import { nowServerMs } from '@instay/shared-types/business-date';

export interface GatewayEscrowRecord {
  paymentOrderId: string;
  bookingId: string;
  capturedGrossPaise: number;
}

export interface DatabaseBookingRecord {
  bookingId: string;
  paymentOrderId: string;
  propertyId: string;
  hotelGstin: string;
  hotelPan: string;
  status: 'CONFIRMED' | 'EXPIRED' | 'REFUND_PENDING';
  grossBidPaise: number;
  exemptSec194O?: boolean;
}

export interface ReconciliationDiscrepancy {
  bookingId: string;
  paymentOrderId: string;
  type: 'CAPTURED_IN_GATEWAY_NOT_CONFIRMED_IN_DB' | 'AMOUNT_MISMATCH' | 'CONFIRMED_WITHOUT_GATEWAY_CAPTURE';
  gatewayPaise: number;
  dbPaise: number;
}

export class DailyReconciliationController {
  public run0700AmDiscrepancyAudit(
    gatewayRecords: readonly GatewayEscrowRecord[],
    dbRecords: readonly DatabaseBookingRecord[]
  ): {
    isClean: boolean;
    discrepancies: ReconciliationDiscrepancy[];
  } {
    const discrepancies: ReconciliationDiscrepancy[] = [];
    const gatewayMap = new Map<string, GatewayEscrowRecord>();
    for (const gw of gatewayRecords) {
      gatewayMap.set(gw.bookingId, gw);
    }

    const dbMap = new Map<string, DatabaseBookingRecord>();
    for (const db of dbRecords) {
      dbMap.set(db.bookingId, db);
      const gw = gatewayMap.get(db.bookingId);
      if (db.status === 'CONFIRMED' && !gw) {
        discrepancies.push({
          bookingId: db.bookingId,
          paymentOrderId: db.paymentOrderId,
          type: 'CONFIRMED_WITHOUT_GATEWAY_CAPTURE',
          gatewayPaise: 0,
          dbPaise: db.grossBidPaise,
        });
      } else if (gw && db.status !== 'CONFIRMED') {
        discrepancies.push({
          bookingId: db.bookingId,
          paymentOrderId: gw.paymentOrderId,
          type: 'CAPTURED_IN_GATEWAY_NOT_CONFIRMED_IN_DB',
          gatewayPaise: gw.capturedGrossPaise,
          dbPaise: db.grossBidPaise,
        });
      } else if (gw && gw.capturedGrossPaise !== db.grossBidPaise) {
        discrepancies.push({
          bookingId: db.bookingId,
          paymentOrderId: gw.paymentOrderId,
          type: 'AMOUNT_MISMATCH',
          gatewayPaise: gw.capturedGrossPaise,
          dbPaise: db.grossBidPaise,
        });
      }
    }

    return {
      isClean: discrepancies.length === 0,
      discrepancies,
    };
  }

  public generateStatutoryTaxExports(
    confirmedBookings: readonly DatabaseBookingRecord[]
  ): {
    gstr8TcsCsv: string;
    form26QTdsCsv: string;
    totalTcsPaise: number;
    totalTdsPaise: number;
    totalNetBankRemittancePaise: number;
    formattedTotalNetRemittanceINR: string;
  } {
    const gstr8Header = 'booking_id,property_id,hotel_gstin,base_tariff_paise,tcs_sec52_0_5pct_paise';
    const form26QHeader = 'booking_id,property_id,hotel_pan,gross_bid_paise,tds_sec194o_0_1pct_paise';

    const gstr8Rows: string[] = [];
    const form26QRows: string[] = [];

    let totalTcsPaise = 0;
    let totalTdsPaise = 0;
    let totalNetBankRemittancePaise = 0;

    for (const b of confirmedBookings) {
      if (b.status !== 'CONFIRMED') continue;
      const calc = calculateV61Breakdown(b.grossBidPaise, Boolean(b.exemptSec194O));
      totalTcsPaise += calc.tcsSec52Paise;
      totalTdsPaise += calc.tdsSec194OPaise;
      totalNetBankRemittancePaise += calc.netHotelPayoutPaise;

      gstr8Rows.push(
        `${b.bookingId},${b.propertyId},${b.hotelGstin},${calc.baseTariffPaise},${calc.tcsSec52Paise}`
      );
      form26QRows.push(
        `${b.bookingId},${b.propertyId},${b.hotelPan},${calc.grossBidPaise},${calc.tdsSec194OPaise}`
      );
    }

    return {
      gstr8TcsCsv: [gstr8Header, ...gstr8Rows].join('\n'),
      form26QTdsCsv: [form26QHeader, ...form26QRows].join('\n'),
      totalTcsPaise,
      totalTdsPaise,
      totalNetBankRemittancePaise,
      formattedTotalNetRemittanceINR: formatPaiseToINR(totalNetBankRemittancePaise),
    };
  }

  /**
   * Validates Partner GSTIN (strictly requiring Uttar Pradesh '09' for Bareilly v1 pilot)
   * and computes the 72-hour onboarding magic link expiry timestamp.
   */
  public approvePartnerKycAndProvisionMagicLink(params: {
    propertyId: string;
    gstin: string;
    bankAccountVerified: boolean;
    overrideNowEpochMs?: number;
  }): {
    approved: true;
    normalizedGstin: string;
    pan: string;
    magicLinkExpiresAtEpochMs: number;
  } {
    if (!params.bankAccountVerified) {
      throw new Error('PARTNER_BANK_ACCOUNT_UNVERIFIED');
    }
    const check = validateIndianGstin(params.gstin);
    if (!check.valid || !check.pan || !check.stateCode) {
      throw new Error(`INVALID_PARTNER_GSTIN:${check.reason ?? 'UNKNOWN'}`);
    }
    if (check.stateCode !== '09') {
      throw new Error(`UNSUPPORTED_PILOT_STATE_CODE:${check.stateCode}`);
    }

    const baseNowMs = params.overrideNowEpochMs ?? nowServerMs();
    const seventyTwoHoursMs = 72 * 60 * 60 * 1000;

    return {
      approved: true,
      normalizedGstin: check.normalized,
      pan: check.pan,
      magicLinkExpiresAtEpochMs: baseNowMs + seventyTwoHoursMs,
    };
  }
}
