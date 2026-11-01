// apps/guest-mobile/src/features/pass/aegis-pass-controller.ts
import { InStayHttpClient } from '@instay/auction-client';
import {
  calculateV61Breakdown,
  formatPaiseToINR,
  type PayoutBreakdown,
} from '@instay/shared-types/financials';
import { validateIndianGstin } from '@instay/shared-types/gstin';
import { verifyGuestArrivalProximity, type GeoPoint } from '@instay/ui-kit/geo';

// UIDAI compliance: Raw national ID card capture is strictly excluded from allowed types
export type AllowedKycDocumentType =
  | 'PASSPORT'
  | 'DRIVING_LICENSE'
  | 'VOTER_ID_EPIC'
  | 'DIGILOCKER_OAUTH';

export interface B2BTaxInvoiceDocument {
  bookingId: string;
  sacCode: '996311';
  customerGstin: string;
  customerStateCode: string;
  hotelGstin: string;
  invoiceCalendarTimestampIso: string;
  businessDate: string;
  breakdown: PayoutBreakdown;
  formattedGrossTotal: string;
  formattedBaseTariff: string;
  formattedRoomGst5Percent: string;
}

export class AegisPassController {
  constructor(
    private readonly httpClient: InStayHttpClient,
    private readonly secureStorage: {
      getItem(key: string): Promise<string | null>;
    }
  ) {}

  public async getOfflineCachedPassToken(): Promise<string | null> {
    return this.secureStorage.getItem('instay_aegis_pass_token');
  }

  public async sendBooleanArrivalSignal(
    bookingId: string,
    guestCoords: GeoPoint,
    propertyCoords: GeoPoint
  ): Promise<{ within100m: boolean; distanceMeters: number; recorded: boolean }> {
    const proximity = verifyGuestArrivalProximity(guestCoords, propertyCoords);
    if (!proximity.within100m) {
      return { ...proximity, recorded: false };
    }

    await this.httpClient.request<{ recorded: boolean }>(
      `/api/v1/bookings/${encodeURIComponent(bookingId)}/arrival-signal`,
      {
        method: 'POST',
        body: JSON.stringify({
          within_100m: true,
          distance_m: proximity.distanceMeters,
        }),
      }
    );

    return { ...proximity, recorded: true };
  }

  public async submitEdgeKycAttestation(params: {
    bookingId: string;
    documentType: AllowedKycDocumentType;
    selfieSha256Hex: string;
    documentSha256Hex: string;
  }): Promise<{ verified: boolean }> {
    const allowed: AllowedKycDocumentType[] = [
      'PASSPORT',
      'DRIVING_LICENSE',
      'VOTER_ID_EPIC',
      'DIGILOCKER_OAUTH',
    ];
    if (!allowed.includes(params.documentType)) {
      throw new Error('UNSUPPORTED_KYC_DOCUMENT_TYPE');
    }
    if (!/^[a-f0-9]{64}$/i.test(params.selfieSha256Hex)) {
      throw new Error('INVALID_SELFIE_HASH');
    }
    if (!/^[a-f0-9]{64}$/i.test(params.documentSha256Hex)) {
      throw new Error('INVALID_DOCUMENT_HASH');
    }

    return this.httpClient.request<{ verified: boolean }>(
      `/api/v1/bookings/${encodeURIComponent(params.bookingId)}/verify-kyc`,
      {
        method: 'POST',
        body: JSON.stringify({
          document_type: params.documentType,
          selfie_sha256: params.selfieSha256Hex,
          document_sha256: params.documentSha256Hex,
        }),
      }
    );
  }

  public generateB2BGstInvoice(params: {
    bookingId: string;
    customerGstin: string;
    hotelGstin: string;
    grossBidPaise: number;
    paymentConfirmedIsoTimestamp: string;
    businessDate: string;
  }): B2BTaxInvoiceDocument {
    const gstinCheck = validateIndianGstin(params.customerGstin);
    if (!gstinCheck.valid || !gstinCheck.stateCode) {
      throw new Error(`INVALID_CUSTOMER_GSTIN:${gstinCheck.reason ?? 'UNKNOWN'}`);
    }

    const hotelGstinCheck = validateIndianGstin(params.hotelGstin);
    if (!hotelGstinCheck.valid) {
      throw new Error(`INVALID_HOTEL_GSTIN:${hotelGstinCheck.reason ?? 'UNKNOWN'}`);
    }

    const breakdown = calculateV61Breakdown(params.grossBidPaise);

    return {
      bookingId: params.bookingId,
      sacCode: '996311',
      customerGstin: gstinCheck.normalized,
      customerStateCode: gstinCheck.stateCode,
      hotelGstin: hotelGstinCheck.normalized,
      invoiceCalendarTimestampIso: params.paymentConfirmedIsoTimestamp,
      businessDate: params.businessDate,
      breakdown,
      formattedGrossTotal: formatPaiseToINR(breakdown.grossBidPaise),
      formattedBaseTariff: formatPaiseToINR(breakdown.baseTariffPaise),
      formattedRoomGst5Percent: formatPaiseToINR(breakdown.roomGstPaise),
    };
  }
}
