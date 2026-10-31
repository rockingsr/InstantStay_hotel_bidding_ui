// packages/auction-client/src/auction-store.ts
import { create } from 'zustand';
import type { Paise } from '@instay/shared-types/financials';
import type { RoomTier } from '@instay/shared-types/schemas';
import { nowServerMs } from '@instay/shared-types/business-date';

export type AuctionStatus =
  | 'BROADCASTING'
  | 'OFFERS_RECEIVED'
  | 'ACCEPTED'
  | 'PAYMENT_PENDING'
  | 'CAPTURED'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'REFUND_PENDING';

export type ConnectionStatus =
  | 'DISCONNECTED'
  | 'CONNECTING'
  | 'AUTHENTICATING'
  | 'CONNECTED'
  | 'ERROR';

export type PerkType =
  | 'BUFFET_BREAKFAST'
  | 'EARLY_CHECKIN_10AM'
  | 'LATE_CHECKOUT_2PM'
  | 'STATION_PICKUP';

export interface ActiveAuction {
  auction_id: string;
  room_tier: RoomTier;
  gross_bid_paise: Paise;
  business_date: string;
  expires_at_epoch_ms: number;
  guest_distance_m: number;
  status: AuctionStatus;
  created_at_epoch_ms: number;
  accepted_offer_id?: string;
  booking_id?: string;
  ed25519_keycard_token?: string;
  refund_details?: {
    payment_order_id: string;
    reason: string;
    refund_amount_paise: Paise;
  };
}

export interface AuctionOffer {
  offer_id: string;
  auction_id: string;
  property_id: string;
  property_name: string;
  star_rating: number;
  room_tier: RoomTier;
  offer_gross_paise: Paise;
  perks: PerkType[];
  distance_m: number;
  eta_minutes: number;
  received_at_epoch_ms: number;
}

export interface PartnerBidItem {
  auction_id: string;
  room_tier: RoomTier;
  gross_bid_paise: Paise;
  business_date: string;
  expires_at_epoch_ms: number;
  guest_distance_m: number;
  received_at_epoch_ms: number;
}

export interface ZoneHaltInfo {
  is_halted: boolean;
  scope: 'PROPERTY' | 'CITY_ZONE' | 'GLOBAL';
  reason?: string;
}

export interface ActiveAuctionSnapshot {
  active: boolean;
  auction: {
    auction_id: string;
    room_tier: RoomTier;
    gross_bid_paise?: number;
    bid_amount_paise?: number;
    business_date: string;
    expires_at?: number;
    expires_at_epoch_ms?: number;
    guest_distance_m?: number;
    status?: AuctionStatus;
    booking_id?: string;
    ed25519_keycard_token?: string;
  } | null;
  offers: Array<{
    offer_id: string;
    auction_id: string;
    property_id: string;
    property_name?: string;
    star_rating?: number;
    room_tier: RoomTier;
    offer_gross_paise?: number;
    price_paise?: number;
    perks?: PerkType[];
    distance_m?: number;
    eta_minutes?: number;
  }>;
}

export interface AuctionStoreState {
  activeAuction: ActiveAuction | null;
  offers: AuctionOffer[];
  partnerIncomingBids: PartnerBidItem[];
  zoneHaltStatus: Record<string, ZoneHaltInfo>;
  connectionStatus: ConnectionStatus;
  lastHydratedAtMs: number | null;
  isHydrating: boolean;
  error: string | null;

  setConnectionStatus: (status: ConnectionStatus) => void;
  setActiveAuction: (auction: ActiveAuction | null) => void;
  startAuction: (auction: Omit<ActiveAuction, 'status' | 'created_at_epoch_ms'>) => void;
  addOffer: (offer: AuctionOffer) => void;
  acceptOffer: (auctionId: string, offerId: string) => void;
  cancelAuction: (auctionId: string) => void;
  clearActiveAuction: () => void;

  addPartnerBid: (bid: PartnerBidItem) => void;
  removePartnerBid: (auctionId: string) => void;
  clearPartnerBids: () => void;

  setZoneHaltStatus: (zoneId: string, info: ZoneHaltInfo) => void;
  setError: (error: string | null) => void;

  handleWebSocketEvent: (event: { type: string; payload?: unknown }) => void;
  hydrateActiveAuctions: (fetcher: () => Promise<ActiveAuctionSnapshot | null>) => Promise<void>;

  getRemainingTtlMs: (auctionId?: string) => number;
  isAuctionExpired: (auctionId?: string) => boolean;
}

