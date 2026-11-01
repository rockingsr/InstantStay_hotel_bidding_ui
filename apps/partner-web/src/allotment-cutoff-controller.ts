// apps/partner-web/src/allotment-cutoff-controller.ts
import { InStayHttpClient } from '@instay/auction-client';
import { getOperationalBusinessDate, nowServerMs } from '@instay/shared-types/business-date';
import type { RoomTier } from '@instay/shared-types/schemas';

export type TierAllotmentMap = Record<RoomTier, number>;

export interface AllotmentCutoffState {
  businessDate: string;
  cutoffEpochMs: number;
  remainingSecondsToCutoff: number;
  isPastCutoff: boolean;
  isConfirmedByHotelier: boolean;
  effectiveAvailableRooms: TierAllotmentMap;
}

export class AllotmentCutoffController {
  constructor(
    private readonly propertyId: string,
    private readonly httpClient: InStayHttpClient
  ) {}

  public evaluateCutoffState(
    configuredRooms: TierAllotmentMap,
    isConfirmedByHotelier: boolean,
    overrideNowEpochMs?: number
  ): AllotmentCutoffState {
    const currentEpochMs = overrideNowEpochMs ?? nowServerMs();
    const businessDate = getOperationalBusinessDate(currentEpochMs);

    // 8:00 PM IST on the operational business_date (e.g., "2026-11-01T20:00:00+05:30")
    const cutoffEpochMs = Date.parse(`${businessDate}T20:00:00+05:30`);
    const diffMs = cutoffEpochMs - currentEpochMs;
    const isPastCutoff = diffMs <= 0;
    const remainingSecondsToCutoff = isPastCutoff ? 0 : Math.ceil(diffMs / 1000);

    // Unconfirmed inventory automatically zeroes out at 20:00:00 IST
    const shouldZeroOut = isPastCutoff && !isConfirmedByHotelier;

    const effectiveAvailableRooms: TierAllotmentMap = shouldZeroOut
      ? { STANDARD: 0, DELUXE: 0, EXECUTIVE: 0, SUITE: 0 }
      : { ...configuredRooms };

    return {
      businessDate,
      cutoffEpochMs,
      remainingSecondsToCutoff,
      isPastCutoff,
      isConfirmedByHotelier,
      effectiveAvailableRooms,
    };
  }

  public async confirmTonightAllotment(params: {
    allotments: TierAllotmentMap;
    gmOrClerkPin: string;
    overrideNowEpochMs?: number;
  }): Promise<{ confirmed: boolean; business_date: string; effectiveAvailableRooms: TierAllotmentMap }> {
    if (!/^\d{4,6}$/.test(params.gmOrClerkPin)) {
      throw new Error('INVALID_PIN_FORMAT');
    }
    const businessDate = getOperationalBusinessDate(params.overrideNowEpochMs ?? nowServerMs());

    await this.httpClient.request<{ confirmed: boolean }>(
      '/api/v1/inventory/confirm-allotment',
      {
        method: 'POST',
        body: JSON.stringify({
          property_id: this.propertyId,
          business_date: businessDate,
          allotments: params.allotments,
          auth_pin: params.gmOrClerkPin,
        }),
      }
    );

    return {
      confirmed: true,
      business_date: businessDate,
      effectiveAvailableRooms: { ...params.allotments },
    };
  }
}
