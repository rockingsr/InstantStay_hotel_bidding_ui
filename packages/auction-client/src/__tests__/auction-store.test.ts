// packages/auction-client/src/__tests__/auction-store.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { useAuctionStore } from '../auction-store';
import type { Paise } from '@instay/shared-types/financials';
import { syncServerClock, nowServerMs } from '@instay/shared-types/business-date';

describe('useAuctionStore', () => {
  beforeEach(() => {
    // Reset Zustand store state before each test
    useAuctionStore.setState({
      activeAuction: null,
      offers: [],
      partnerIncomingBids: [],
      zoneHaltStatus: {},
      connectionStatus: 'DISCONNECTED',
      lastHydratedAtMs: null,
      isHydrating: false,
      error: null,
    });
  });

  it('initializes with expected default values', () => {
    const state = useAuctionStore.getState();
    expect(state.activeAuction).toBeNull();
    expect(state.offers).toEqual([]);
    expect(state.partnerIncomingBids).toEqual([]);
    expect(state.connectionStatus).toBe('DISCONNECTED');
  });

  it('starts an auction and transitions status to BROADCASTING', () => {
    const now = nowServerMs();
    useAuctionStore.getState().startAuction({
      auction_id: 'auc-101',
      room_tier: 'DELUXE',
      gross_bid_paise: 250_000 as Paise,
      business_date: '2026-11-01',
      expires_at_epoch_ms: now + 60_000,
      guest_distance_m: 850,
    });

    const auction = useAuctionStore.getState().activeAuction;
    expect(auction).not.toBeNull();
    expect(auction?.auction_id).toBe('auc-101');
    expect(auction?.status).toBe('BROADCASTING');
    expect(auction?.room_tier).toBe('DELUXE');
    expect(auction?.gross_bid_paise).toBe(250_000);
    expect(useAuctionStore.getState().offers).toEqual([]);
  });

  it('adds offers and sorts them in ascending order of offer_gross_paise', () => {
    const now = nowServerMs();
    useAuctionStore.getState().startAuction({
      auction_id: 'auc-102',
      room_tier: 'DELUXE',
      gross_bid_paise: 300_000 as Paise,
      business_date: '2026-11-01',
      expires_at_epoch_ms: now + 60_000,
      guest_distance_m: 400,
    });

    // Add higher-priced offer first
    useAuctionStore.getState().addOffer({
      offer_id: 'off-expensive',
      auction_id: 'auc-102',
      property_id: 'prop-2',
      property_name: 'Hotel Oberoi Bareilly',
      star_rating: 4,
      room_tier: 'DELUXE',
      offer_gross_paise: 290_000 as Paise,
      perks: ['BUFFET_BREAKFAST'],
      distance_m: 600,
      eta_minutes: 10,
      received_at_epoch_ms: now,
    });

    // Add lower-priced offer second
    useAuctionStore.getState().addOffer({
      offer_id: 'off-cheap',
      auction_id: 'auc-102',
      property_id: 'prop-1',
      property_name: 'Hotel Clarks Bareilly',
      star_rating: 4,
      room_tier: 'DELUXE',
      offer_gross_paise: 260_000 as Paise,
      perks: ['LATE_CHECKOUT_2PM'],
      distance_m: 350,
      eta_minutes: 6,
      received_at_epoch_ms: now + 1000,
    });

    const state = useAuctionStore.getState();
    expect(state.offers.length).toBe(2);
    // Lower price first
    expect(state.offers[0]!.offer_id).toBe('off-cheap');
    expect(state.offers[0]!.offer_gross_paise).toBe(260_000);
    expect(state.offers[1]!.offer_id).toBe('off-expensive');
    // Auction status transitions to OFFERS_RECEIVED
    expect(state.activeAuction?.status).toBe('OFFERS_RECEIVED');
  });

  it('accepts an offer and transitions status to PAYMENT_PENDING', () => {
    const now = nowServerMs();
    useAuctionStore.getState().startAuction({
      auction_id: 'auc-103',
      room_tier: 'EXECUTIVE',
      gross_bid_paise: 400_000 as Paise,
      business_date: '2026-11-01',
      expires_at_epoch_ms: now + 60_000,
      guest_distance_m: 500,
    });

    useAuctionStore.getState().acceptOffer('auc-103', 'off-chosen');

    const auction = useAuctionStore.getState().activeAuction;
    expect(auction?.status).toBe('PAYMENT_PENDING');
    expect(auction?.accepted_offer_id).toBe('off-chosen');
  });

  it('processes WebSocket events seamlessly (PAYMENT_CAPTURED & REFUND_PENDING)', () => {
    const now = nowServerMs();
    useAuctionStore.getState().startAuction({
      auction_id: 'auc-104',
      room_tier: 'STANDARD',
      gross_bid_paise: 180_000 as Paise,
      business_date: '2026-11-01',
      expires_at_epoch_ms: now + 60_000,
      guest_distance_m: 200,
    });

    // 1. PAYMENT_CAPTURED
    useAuctionStore.getState().handleWebSocketEvent({
      type: 'PAYMENT_CAPTURED',
      payload: {
        booking_id: 'bkg-999',
        auction_id: 'auc-104',
        property_id: 'prop-clarks',
        allocated_room_type: 'STANDARD',
        gross_paise: 180_000,
        business_date: '2026-11-01',
        ed25519_keycard_token: 'ed25519_signed_pass_token_abc',
      },
    });

    let state = useAuctionStore.getState();
    expect(state.activeAuction?.status).toBe('CAPTURED');
    expect(state.activeAuction?.booking_id).toBe('bkg-999');
    expect(state.activeAuction?.ed25519_keycard_token).toBe('ed25519_signed_pass_token_abc');

    // 2. REFUND_PENDING (e.g. late webhook reaper)
    useAuctionStore.getState().handleWebSocketEvent({
      type: 'REFUND_PENDING',
      payload: {
        booking_id: 'bkg-999',
        payment_order_id: 'order_rzp_123',
        reason: 'Hold TTL expired before PG webhook arrival',
        refund_amount_paise: 180_000,
      },
    });

    state = useAuctionStore.getState();
    expect(state.activeAuction?.status).toBe('REFUND_PENDING');
    expect(state.activeAuction?.refund_details?.refund_amount_paise).toBe(180_000);
    expect(state.activeAuction?.refund_details?.payment_order_id).toBe('order_rzp_123');
  });

  it('handles ZONE_STATUS_CHANGED events', () => {
    useAuctionStore.getState().handleWebSocketEvent({
      type: 'ZONE_STATUS_CHANGED',
      payload: {
        zone_id: 'UP-25',
        scope: 'CITY_ZONE',
        is_halted: true,
        reason: 'Severe weather advisory Bareilly',
      },
    });

    const state = useAuctionStore.getState();
    expect(state.zoneHaltStatus['UP-25']).toEqual({
      is_halted: true,
      scope: 'CITY_ZONE',
      reason: 'Severe weather advisory Bareilly',
    });
  });

  it('hydrates active auction state from backend snapshot (reconciling seconds to ms)', async () => {
    const mockFetcher = async () => ({
      active: true,
      auction: {
        auction_id: 'auc-hydrated',
        room_tier: 'SUITE' as const,
        bid_amount_paise: 500_000,
        business_date: '2026-11-01',
        expires_at: Math.floor(Date.now() / 1000) + 45, // Python epoch seconds
        guest_distance_m: 600,
      },
      offers: [
        {
          offer_id: 'off-h1',
          auction_id: 'auc-hydrated',
          property_id: 'prop-1',
          price_paise: 480_000,
          room_tier: 'SUITE' as const,
        },
      ],
    });

    await useAuctionStore.getState().hydrateActiveAuctions(mockFetcher);

    const state = useAuctionStore.getState();
    expect(state.activeAuction).not.toBeNull();
    expect(state.activeAuction?.auction_id).toBe('auc-hydrated');
    expect(state.activeAuction?.gross_bid_paise).toBe(500_000);
    expect(state.offers.length).toBe(1);
    expect(state.offers[0]!.offer_gross_paise).toBe(480_000);
    expect(state.lastHydratedAtMs).toBeTypeOf('number');
  });

  it('calculates remaining TTL anchored to nowServerMs()', () => {
    const now = nowServerMs();
    useAuctionStore.getState().startAuction({
      auction_id: 'auc-ttl',
      room_tier: 'DELUXE',
      gross_bid_paise: 220_000 as Paise,
      business_date: '2026-11-01',
      expires_at_epoch_ms: now + 30_000,
      guest_distance_m: 300,
    });

    const remaining = useAuctionStore.getState().getRemainingTtlMs();
    expect(remaining).toBeGreaterThan(25_000);
    expect(remaining).toBeLessThanOrEqual(30_000);
    expect(useAuctionStore.getState().isAuctionExpired()).toBe(false);

    // Fast forward server clock
    syncServerClock(Date.now() + 35_000);
    expect(useAuctionStore.getState().getRemainingTtlMs()).toBe(0);
    expect(useAuctionStore.getState().isAuctionExpired()).toBe(true);
  });
});
