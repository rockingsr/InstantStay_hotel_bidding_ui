// packages/auction-client/src/auction-store.ts
import { create } from 'zustand';
import type { StoreApi } from 'zustand/vanilla';
import type { Paise } from '@instay/shared-types/financials';
import type { RoomTier } from '@instay/shared-types/schemas';
import { WsServerFrameSchema } from '@instay/shared-types/schemas';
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
  expires_at_epoch_ms: number; // 60s Bidding countdown
  payment_hold_expires_at_epoch_ms?: number; // 180s Escrow checkout hold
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
    payment_hold_expires_at?: number;
    payment_hold_expires_at_epoch_ms?: number;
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
  acceptOffer: (auctionId: string, offerId: string, paymentHoldExpiresAtEpochMs?: number) => void;
  confirmPayment: (bookingId: string, ed25519KeycardToken: string) => void;
  markRefundPending: (bookingId: string, reason: string, refundAmountPaise?: number) => void;
  cancelAuction: (auctionId: string) => void;
  clearActiveAuction: () => void;

  addPartnerBid: (bid: PartnerBidItem) => void;
  removePartnerBid: (auctionId: string) => void;
  clearPartnerBids: () => void;

  setZoneHaltStatus: (zoneId: string, info: ZoneHaltInfo) => void;
  setError: (error: string | null) => void;

  handleWebSocketEvent: (event: unknown) => void;
  hydrateActiveAuctions: (fetcher: () => Promise<ActiveAuctionSnapshot | null>) => Promise<void>;
  upsertAuction: (auction: {
    auction_id: string;
    room_tier: RoomTier;
    gross_bid_paise: Paise | number;
    business_date: string;
    expires_at_epoch_ms: number;
    status?: AuctionStatus | 'OPEN';
    offers?: AuctionOffer[];
    guest_distance_m?: number;
  }) => void;
  isZoneHalted: (zoneId: string) => boolean;

  getRemainingAuctionTtlMs: (auctionId?: string) => number;
  getRemainingPaymentHoldTtlMs: (auctionId?: string) => number;
  getRemainingTtlMs: (auctionId?: string) => number;
  isAuctionExpired: (auctionId?: string) => boolean;
  isPaymentHoldExpired: (auctionId?: string) => boolean;
}

