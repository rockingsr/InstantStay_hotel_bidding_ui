// apps/partner-kiosk/src/features/trading/desk-trading-controller.ts
import { InStayHttpClient } from '@instay/auction-client';
import {
  calculateV61Breakdown,
  type PayoutBreakdown,
} from '@instay/shared-types/financials';
import { PaiseBidSchema, type RoomTier } from '@instay/shared-types/schemas';

export type OfferPerk =
  | 'BUFFET_BREAKFAST'
  | 'EARLY_CHECKIN_10AM'
  | 'LATE_CHECKOUT_2PM'
  | 'STATION_PICKUP';

const CLERK_PIN_REGEX = /^\d{4}$/;
const GM_MASTER_PIN_REGEX = /^\d{6}$/;

export class DeskTradingController {
  constructor(
    private readonly propertyId: string,
    private readonly httpClient: InStayHttpClient
  ) {}

  public previewNetHotelPayout(
    grossOfferPaise: number,
    exemptSec194O = false
  ): PayoutBreakdown {
    return calculateV61Breakdown(grossOfferPaise, exemptSec194O);
  }

  public async acceptGuestBidOneClick(params: {
    auctionId: string;
    roomTier: RoomTier;
    guestBidPaise: number;
    shiftClerkPin: string;
  }): Promise<{ offer_id: string; status: 'OFFER_DISPATCHED' }> {
    if (!CLERK_PIN_REGEX.test(params.shiftClerkPin)) {
      throw new Error('INVALID_SHIFT_CLERK_PIN_FORMAT');
    }
    const validPaise = PaiseBidSchema.parse(params.guestBidPaise);

    return this.httpClient.request<{ offer_id: string; status: 'OFFER_DISPATCHED' }>(
      `/api/v1/auctions/${encodeURIComponent(params.auctionId)}/offers`,
      {
        method: 'POST',
        body: JSON.stringify({
          property_id: this.propertyId,
          room_tier: params.roomTier,
          offer_gross_paise: validPaise,
          perks: [],
          shift_clerk_pin: params.shiftClerkPin,
        }),
      }
    );
  }

  public async submitCustomCounterOffer(params: {
    auctionId: string;
    roomTier: RoomTier;
    counterGrossPaise: number;
    configuredFloorPaise: number;
    perks: OfferPerk[];
    shiftClerkPin: string;
    gmMasterPin?: string;
  }): Promise<{ offer_id: string; status: 'OFFER_DISPATCHED'; floorOverrideUsed: boolean }> {
    if (!CLERK_PIN_REGEX.test(params.shiftClerkPin)) {
      throw new Error('INVALID_SHIFT_CLERK_PIN_FORMAT');
    }
    const validCounterPaise = PaiseBidSchema.parse(params.counterGrossPaise);
    const isBelowFloor = validCounterPaise < params.configuredFloorPaise;

    if (isBelowFloor) {
      if (!params.gmMasterPin || !GM_MASTER_PIN_REGEX.test(params.gmMasterPin)) {
        throw new Error('GM_MASTER_PIN_REQUIRED_BELOW_RATE_FLOOR');
      }
    }

    const res = await this.httpClient.request<{ offer_id: string; status: 'OFFER_DISPATCHED' }>(
      `/api/v1/auctions/${encodeURIComponent(params.auctionId)}/offers`,
      {
        method: 'POST',
        body: JSON.stringify({
          property_id: this.propertyId,
          room_tier: params.roomTier,
          offer_gross_paise: validCounterPaise,
          perks: params.perks,
          shift_clerk_pin: params.shiftClerkPin,
          gm_master_pin: isBelowFloor ? params.gmMasterPin : undefined,
        }),
      }
    );

    return {
      ...res,
      floorOverrideUsed: isBelowFloor,
    };
  }
}