export const useAuctionStore = create<AuctionStoreState>((set, get) => ({
  activeAuction: null,
  offers: [],
  partnerIncomingBids: [],
  zoneHaltStatus: {},
  connectionStatus: 'DISCONNECTED',
  lastHydratedAtMs: null,
  isHydrating: false,
  error: null,

  setConnectionStatus: (connectionStatus) => set({ connectionStatus }),

  setActiveAuction: (activeAuction) => set({ activeAuction }),

  startAuction: (auctionParams) => {
    const activeAuction: ActiveAuction = {
      ...auctionParams,
      status: 'BROADCASTING',
      created_at_epoch_ms: nowServerMs(),
    };
    set({ activeAuction, offers: [] });
  },

  addOffer: (offer) => {
    set((state) => {
      const filtered = state.offers.filter((o) => o.offer_id !== offer.offer_id);
      const sorted = [...filtered, offer].sort((a, b) => a.offer_gross_paise - b.offer_gross_paise);
      const updatedAuction =
        state.activeAuction && state.activeAuction.auction_id === offer.auction_id
          ? {
              ...state.activeAuction,
              status:
                state.activeAuction.status === 'BROADCASTING'
                  ? ('OFFERS_RECEIVED' as AuctionStatus)
                  : state.activeAuction.status,
            }
          : state.activeAuction;

      return {
        offers: sorted,
        activeAuction: updatedAuction,
      };
    });
  },

  acceptOffer: (auctionId, offerId) => {
    set((state) => {
      if (state.activeAuction && state.activeAuction.auction_id === auctionId) {
        return {
          activeAuction: {
            ...state.activeAuction,
            status: 'PAYMENT_PENDING',
            accepted_offer_id: offerId,
          },
        };
      }
      return state;
    });
  },

  cancelAuction: (auctionId) => {
    set((state) => {
      if (state.activeAuction && state.activeAuction.auction_id === auctionId) {
        return {
          activeAuction: {
            ...state.activeAuction,
            status: 'CANCELLED',
          },
        };
      }
      return state;
    });
  },

  clearActiveAuction: () => set({ activeAuction: null, offers: [] }),

  addPartnerBid: (bid) => {
    set((state) => ({
      partnerIncomingBids: [
        bid,
        ...state.partnerIncomingBids.filter((b) => b.auction_id !== bid.auction_id),
      ],
    }));
  },

  removePartnerBid: (auctionId) => {
    set((state) => ({
      partnerIncomingBids: state.partnerIncomingBids.filter((b) => b.auction_id !== auctionId),
    }));
  },

  clearPartnerBids: () => set({ partnerIncomingBids: [] }),

  setZoneHaltStatus: (zoneId, info) => {
    set((state) => ({
      zoneHaltStatus: {
        ...state.zoneHaltStatus,
        [zoneId]: info,
      },
    }));
  },

  setError: (error) => set({ error }),

  handleWebSocketEvent: (event) => {
    if (!event || typeof event.type !== 'string') return;

    if (event.type === 'BID_RECEIVED' && event.payload) {
      const p = event.payload as {
        auction_id: string;
        room_tier: RoomTier;
        gross_bid_paise: number;
        business_date: string;
        expires_at_epoch_ms: number;
        guest_distance_m?: number;
      };

      const partnerBid: PartnerBidItem = {
        auction_id: p.auction_id,
        room_tier: p.room_tier,
        gross_bid_paise: p.gross_bid_paise as Paise,
        business_date: p.business_date,
        expires_at_epoch_ms: p.expires_at_epoch_ms,
        guest_distance_m: p.guest_distance_m ?? 0,
        received_at_epoch_ms: nowServerMs(),
      };

      set((state) => ({
        partnerIncomingBids: [
          partnerBid,
          ...state.partnerIncomingBids.filter((b) => b.auction_id !== partnerBid.auction_id),
        ],
      }));
      return;
    }

    if (event.type === 'AUCTION_OFFER_RECEIVED' && event.payload) {
      const p = event.payload as {
        offer_id: string;
        auction_id: string;
        property_id: string;
        property_name?: string;
        star_rating?: number;
        room_tier: RoomTier;
        offer_gross_paise: number;
        perks?: PerkType[];
        distance_m?: number;
        eta_minutes?: number;
      };

      const offer: AuctionOffer = {
        offer_id: p.offer_id,
        auction_id: p.auction_id,
        property_id: p.property_id,
        property_name: p.property_name ?? 'Partner Hotel',
        star_rating: p.star_rating ?? 3,
        room_tier: p.room_tier,
        offer_gross_paise: p.offer_gross_paise as Paise,
        perks: p.perks ?? [],
        distance_m: p.distance_m ?? 0,
        eta_minutes: p.eta_minutes ?? 15,
        received_at_epoch_ms: nowServerMs(),
      };

      get().addOffer(offer);
      return;
    }

    if (event.type === 'PAYMENT_CAPTURED' && event.payload) {
      const p = event.payload as {
        booking_id: string;
        auction_id: string;
        property_id: string;
        allocated_room_type: RoomTier;
        gross_paise: number;
        business_date: string;
        ed25519_keycard_token: string;
      };

      set((state) => {
        if (state.activeAuction && state.activeAuction.auction_id === p.auction_id) {
          return {
            activeAuction: {
              ...state.activeAuction,
              status: 'CAPTURED',
              booking_id: p.booking_id,
              ed25519_keycard_token: p.ed25519_keycard_token,
            },
          };
        }
        return state;
      });
      return;
    }

    if (event.type === 'REFUND_PENDING' && event.payload) {
      const p = event.payload as {
        booking_id: string;
        payment_order_id: string;
        reason: string;
        refund_amount_paise: number;
      };

      set((state) => {
        if (state.activeAuction) {
          return {
            activeAuction: {
              ...state.activeAuction,
              status: 'REFUND_PENDING',
              refund_details: {
                payment_order_id: p.payment_order_id,
                reason: p.reason,
                refund_amount_paise: p.refund_amount_paise as Paise,
              },
            },
          };
        }
        return state;
      });
      return;
    }

    if (event.type === 'ZONE_STATUS_CHANGED' && event.payload) {
      const p = event.payload as {
        zone_id: string;
        scope: 'PROPERTY' | 'CITY_ZONE' | 'GLOBAL';
        is_halted: boolean;
        reason?: string;
      };

      set((state) => ({
        zoneHaltStatus: {
          ...state.zoneHaltStatus,
          [p.zone_id]: {
            is_halted: Boolean(p.is_halted),
            scope: p.scope,
            reason: p.reason,
          },
        },
      }));
    }
  },

  hydrateActiveAuctions: async (fetcher) => {
    set({ isHydrating: true, error: null });
    try {
      const snapshot = await fetcher();
      if (!snapshot || !snapshot.active || !snapshot.auction) {
        set({
          activeAuction: null,
          offers: [],
          lastHydratedAtMs: nowServerMs(),
          isHydrating: false,
        });
        return;
      }

      const rawAuction = snapshot.auction;
      // Handle both epoch ms and epoch seconds from backend
      const expiresEpochMs =
        rawAuction.expires_at_epoch_ms ??
        (rawAuction.expires_at
          ? rawAuction.expires_at < 10_000_000_000
            ? rawAuction.expires_at * 1000
            : rawAuction.expires_at
          : nowServerMs() + 60_000);

      const parsedAuction: ActiveAuction = {
        auction_id: rawAuction.auction_id,
        room_tier: rawAuction.room_tier,
        gross_bid_paise: (rawAuction.gross_bid_paise ?? rawAuction.bid_amount_paise ?? 0) as Paise,
        business_date: rawAuction.business_date,
        expires_at_epoch_ms: expiresEpochMs,
        guest_distance_m: rawAuction.guest_distance_m ?? 0,
        status: rawAuction.status ?? 'BROADCASTING',
        created_at_epoch_ms: nowServerMs(),
        booking_id: rawAuction.booking_id,
        ed25519_keycard_token: rawAuction.ed25519_keycard_token,
      };

      const parsedOffers: AuctionOffer[] = (snapshot.offers ?? []).map((o) => ({
        offer_id: o.offer_id,
        auction_id: o.auction_id,
        property_id: o.property_id,
        property_name: o.property_name ?? 'Partner Hotel',
        star_rating: o.star_rating ?? 3,
        room_tier: o.room_tier,
        offer_gross_paise: (o.offer_gross_paise ?? o.price_paise ?? 0) as Paise,
        perks: o.perks ?? [],
        distance_m: o.distance_m ?? 0,
        eta_minutes: o.eta_minutes ?? 15,
        received_at_epoch_ms: nowServerMs(),
      })).sort((a, b) => a.offer_gross_paise - b.offer_gross_paise);

      set({
        activeAuction: parsedAuction,
        offers: parsedOffers,
        lastHydratedAtMs: nowServerMs(),
        isHydrating: false,
      });
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Hydration failed',
        isHydrating: false,
      });
    }
  },

  getRemainingTtlMs: (auctionId) => {
    const state = get();
    const targetAuction = auctionId
      ? state.activeAuction?.auction_id === auctionId
        ? state.activeAuction
        : state.partnerIncomingBids.find((b) => b.auction_id === auctionId)
      : state.activeAuction;

    if (!targetAuction) return 0;
    const remaining = targetAuction.expires_at_epoch_ms - nowServerMs();
    return remaining > 0 ? remaining : 0;
  },

  isAuctionExpired: (auctionId) => {
    return get().getRemainingTtlMs(auctionId) <= 0;
  },
}));
