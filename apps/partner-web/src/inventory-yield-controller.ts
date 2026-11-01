// apps/partner-web/src/inventory-yield-controller.ts
import { InStayHttpClient } from '@instay/auction-client';
import {
  calculateV61Breakdown,
  MIN_BID_PAISE,
  MAX_BID_PAISE,
  type PayoutBreakdown,
} from '@instay/shared-types/financials';
import {
  WalkInAdjustmentRequestSchema,
  PaiseBidSchema,
  type RoomTier,
} from '@instay/shared-types/schemas';

export class InventoryYieldController {
  constructor(
    private readonly propertyId: string,
    private readonly httpClient: InStayHttpClient
  ) {}

  /**
   * 1-Click Walk-In Room Inventory Stepper (+1 / -1 physical rooms available)
   * Dispatches POST /api/v1/inventory/walk-in validated by WalkInAdjustmentRequestSchema.
   */
  public async adjustWalkInRoomInventory(params: {
    roomTier: RoomTier;
    delta: 1 | -1;
    shiftClerkPin: string;
  }): Promise<{ room_tier: RoomTier; available_rooms: number }> {
    const payload = WalkInAdjustmentRequestSchema.parse({
      property_id: this.propertyId,
      room_tier: params.roomTier,
      delta: params.delta,
      shift_clerk_pin: params.shiftClerkPin,
    });

    return this.httpClient.request<{ room_tier: RoomTier; available_rooms: number }>(
      '/api/v1/inventory/walk-in',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  }

  /**
   * Pure integer tariff stepper (e.g. ±10,000 paise = ±₹100.00) clamped to [MIN_BID_PAISE, MAX_BID_PAISE].
   */
  public stepCounterTariffPaise(currentPaise: number, stepDeltaPaise: number): number {
    const rawNext = currentPaise + stepDeltaPaise;
    const clamped = Math.min(MAX_BID_PAISE, Math.max(MIN_BID_PAISE, rawNext));
    return PaiseBidSchema.parse(clamped);
  }

  /**
   * Computes the Auto-Pilot dynamic floor price across the 20:00 IST -> 02:00 AM IST window (360 minutes).
   * Linearly decays from eveningStartFloorPaise down to nightAbsoluteFloorPaise using pure integer math.
   */
  public computeAutoPilotDecayFloorPaise(params: {
    eveningStartFloorPaise: number;
    nightAbsoluteFloorPaise: number;
    minutesSince2000Ist: number;
  }): { activeFloorPaise: number; payoutPreview: PayoutBreakdown } {
    const startFloor = PaiseBidSchema.parse(params.eveningStartFloorPaise);
    const absFloor = PaiseBidSchema.parse(params.nightAbsoluteFloorPaise);

    if (absFloor > startFloor) {
      throw new RangeError('ABSOLUTE_FLOOR_CANNOT_EXCEED_START_FLOOR');
    }

    const clampedMinutes = Math.min(360, Math.max(0, Math.floor(params.minutesSince2000Ist)));
    const totalDropPaise = startFloor - absFloor;
    // Pure integer linear interpolation over 360 minutes (6 hours: 20:00 IST to 02:00 IST)
    const decayedAmountPaise = Math.floor((totalDropPaise * clampedMinutes) / 360);
    const activeFloorPaise = Math.max(absFloor, startFloor - decayedAmountPaise);

    return {
      activeFloorPaise,
      payoutPreview: calculateV61Breakdown(activeFloorPaise),
    };
  }
}
