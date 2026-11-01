// apps/guest-mobile/src/__tests__/guest-flows.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { InStayHttpClient } from '@instay/auction-client';
import { useAuctionStore } from '@instay/auction-client';
import { GuestAuthController } from '../features/auth/otp-auth-controller';
import { ZoneRadarController } from '../features/radar/zone-radar-controller';
import { ReverseAuctionController } from '../features/auction/reverse-auction-controller';
import { EscrowCheckoutController } from '../features/checkout/escrow-checkout-controller';
import { AegisPassController } from '../features/pass/aegis-pass-controller';

describe('apps/guest-mobile Unit Test Suite', () => {
  let mockHttpClient: InStayHttpClient;
  let mockSecureStorage: {
    data: Record<string, string>;
    setItem: (k: string, v: string) => Promise<void>;
    getItem: (k: string) => Promise<string | null>;
    deleteItem: (k: string) => Promise<void>;
  };

  beforeEach(() => {
    useAuctionStore.setState({
      activeAuction: null,
      offers: [],
      partnerIncomingBids: [],
      zoneHaltStatus: {},
      connectionStatus: 'CONNECTED',
      lastHydratedAtMs: null,
      isHydrating: false,
      error: null,
    });

    mockSecureStorage = {
      data: {},
      setItem: vi.fn(async (k: string, v: string) => {
        mockSecureStorage.data[k] = v;
      }),
      getItem: vi.fn(async (k: string) => mockSecureStorage.data[k] ?? null),
      deleteItem: vi.fn(async (k: string) => {
        delete mockSecureStorage.data[k];
      }),
    };

    mockHttpClient = new InStayHttpClient({
      baseUrl: 'https://api.instay.in',
      getAccessToken: vi.fn(async () => 'mock_token'),
      getDeviceIntegrityToken: vi.fn(async () => 'test-device-attestation-token'),
    });
  });

  describe('GuestAuthController (fe-5)', () => {
    it('rejects invalid non-Indian or malformed phone numbers', async () => {
      const auth = new GuestAuthController(mockHttpClient, mockSecureStorage);
      await expect(auth.requestOtp('+15559998888')).rejects.toThrow('INVALID_INDIAN_MOBILE_NUMBER');
      await expect(auth.requestOtp('9876543210')).rejects.toThrow('INVALID_INDIAN_MOBILE_NUMBER');
    });

    it('enforces 60-second cooldown window on repeated OTP requests', async () => {
      const auth = new GuestAuthController(mockHttpClient, mockSecureStorage);
      vi.spyOn(mockHttpClient, 'request').mockResolvedValueOnce({
        request_id: 'req_otp_001',
        cooldown_seconds: 60,
        channel: 'WHATSAPP',
      });

      const res = await auth.requestOtp('+919876543210');
      expect(res.request_id).toBe('req_otp_001');
      expect(auth.getRemainingCooldownSeconds()).toBeGreaterThan(0);

      await expect(auth.requestOtp('+919876543210')).rejects.toThrow('OTP_COOLDOWN_ACTIVE');
    });

    it('verifies valid 6-digit OTP and persists authentication tokens in SecureStore', async () => {
      const auth = new GuestAuthController(mockHttpClient, mockSecureStorage);
      vi.spyOn(mockHttpClient, 'request').mockResolvedValueOnce({
        access_token: 'jwt_access_token_mock',
        refresh_token: 'jwt_refresh_token_mock',
        user_id: 'usr_guest_001',
      });

      const session = await auth.verifyOtp('req_otp_001', '847291');
      expect(session.user_id).toBe('usr_guest_001');
      expect(mockSecureStorage.setItem).toHaveBeenCalledWith('instay_access_token', 'jwt_access_token_mock');
      expect(mockSecureStorage.setItem).toHaveBeenCalledWith('instay_refresh_token', 'jwt_refresh_token_mock');
    });

    it('handles Apple Reviewer sandbox credential via backend claims without client branching', async () => {
      const auth = new GuestAuthController(mockHttpClient, mockSecureStorage);
      vi.spyOn(mockHttpClient, 'request').mockResolvedValueOnce({
        access_token: 'jwt_reviewer_token_mock',
        refresh_token: 'jwt_reviewer_refresh_mock',
        user_id: 'usr_apple_reviewer',
        sandbox_zone: 'BAREILLY_REVIEW_24_7',
      });

      const session = await auth.verifyOtp('req_reviewer_001', '847291');
      expect(session.sandbox_zone).toBe('BAREILLY_REVIEW_24_7');
      expect(mockSecureStorage.data['instay_access_token']).toBe('jwt_reviewer_token_mock');
    });

    it('requires exact confirmation phrase to delete account and clears all local credentials', async () => {
      const auth = new GuestAuthController(mockHttpClient, mockSecureStorage);
      mockSecureStorage.data['instay_access_token'] = 'active_token';
      mockSecureStorage.data['instay_refresh_token'] = 'active_refresh';
      mockSecureStorage.data['instay_aegis_pass_token'] = 'active_pass';

      await expect(auth.deleteMyAccountPermanently('delete me')).rejects.toThrow('CONFIRMATION_PHRASE_MISMATCH');

      vi.spyOn(mockHttpClient, 'request').mockResolvedValueOnce({ deleted: true });
      await auth.deleteMyAccountPermanently('DELETE MY ACCOUNT');

      expect(mockSecureStorage.deleteItem).toHaveBeenCalledWith('instay_access_token');
      expect(mockSecureStorage.deleteItem).toHaveBeenCalledWith('instay_refresh_token');
      expect(mockSecureStorage.deleteItem).toHaveBeenCalledWith('instay_aegis_pass_token');
      expect(mockSecureStorage.data['instay_access_token']).toBeUndefined();
    });
  });

  describe('ZoneRadarController', () => {
    it('rejects coordinates out of WGS84 range', async () => {
      const mockSocket = { subscribe: vi.fn(), unsubscribe: vi.fn() } as any;
      const radar = new ZoneRadarController(mockHttpClient, mockSocket, useAuctionStore);

      await expect(radar.checkOperationalZone({ lat: 95.0, lng: 79.4 })).rejects.toThrow(RangeError);
      await expect(radar.checkOperationalZone({ lat: 28.3, lng: 195.0 })).rejects.toThrow(RangeError);
    });

    it('checks operational zone, subscribes to WebSocket updates, and synchronizes store halt state', async () => {
      const mockSocket = { subscribe: vi.fn(), unsubscribe: vi.fn() } as any;
      const radar = new ZoneRadarController(mockHttpClient, mockSocket, useAuctionStore);

      vi.spyOn(mockHttpClient, 'request').mockResolvedValueOnce({
        zone_id: 'UP-25',
        h3_index_res6: '863da11afffffff',
        is_active: true,
        is_halted: false,
        active_properties_count: 14,
        city_floor_paise: 120_000,
      });

      const res = await radar.checkOperationalZone({ lat: 28.3372, lng: 79.4126 });
      expect(res.zone_id).toBe('UP-25');
      expect(mockSocket.subscribe).toHaveBeenCalledWith('zone:UP-25');

      const haltStatus = useAuctionStore.getState().zoneHaltStatus['UP-25'];
      expect(haltStatus).toBeDefined();
      expect(haltStatus?.is_halted).toBe(false);
    });
  });

  describe('ReverseAuctionController', () => {
    it('blocks auction broadcast if operational zone is halted', async () => {
      useAuctionStore.getState().setZoneHaltStatus('UP-25', {
        is_halted: true,
        scope: 'CITY_ZONE',
        reason: 'District Administration Monsoon Curfew',
      });

      const controller = new ReverseAuctionController(mockHttpClient, useAuctionStore);
      await expect(
        controller.broadcastAuction({
          zoneId: 'UP-25',
          roomTier: 'DELUXE',
          grossBidPaise: 180_000,
          lat: 28.3372,
          lng: 79.4126,
          radiusKm: 3,
        })
      ).rejects.toThrow('ZONE_HALTED:UP-25');
    });

    it('rejects bids outside the statutory ₹1,200 to ₹7,800 range', async () => {
      const controller = new ReverseAuctionController(mockHttpClient, useAuctionStore);

      await expect(
        controller.broadcastAuction({
          zoneId: 'UP-25',
          roomTier: 'DELUXE',
          grossBidPaise: 90_000, // Below ₹1,200
          lat: 28.3372,
          lng: 79.4126,
          radiusKm: 3,
        })
      ).rejects.toThrow();

      await expect(
        controller.broadcastAuction({
          zoneId: 'UP-25',
          roomTier: 'DELUXE',
          grossBidPaise: 950_000, // Above ₹7,800
          lat: 28.3372,
          lng: 79.4126,
          radiusKm: 3,
        })
      ).rejects.toThrow();
    });

    it('computes integer split-the-difference counter-bid and dispatches counter endpoint', async () => {
      const controller = new ReverseAuctionController(mockHttpClient, useAuctionStore);
      vi.spyOn(mockHttpClient, 'request').mockResolvedValueOnce({
        counter_gross_paise: 165_000,
        status: 'COUNTER_SENT',
      });

      // Guest bid 150_000, Hotel offer 180_001 -> split: floor((150000 + 180001)/2) = 165000
      const res = await controller.submitOneTapSplitCounter({
        auctionId: 'auc_test_001',
        offerId: 'off_test_001',
        guestBidPaise: 150_000,
        hotelOfferPaise: 180_001,
      });

      expect(res.counter_gross_paise).toBe(165_000);
      expect(res.status).toBe('COUNTER_SENT');
    });
  });

  describe('EscrowCheckoutController (fe-6)', () => {
    it('locks offer, invokes UPI checkout, and reconciles CONFIRMED status into store and SecureStore', async () => {
      const mockPaymentSdk = {
        openUpiCheckout: vi.fn().mockResolvedValue({ sdkSubmitted: true }),
      };

      const controller = new EscrowCheckoutController(
        mockHttpClient,
        useAuctionStore,
        mockPaymentSdk,
        mockSecureStorage
      );

      vi.spyOn(mockHttpClient, 'request')
        .mockResolvedValueOnce({
          booking_id: 'bk_confirmed_001',
          auction_id: 'auc_checkout_001',
          payment_order_id: 'order_upi_001',
          gateway: 'RAZORPAY_ROUTE',
          gross_amount_paise: 150_000,
          hold_expires_at_epoch_ms: Date.now() + 180_000,
        })
        .mockResolvedValueOnce({
          booking_id: 'bk_confirmed_001',
          status: 'CONFIRMED',
          ed25519_keycard_token: 'ed25519_signed_pass_token_string_32chars',
        });

      // Set initial store active auction
      useAuctionStore.getState().upsertAuction({
        auction_id: 'auc_checkout_001',
        room_tier: 'DELUXE',
        gross_bid_paise: 150_000,
        business_date: '2026-11-01',
        expires_at_epoch_ms: Date.now() + 60_000,
      });

      const res = await controller.lockOfferAndStartEscrowCheckout('auc_checkout_001', 'off_hotel_001');

      expect(res.status).toBe('CONFIRMED');
      expect(mockPaymentSdk.openUpiCheckout).toHaveBeenCalledWith({
        orderId: 'order_upi_001',
        amountPaise: 150_000,
        gateway: 'RAZORPAY_ROUTE',
      });
      expect(mockSecureStorage.setItem).toHaveBeenCalledWith(
        'instay_aegis_pass_token',
        'ed25519_signed_pass_token_string_32chars'
      );

      // Verify store transitioned from PAYMENT_PENDING to CAPTURED
      const state = useAuctionStore.getState();
      expect(state.activeAuction?.status).toBe('CAPTURED');
      expect(state.activeAuction?.booking_id).toBe('bk_confirmed_001');
    });

    it('reconciles REFUND_PENDING status on foreground resume when hold expired', async () => {
      const mockPaymentSdk = { openUpiCheckout: vi.fn() };
      const controller = new EscrowCheckoutController(
        mockHttpClient,
        useAuctionStore,
        mockPaymentSdk,
        mockSecureStorage
      );

      useAuctionStore.getState().upsertAuction({
        auction_id: 'auc_expired_001',
        room_tier: 'DELUXE',
        gross_bid_paise: 150_000,
        business_date: '2026-11-01',
        expires_at_epoch_ms: Date.now() + 60_000,
      });

      vi.spyOn(mockHttpClient, 'request').mockResolvedValueOnce({
        booking_id: 'bk_late_001',
        status: 'REFUND_PENDING',
        refund_reason: 'HOLD_EXPIRED_210S_REAPER',
        refund_amount_paise: 150_000,
      });

      const res = await controller.reconcileBookingStatusOnForegroundResume('bk_late_001');
      expect(res.status).toBe('REFUND_PENDING');

      const state = useAuctionStore.getState();
      expect(state.activeAuction?.status).toBe('REFUND_PENDING');
      expect(state.activeAuction?.refund_details?.reason).toBe('HOLD_EXPIRED_210S_REAPER');
    });
  });

  describe('AegisPassController (fe-7)', () => {
    it('records arrival signal only when guest is within 100m radius of hotel', async () => {
      const controller = new AegisPassController(mockHttpClient, mockSecureStorage);
      vi.spyOn(mockHttpClient, 'request').mockResolvedValue({ recorded: true });

      const hotelCoords = { lat: 28.3568, lng: 79.4194 }; // Civil Lines Hotel

      // 1. Guest is 2km away -> no signal dispatched
      const farResult = await controller.sendBooleanArrivalSignal(
        'bk_001',
        { lat: 28.3372, lng: 79.4126 }, // Bareilly Junction
        hotelCoords
      );
      expect(farResult.within100m).toBe(false);
      expect(farResult.recorded).toBe(false);

      // 2. Guest is 30m away -> signal dispatched
      const nearResult = await controller.sendBooleanArrivalSignal(
        'bk_001',
        { lat: 28.3569, lng: 79.4195 },
        hotelCoords
      );
      expect(nearResult.within100m).toBe(true);
      expect(nearResult.recorded).toBe(true);
    });

    it('enforces UIDAI compliance: rejects raw Aadhaar documents and requires 64-char SHA-256 digests', async () => {
      const controller = new AegisPassController(mockHttpClient, mockSecureStorage);
      const validHash = 'a'.repeat(64);

      // Rejects AADHAAR
      await expect(
        controller.submitEdgeKycAttestation({
          bookingId: 'bk_001',
          documentType: 'AADHAAR' as any,
          selfieSha256Hex: validHash,
          documentSha256Hex: validHash,
        })
      ).rejects.toThrow('UNSUPPORTED_KYC_DOCUMENT_TYPE');

      // Rejects invalid selfie hash length
      await expect(
        controller.submitEdgeKycAttestation({
          bookingId: 'bk_001',
          documentType: 'PASSPORT',
          selfieSha256Hex: 'bad_hash',
          documentSha256Hex: validHash,
        })
      ).rejects.toThrow('INVALID_SELFIE_HASH');

      // Rejects invalid document hash
      await expect(
        controller.submitEdgeKycAttestation({
          bookingId: 'bk_001',
          documentType: 'DIGILOCKER_OAUTH',
          selfieSha256Hex: validHash,
          documentSha256Hex: 'short',
        })
      ).rejects.toThrow('INVALID_DOCUMENT_HASH');

      // Accepts valid allowed document type with valid hashes
      vi.spyOn(mockHttpClient, 'request').mockResolvedValueOnce({ verified: true });
      const kycRes = await controller.submitEdgeKycAttestation({
        bookingId: 'bk_001',
        documentType: 'DRIVING_LICENSE',
        selfieSha256Hex: validHash,
        documentSha256Hex: validHash,
      });
      expect(kycRes.verified).toBe(true);
    });

    it('generates statutory B2B GST tax invoice with pure integer calculation and GSTIN validation', () => {
      const controller = new AegisPassController(mockHttpClient, mockSecureStorage);

      const invoice = controller.generateB2BGstInvoice({
        bookingId: 'bk_gst_001',
        customerGstin: '27AAPFU0939F1ZV', // Maharashtra
        hotelGstin: '09AABCU9603R1ZL',    // Bareilly, Uttar Pradesh
        grossBidPaise: 350_000,            // ₹3,500
        paymentConfirmedIsoTimestamp: '2026-11-01T12:00:00.000Z',
        businessDate: '2026-11-01',
      });

      expect(invoice.bookingId).toBe('bk_gst_001');
      expect(invoice.sacCode).toBe('996311');
      expect(invoice.customerStateCode).toBe('27');
      expect(invoice.breakdown.grossBidPaise).toBe(350_000);
      expect(invoice.formattedGrossTotal).toBe('₹3,500.00');

      // Rejects invalid customer GSTIN
      expect(() =>
        controller.generateB2BGstInvoice({
          bookingId: 'bk_bad_001',
          customerGstin: '09INVALIDGSTIN99',
          hotelGstin: '09AABCU9603R1ZL',
          grossBidPaise: 350_000,
          paymentConfirmedIsoTimestamp: '2026-11-01T12:00:00.000Z',
          businessDate: '2026-11-01',
        })
      ).toThrow(/INVALID_CUSTOMER_GSTIN/);
    });
  });
});