export type AuctionStoreApi = StoreApi<AuctionStoreState>;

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

  upsertAuction: (auction) => {
    set((state) => ({
      activeAuction: {
        auction_id: auction.auction_id,
        room_tier: auction.room_tier,
        gross_bid_paise: auction.gross_bid_paise as Paise,
        business_date: auction.business_date,
        expires_at_epoch_ms: auction.expires_at_epoch_ms,
        guest_distance_m: auction.guest_distance_m ?? 0,
        status: (auction.status === 'OPEN' ? 'BROADCASTING' : auction.status) ?? 'BROADCASTING',
        created_at_epoch_ms: nowServerMs(),
      },
      offers: auction.offers ?? state.offers,
    }));
  },

  addOffer: (offer) => {
    set((state) => {
      // Upsert semantics: replace previous offer from the same hotel property or with identical offer_id
      const filtered = state.offers.filter(
        (o) => o.property_id !== offer.property_id && o.offer_id !== offer.offer_id
      );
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

  acceptOffer: (auctionId, offerId, paymentHoldExpiresAtEpochMs) => {
    set((state) => {
      if (state.activeAuction && state.activeAuction.auction_id === auctionId) {
        return {
          activeAuction: {
            ...state.activeAuction,
            status: 'PAYMENT_PENDING',
            accepted_offer_id: offerId,
            payment_hold_expires_at_epoch_ms:
              paymentHoldExpiresAtEpochMs ?? nowServerMs() + 180_000,
          },
        };
      }
      return state;
    });
  },

  confirmPayment: (bookingId, ed25519KeycardToken) => {
    set((state) => {
      if (state.activeAuction) {
        return {
          activeAuction: {
            ...state.activeAuction,
            status: 'CAPTURED',
            booking_id: bookingId,
            ed25519_keycard_token: ed25519KeycardToken,
          },
        };
      }
      return state;
    });
  },

  markRefundPending: (bookingId, reason, refundAmountPaise) => {
    set((state) => {
      if (state.activeAuction) {
        return {
          activeAuction: {
            ...state.activeAuction,
            status: 'REFUND_PENDING',
            booking_id: bookingId,
            refund_details: {
              payment_order_id: '',
              reason,
              refund_amount_paise: (refundAmountPaise ?? state.activeAuction.gross_bid_paise) as Paise,
            },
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

  handleWebSocketEvent: (event: unknown) => {
    const parseResult = WsServerFrameSchema.safeParse(event);
    if (!parseResult.success) {
      // Inbound frame validation guard: malformed frames are rejected before mutating store state
      return;
    }

    const frame = parseResult.data;

    switch (frame.type) {
      case 'BID_RECEIVED': {
        const p = frame.payload;
        const partnerBid: PartnerBidItem = {
          auction_id: p.auction_id,
          room_tier: p.room_tier,
          gross_bid_paise: p.gross_bid_paise as Paise,
          business_date: p.business_date,
          expires_at_epoch_ms: p.expires_at_epoch_ms,
          guest_distance_m: p.guest_distance_m,
          received_at_epoch_ms: nowServerMs(),
        };

        set((state) => ({
          partnerIncomingBids: [
            partnerBid,
            ...state.partnerIncomingBids.filter((b) => b.auction_id !== partnerBid.auction_id),
          ],
        }));
        break;
      }

      case 'AUCTION_OFFER_RECEIVED': {
        const p = frame.payload;
        const offer: AuctionOffer = {
          offer_id: p.offer_id,
          auction_id: p.auction_id,
          property_id: p.property_id,
          property_name: p.property_name,
          star_rating: p.star_rating,
          room_tier: p.room_tier,
          offer_gross_paise: p.offer_gross_paise as Paise,
          perks: p.perks as PerkType[],
          distance_m: p.distance_m,
          eta_minutes: p.eta_minutes,
          received_at_epoch_ms: nowServerMs(),
        };

        get().addOffer(offer);
        break;
      }

      case 'PAYMENT_CAPTURED': {
        const p = frame.payload;
        set((state) => {
          if (
            state.activeAuction &&
            (state.activeAuction.auction_id === p.auction_id ||
              !p.auction_id ||
              (p.booking_id && p.booking_id === state.activeAuction.booking_id))
          ) {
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
        break;
      }

      case 'REFUND_PENDING': {
        const p = frame.payload;
        set((state) => {
          if (
            state.activeAuction &&
            (!state.activeAuction.booking_id || state.activeAuction.booking_id === p.booking_id)
          ) {
            return {
              activeAuction: {
                ...state.activeAuction,
                status: 'REFUND_PENDING',
                booking_id: p.booking_id,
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
        break;
      }

      case 'ZONE_STATUS_CHANGED': {
        const p = frame.payload;
        set((state) => ({
          zoneHaltStatus: {
            ...state.zoneHaltStatus,
            [p.zone_id]: {
              is_halted: p.is_halted,
              scope: p.scope,
              reason: p.reason,
            },
          },
        }));
        break;
      }

      default:
        break;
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
      const normalizeTs = (ts?: number): number | undefined => {
        if (typeof ts !== 'number') return undefined;
        return ts < 10_000_000_000 ? ts * 1000 : ts;
      };

      const expiresEpochMs =
        rawAuction.expires_at_epoch_ms ??
        normalizeTs(rawAuction.expires_at) ??
        nowServerMs() + 60_000;

      const paymentHoldExpiresEpochMs =
        rawAuction.payment_hold_expires_at_epoch_ms ??
        normalizeTs(rawAuction.payment_hold_expires_at);

      const parsedAuction: ActiveAuction = {
        auction_id: rawAuction.auction_id,
        room_tier: rawAuction.room_tier,
        gross_bid_paise: (rawAuction.gross_bid_paise ?? rawAuction.bid_amount_paise ?? 0) as Paise,
        business_date: rawAuction.business_date,
        expires_at_epoch_ms: expiresEpochMs,
        payment_hold_expires_at_epoch_ms: paymentHoldExpiresEpochMs,
        guest_distance_m: rawAuction.guest_distance_m ?? 0,
        status: rawAuction.status ?? 'BROADCASTING',
        created_at_epoch_ms: nowServerMs(),
        booking_id: rawAuction.booking_id,
        ed25519_keycard_token: rawAuction.ed25519_keycard_token,
      };

      // Deduplicate snapshot offers by property_id (keep lowest tariff per hotel property)
      const offerMap = new Map<string, AuctionOffer>();
      for (const o of snapshot.offers ?? []) {
        const offer: AuctionOffer = {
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
        };

        const existing = offerMap.get(offer.property_id);
        if (!existing || offer.offer_gross_paise < existing.offer_gross_paise) {
          offerMap.set(offer.property_id, offer);
        }
      }

      const parsedOffers = Array.from(offerMap.values()).sort(
        (a, b) => a.offer_gross_paise - b.offer_gross_paise
      );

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

  getRemainingAuctionTtlMs: (auctionId) => {
    const state = get();
    const target = auctionId
      ? state.activeAuction?.auction_id === auctionId
        ? state.activeAuction
        : state.partnerIncomingBids.find((b) => b.auction_id === auctionId)
      : state.activeAuction;

    if (!target) return 0;
    const remaining = target.expires_at_epoch_ms - nowServerMs();
    return remaining > 0 ? remaining : 0;
  },

  getRemainingPaymentHoldTtlMs: (auctionId) => {
    const state = get();
    const target = auctionId
      ? state.activeAuction?.auction_id === auctionId
        ? state.activeAuction
        : null
      : state.activeAuction;

    if (!target || typeof target.payment_hold_expires_at_epoch_ms !== 'number') return 0;
    const remaining = target.payment_hold_expires_at_epoch_ms - nowServerMs();
    return remaining > 0 ? remaining : 0;
  },

  getRemainingTtlMs: (auctionId) => {
    const state = get();
    const target = auctionId
      ? state.activeAuction?.auction_id === auctionId
        ? state.activeAuction
        : null
      : state.activeAuction;

    if (target?.status === 'PAYMENT_PENDING') {
      return get().getRemainingPaymentHoldTtlMs(auctionId);
    }
    return get().getRemainingAuctionTtlMs(auctionId);
  },

  isAuctionExpired: (auctionId) => {
    return get().getRemainingAuctionTtlMs(auctionId) <= 0;
  },

  isPaymentHoldExpired: (auctionId) => {
    return get().getRemainingPaymentHoldTtlMs(auctionId) <= 0;
  },

  isZoneHalted: (zoneId) => {
    const info = get().zoneHaltStatus[zoneId];
    return !!(info && info.is_halted);
  },
}));
