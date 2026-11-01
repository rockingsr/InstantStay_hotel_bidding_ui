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
      auction_id: 'auc_101',
      room_tier: 'DELUXE',
      gross_bid_paise: 250_000 as Paise,
      business_date: '2026-11-01',
      expires_at_epoch_ms: now + 60_000,
      guest_distance_m: 850,
    });

    const auction = useAuctionStore.getState().activeAuction;
    expect(auction).not.toBeNull();
    expect(auction?.auction_id).toBe('auc_101');
    expect(auction?.status).toBe('BROADCASTING');
    expect(auction?.room_tier).toBe('DELUXE');
    expect(auction?.gross_bid_paise).toBe(250_000);
    expect(useAuctionStore.getState().offers).toEqual([]);
  });

  it('adds offers and sorts them in ascending order of offer_gross_paise', () => {
    const now = nowServerMs();
    useAuctionStore.getState().startAuction({
      auction_id: 'auc_102',
      room_tier: 'DELUXE',
      gross_bid_paise: 300_000 as Paise,
      business_date: '2026-11-01',
      expires_at_epoch_ms: now + 60_000,
      guest_distance_m: 400,
    });

    // Add higher-priced offer first
    useAuctionStore.getState().addOffer({
      offer_id: 'off_expensive',
      auction_id: 'auc_102',
      property_id: 'prop_2',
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
      offer_id: 'off_cheap',
      auction_id: 'auc_102',
      property_id: 'prop_1',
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
    expect(state.offers[0]!.offer_id).toBe('off_cheap');
    expect(state.offers[0]!.offer_gross_paise).toBe(260_000);
    expect(state.offers[1]!.offer_id).toBe('off_expensive');
    // Auction status transitions to OFFERS_RECEIVED
    expect(state.activeAuction?.status).toBe('OFFERS_RECEIVED');
  });

  it('upserts offers by property_id to prevent duplicate cards on revised counter-offers', () => {
    const now = nowServerMs();
    useAuctionStore.getState().startAuction({
      auction_id: 'auc_102_upsert',
      room_tier: 'DELUXE',
      gross_bid_paise: 300_000 as Paise,
      business_date: '2026-11-01',
      expires_at_epoch_ms: now + 60_000,
      guest_distance_m: 400,
    });

    // Hotel Clarks Bareilly submits initial offer
    useAuctionStore.getState().addOffer({
      offer_id: 'off_initial',
      auction_id: 'auc_102_upsert',
      property_id: 'prop_clarks',
      property_name: 'Hotel Clarks Bareilly',
      star_rating: 4,
      room_tier: 'DELUXE',
      offer_gross_paise: 290_000 as Paise,
      perks: ['BUFFET_BREAKFAST'],
      distance_m: 350,
      eta_minutes: 6,
      received_at_epoch_ms: now,
    });

    expect(useAuctionStore.getState().offers.length).toBe(1);
    expect(useAuctionStore.getState().offers[0]!.offer_gross_paise).toBe(290_000);

    // Hotel Clarks Bareilly submits revised counter-offer with NEW offer_id
    useAuctionStore.getState().addOffer({
      offer_id: 'off_revised_counter',
      auction_id: 'auc_102_upsert',
      property_id: 'prop_clarks',
      property_name: 'Hotel Clarks Bareilly',
      star_rating: 4,
      room_tier: 'DELUXE',
      offer_gross_paise: 270_000 as Paise,
      perks: ['BUFFET_BREAKFAST', 'LATE_CHECKOUT_2PM'],
      distance_m: 350,
      eta_minutes: 6,
      received_at_epoch_ms: now + 5000,
    });

    const offers = useAuctionStore.getState().offers;
    // Must remain 1 offer (upserted for prop_clarks), not 2
    expect(offers.length).toBe(1);
    expect(offers[0]!.offer_id).toBe('off_revised_counter');
    expect(offers[0]!.offer_gross_paise).toBe(270_000);
    expect(offers[0]!.perks).toContain('LATE_CHECKOUT_2PM');
  });

  it('accepts an offer, transitions status to PAYMENT_PENDING, and records 180s hold', () => {
    const now = nowServerMs();
    useAuctionStore.getState().startAuction({
      auction_id: 'auc_103',
      room_tier: 'EXECUTIVE',
      gross_bid_paise: 400_000 as Paise,
      business_date: '2026-11-01',
      expires_at_epoch_ms: now + 60_000,
      guest_distance_m: 500,
    });

    const paymentHoldExpiry = now + 180_000;
    useAuctionStore.getState().acceptOffer('auc_103', 'off_chosen', paymentHoldExpiry);

    const auction = useAuctionStore.getState().activeAuction;
    expect(auction?.status).toBe('PAYMENT_PENDING');
    expect(auction?.accepted_offer_id).toBe('off_chosen');
    expect(auction?.payment_hold_expires_at_epoch_ms).toBe(paymentHoldExpiry);

    // Context-aware getRemainingTtlMs switches to payment hold (180s), not 60s
    const remainingHold = useAuctionStore.getState().getRemainingPaymentHoldTtlMs();
    expect(remainingHold).toBeGreaterThan(170_000);
    expect(remainingHold).toBeLessThanOrEqual(180_000);
    expect(Math.abs(useAuctionStore.getState().getRemainingTtlMs() - remainingHold)).toBeLessThanOrEqual(5);
    expect(useAuctionStore.getState().isPaymentHoldExpired()).toBe(false);
  });

  it('validates inbound WebSocket frames and updates store via WsServerFrameSchema', () => {
    const now = nowServerMs();
    useAuctionStore.getState().startAuction({
      auction_id: 'auc_104',
      room_tier: 'STANDARD',
      gross_bid_paise: 180_000 as Paise,
      business_date: '2026-11-01',
      expires_at_epoch_ms: now + 60_000,
      guest_distance_m: 200,
    });

    // 1. PAYMENT_CAPTURED with valid frame
    useAuctionStore.getState().handleWebSocketEvent({
      type: 'PAYMENT_CAPTURED',
      payload: {
        booking_id: 'bkg_999',
        auction_id: 'auc_104',
        property_id: 'prop_clarks',
        allocated_room_type: 'STANDARD',
        gross_paise: 180_000,
        business_date: '2026-11-01',
        ed25519_keycard_token: 'ed25519_signed_pass_token_abcdef1234567890',
      },
    });

    let state = useAuctionStore.getState();
    expect(state.activeAuction?.status).toBe('CAPTURED');
    expect(state.activeAuction?.booking_id).toBe('bkg_999');
    expect(state.activeAuction?.ed25519_keycard_token).toBe('ed25519_signed_pass_token_abcdef1234567890');

    // 2. Malformed frame (e.g. invalid action/type) should be safely rejected without crashing
    useAuctionStore.getState().handleWebSocketEvent({
      type: 'INVALID_FRAME_TYPE',
      payload: { corrupt: true },
    });

    // State remains CAPTURED
    expect(useAuctionStore.getState().activeAuction?.status).toBe('CAPTURED');

    // 3. REFUND_PENDING
    useAuctionStore.getState().handleWebSocketEvent({
      type: 'REFUND_PENDING',
      payload: {
        booking_id: 'bkg_999',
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

  it('hydrates active auction state and deduplicates multiple offers for same property', async () => {
    const mockFetcher = async () => ({
      active: true,
      auction: {
        auction_id: 'auc_hydrated',
        room_tier: 'SUITE' as const,
        bid_amount_paise: 500_000,
        business_date: '2026-11-01',
        expires_at: Math.floor(Date.now() / 1000) + 45, // Python epoch seconds
        payment_hold_expires_at: Math.floor(Date.now() / 1000) + 180,
        guest_distance_m: 600,
      },
      offers: [
        {
          offer_id: 'off_h1_expensive',
          auction_id: 'auc_hydrated',
          property_id: 'prop_clarks',
          price_paise: 490_000,
          room_tier: 'SUITE' as const,
        },
        {
          offer_id: 'off_h1_cheaper_counter',
          auction_id: 'auc_hydrated',
          property_id: 'prop_clarks', // Same property!
          price_paise: 470_000,
          room_tier: 'SUITE' as const,
        },
        {
          offer_id: 'off_h2',
          auction_id: 'auc_hydrated',
          property_id: 'prop_radisson',
          price_paise: 480_000,
          room_tier: 'SUITE' as const,
        },
      ],
    });

    await useAuctionStore.getState().hydrateActiveAuctions(mockFetcher);

    const state = useAuctionStore.getState();
    expect(state.activeAuction).not.toBeNull();
    expect(state.activeAuction?.auction_id).toBe('auc_hydrated');
    expect(state.activeAuction?.gross_bid_paise).toBe(500_000);
    // 3 offers in snapshot became 2 unique properties
    expect(state.offers.length).toBe(2);
    // Clarks kept the cheaper ₹4,700 counter-offer
    expect(state.offers[0]!.property_id).toBe('prop_clarks');
    expect(state.offers[0]!.offer_gross_paise).toBe(470_000);
    expect(state.offers[1]!.property_id).toBe('prop_radisson');
    expect(state.offers[1]!.offer_gross_paise).toBe(480_000);
    expect(state.lastHydratedAtMs).toBeTypeOf('number');
  });

  it('calculates remaining TTL anchored to nowServerMs()', () => {
    const now = nowServerMs();
    useAuctionStore.getState().startAuction({
      auction_id: 'auc_ttl',
      room_tier: 'DELUXE',
      gross_bid_paise: 220_000 as Paise,
      business_date: '2026-11-01',
      expires_at_epoch_ms: now + 30_000,
      guest_distance_m: 300,
    });

    const remaining = useAuctionStore.getState().getRemainingAuctionTtlMs();
    expect(remaining).toBeGreaterThan(25_000);
    expect(remaining).toBeLessThanOrEqual(30_000);
    expect(useAuctionStore.getState().isAuctionExpired()).toBe(false);

    // Fast forward server clock
    syncServerClock(Date.now() + 35_000);
    expect(useAuctionStore.getState().getRemainingAuctionTtlMs()).toBe(0);
    expect(useAuctionStore.getState().isAuctionExpired()).toBe(true);
  });
});
