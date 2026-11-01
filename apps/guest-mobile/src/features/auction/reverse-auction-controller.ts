// apps/guest-mobile/src/features/auction/reverse-auction-controller.ts
import { InStayHttpClient } from '@instay/auction-client';
import type { AuctionStoreApi } from '@instay/auction-client';
import {
  BroadcastAuctionRequestSchema,
  PaiseBidSchema,
  type RoomTier,
} from '@instay/shared-types/schemas';
import { getOperationalBusinessDate, nowServerMs } from '@instay/shared-types/business-date';

export interface BroadcastAuctionResponse {
  auction_id: string;
  room_tier: RoomTier;
  gross_bid_paise: number;
  business_date: string;
  expires_at_epoch_ms: number;
  candidate_hotels_notified: number;
}

export class ReverseAuctionController {
  constructor(
    private readonly httpClient: InStayHttpClient,
    private readonly auctionStore: AuctionStoreApi
  ) {}

  public async broadcastAuction(params: {
    zoneId: string;
    roomTier: RoomTier;
    grossBidPaise: number;
    lat: number;
    lng: number;
    radiusKm: number;
  }): Promise<BroadcastAuctionResponse> {
    const state = this.auctionStore.getState();
    const haltInfo = state.zoneHaltStatus?.[params.zoneId];
    if (haltInfo && (haltInfo.is_halted || (haltInfo as { isHalted?: boolean }).isHalted)) {
      throw new Error(`ZONE_HALTED:${params.zoneId}`);
    }

    const validated = BroadcastAuctionRequestSchema.parse({
      room_tier: params.roomTier,
      gross_bid_paise: params.grossBidPaise,
      lat: params.lat,
      lng: params.lng,
      radius_km: params.radiusKm,
    });

    const response = await this.httpClient.request<BroadcastAuctionResponse>(
      '/api/v1/auctions/broadcast',
      {
        method: 'POST',
        body: JSON.stringify(validated),
      }
    );

    const normalizedExpiryMs =
      response.expires_at_epoch_ms < 1e11
        ? response.expires_at_epoch_ms * 1000
        : response.expires_at_epoch_ms;

    state.upsertAuction({
      auction_id: response.auction_id,
      room_tier: response.room_tier,
      gross_bid_paise: response.gross_bid_paise,
      business_date: response.business_date || getOperationalBusinessDate(nowServerMs()),
      expires_at_epoch_ms: normalizedExpiryMs,
      status: 'OPEN',
      offers: [],
    });

    return {
      ...response,
      expires_at_epoch_ms: normalizedExpiryMs,
    };
  }

  /**
   * Computes a pure-integer split-the-difference counter-bid in paise
   * and dispatches POST /api/v1/auctions/{id}/counter.
   */
  public async submitOneTapSplitCounter(params: {
    auctionId: string;
    offerId: string;
    guestBidPaise: number;
    hotelOfferPaise: number;
  }): Promise<{ counter_gross_paise: number; status: 'COUNTER_SENT' }> {
    const splitPaise = Math.floor((params.guestBidPaise + params.hotelOfferPaise) / 2);
    const validCounterPaise = PaiseBidSchema.parse(splitPaise);

    return this.httpClient.request<{ counter_gross_paise: number; status: 'COUNTER_SENT' }>(
      `/api/v1/auctions/${encodeURIComponent(params.auctionId)}/counter`,
      {
        method: 'POST',
        body: JSON.stringify({
          offer_id: params.offerId,
          counter_gross_paise: validCounterPaise,
        }),
      }
    );
  }
}
