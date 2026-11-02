// apps/admin-portal/src/__tests__/admin-portal.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { InStayHttpClient, useAuctionStore } from '@instay/auction-client';
import { CircuitBreakerController } from '../features/circuit-breaker/circuit-breaker-controller';
import { NightOpsController } from '../features/relocation/night-ops-controller';
import { DailyReconciliationController } from '../features/reconciliation/daily-recon-controller';

describe('apps/admin-portal Unit Test Suite', () => {
  let mockHttpClient: InStayHttpClient;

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

    mockHttpClient = new InStayHttpClient({
      baseUrl: 'https://api.instay.in',
      getAccessToken: vi.fn(async () => 'admin_jwt_assertion'),
    });
  });

  describe('CircuitBreakerController (fe-10)', () => {
    it('enforces Cloudflare Access mTLS assertion and Two-Person rule (initiator !== approver)', async () => {
      const controller = new CircuitBreakerController(mockHttpClient, useAuctionStore);

      // 1. Missing / short Cloudflare Access assertion
      await expect(
        controller.executeScopedCircuitBreaker({
          scope: 'CITY_ZONE',
          targetId: 'UP-25',
          isHalted: true,
          initiatorAdminId: 'admin_ops_01',
          approverAdminId: 'admin_ops_02',
          typedConfirmationPhrase: 'HALT BAREILLY UP-25',
          auditReason: 'Severe law and order curfew order issued by Bareilly DM',
          totpCode: '908172',
          cfAccessJwtAssertion: 'short',
        })
      ).rejects.toThrow('MISSING_CLOUDFLARE_ACCESS_MTLS_ASSERTION');

      // 2. Self-approval violation
      await expect(
        controller.executeScopedCircuitBreaker({
          scope: 'CITY_ZONE',
          targetId: 'UP-25',
          isHalted: true,
          initiatorAdminId: 'admin_ops_01',
          approverAdminId: 'admin_ops_01', // Identical admin
          typedConfirmationPhrase: 'HALT BAREILLY UP-25',
          auditReason: 'Severe law and order curfew order issued by Bareilly DM',
          totpCode: '908172',
          cfAccessJwtAssertion: 'cf_access_valid_jwt_header_string_20_chars',
        })
      ).rejects.toThrow(/TWO_PERSON_APPROVAL_VIOLATION/);
    });

    it('enforces exact typed confirmation phrase and minimum 10-char audit justification', async () => {
      const controller = new CircuitBreakerController(mockHttpClient, useAuctionStore);

      // Wrong phrase
      await expect(
        controller.executeScopedCircuitBreaker({
          scope: 'CITY_ZONE',
          targetId: 'UP-25',
          isHalted: true,
          initiatorAdminId: 'admin_ops_01',
          approverAdminId: 'admin_ops_02',
          typedConfirmationPhrase: 'HALT UP-25', // Should be "HALT BAREILLY UP-25"
          auditReason: 'Severe law and order curfew order issued by Bareilly DM',
          totpCode: '908172',
          cfAccessJwtAssertion: 'cf_access_valid_jwt_header_string_20_chars',
        })
      ).rejects.toThrow(/CONFIRMATION_PHRASE_MISMATCH/);

      // Short reason (< 10 chars)
      await expect(
        controller.executeScopedCircuitBreaker({
          scope: 'CITY_ZONE',
          targetId: 'UP-25',
          isHalted: true,
          initiatorAdminId: 'admin_ops_01',
          approverAdminId: 'admin_ops_02',
          typedConfirmationPhrase: 'HALT BAREILLY UP-25',
          auditReason: 'Curfew', // Only 6 chars
          totpCode: '908172',
          cfAccessJwtAssertion: 'cf_access_valid_jwt_header_string_20_chars',
        })
      ).rejects.toThrow(/AUDIT_REASON_TOO_SHORT/);
    });

    it('dispatches circuit breaker with mTLS headers, 6-digit TOTP, and updates Zustand store halt state', async () => {
      const controller = new CircuitBreakerController(mockHttpClient, useAuctionStore);
      vi.spyOn(mockHttpClient, 'request').mockResolvedValueOnce({
        halt_id: 'halt_001',
        scope: 'CITY_ZONE',
        target_id: 'UP-25',
        is_halted: true,
        released_holds_count: 3,
        executed_at_epoch_ms: Date.now(),
      });

      const res = await controller.executeScopedCircuitBreaker({
        scope: 'CITY_ZONE',
        targetId: 'UP-25',
        isHalted: true,
        initiatorAdminId: 'admin_ops_01',
        approverAdminId: 'admin_ops_02',
        typedConfirmationPhrase: 'HALT BAREILLY UP-25',
        auditReason: 'Severe law and order curfew order issued by Bareilly DM',
        totpCode: '908172',
        cfAccessJwtAssertion: 'cf_access_valid_jwt_header_string_20_chars',
      });

      expect(res.halt_id).toBe('halt_001');
      expect(res.is_halted).toBe(true);

      // Zustand store must immediately reflect the halted state
      const haltInfo = useAuctionStore.getState().zoneHaltStatus['UP-25'];
      expect(haltInfo).toBeDefined();
      expect(haltInfo?.is_halted).toBe(true);
      expect(haltInfo?.reason).toContain('Severe law and order curfew');
    });
  });

  describe('NightOpsController (fe-10 Section 3.5 Relocation & Float Ledger)', () => {
    it('computes exact Section 3.5 signed integer paise relocation ledger audit', () => {
      const nightOps = new NightOpsController(mockHttpClient);

      // Original bid: ₹2,200 (220,000 paise), Backup hotel: ₹2,600 (260,000 paise)
      const audit = nightOps.computeRelocationLedgerAudit({
        bookingId: 'bk_relocate_001',
        defaultingPropertyId: 'prop_hotel_default_01',
        backupPropertyId: 'prop_hotel_backup_02',
        originalEscrowBidPaise: 220_000,
        backupHotelTariffPaise: 260_000,
      });

      expect(audit.originalEscrowBidPaise).toBe(220_000);
      expect(audit.backupHotelTariffPaise).toBe(260_000);
      expect(audit.tariffDifferentialSignedPaise).toBe(-40_000); // -₹400.00
      expect(audit.guestInconvenienceCreditSignedPaise).toBe(-50_000); // -₹500.00
      expect(audit.totalFloatDrawdownSignedPaise).toBe(-90_000); // -₹900.00
      expect(audit.remainingFloatBalancePaise).toBe(2_410_000); // ₹24,100.00 remaining of ₹25,000
      expect(audit.defaultingHotelNetPenaltySignedPaise).toBe(-100_000); // -₹1,000.00 net penalty debit
      expect(audit.defaultingHotelTotalLiabilitySignedPaise).toBe(-320_000); // -₹3,200.00 total liability

      expect(audit.formatted.remainingFloatBalance).toBe('₹24,100.00');
      expect(audit.formatted.defaultingHotelTotalLiability).toBe('-₹3,200.00');
    });

    it('executes 1-click guest relocation and updates internal float balance', async () => {
      const nightOps = new NightOpsController(mockHttpClient);
      vi.spyOn(mockHttpClient, 'request').mockResolvedValueOnce({ relocated: true });

      const audit = await nightOps.executeOneClickGuestRelocation({
        bookingId: 'bk_relocate_002',
        defaultingPropertyId: 'prop_hotel_default_01',
        backupPropertyId: 'prop_hotel_backup_02',
        originalEscrowBidPaise: 220_000,
        backupHotelTariffPaise: 260_000,
        nightOpsLeadId: 'lead_ops_bareilly_01',
      });

      expect(audit.remainingFloatBalancePaise).toBe(2_410_000);
      expect(nightOps.getFloatBalancePaise()).toBe(2_410_000);
    });

    it('resolves Anti-No-Show disputes corroborating guest GPS arrival proof against tablet logs', () => {
      const nightOps = new NightOpsController(mockHttpClient);

      // Case 1: Guest arrived (<100m) and hotel denied check-in -> Hotel default
      const res1 = nightOps.resolveNoShowDispute({
        bookingId: 'bk_dispute_001',
        guestArrivalSignalWithin100m: true,
        kioskQrScanRecorded: false,
        nightOpsPhoneVerified: 'HOTEL_DENIED_CHECKIN',
      });
      expect(res1.verdict).toBe('GUEST_ARRIVED_HOTEL_DEFAULT');
      expect(res1.penalizeHotel).toBe(true);
      expect(res1.refundGuestEscrow).toBe(true);

      // Case 2: Guest never arrived (<100m false) and phone confirms no show -> Guest no show
      const res2 = nightOps.resolveNoShowDispute({
        bookingId: 'bk_dispute_002',
        guestArrivalSignalWithin100m: false,
        kioskQrScanRecorded: false,
        nightOpsPhoneVerified: 'GUEST_DID_NOT_ARRIVE',
      });
      expect(res2.verdict).toBe('CONFIRMED_GUEST_NO_SHOW');
      expect(res2.penalizeHotel).toBe(false);
      expect(res2.refundGuestEscrow).toBe(false);

      // Case 3: Ambiguous dispute -> Requires human Night Ops escalation call
      const res3 = nightOps.resolveNoShowDispute({
        bookingId: 'bk_dispute_003',
        guestArrivalSignalWithin100m: true,
        kioskQrScanRecorded: false,
        nightOpsPhoneVerified: undefined,
      });
      expect(res3.verdict).toBe('REQUIRES_NIGHT_OPS_CALL');
    });
  });

  describe('DailyReconciliationController (fe-10 07:00 AM Discrepancy Radar & Statutory Exports)', () => {
    it('detects gateway vs. database escrow discrepancies at 07:00 AM cutover', () => {
      const recon = new DailyReconciliationController();

      const gatewayRecords = [
        { paymentOrderId: 'order_001', bookingId: 'bk_001', capturedGrossPaise: 200_000 },
        { paymentOrderId: 'order_002', bookingId: 'bk_002', capturedGrossPaise: 300_000 }, // Amount mismatch
        { paymentOrderId: 'order_003', bookingId: 'bk_003', capturedGrossPaise: 250_000 }, // Captured in GW, but DB not confirmed
      ];

      const dbRecords = [
        {
          bookingId: 'bk_001',
          paymentOrderId: 'order_001',
          propertyId: 'prop_01',
          hotelGstin: '09AABCU9603R1ZL',
          hotelPan: 'AABCU9603R',
          status: 'CONFIRMED' as const,
          grossBidPaise: 200_000,
        },
        {
          bookingId: 'bk_002',
          paymentOrderId: 'order_002',
          propertyId: 'prop_01',
          hotelGstin: '09AABCU9603R1ZL',
          hotelPan: 'AABCU9603R',
          status: 'CONFIRMED' as const,
          grossBidPaise: 280_000, // DB has 280_000, Gateway has 300_000
        },
        {
          bookingId: 'bk_003',
          paymentOrderId: 'order_003',
          propertyId: 'prop_02',
          hotelGstin: '09AABCU9603R1ZL',
          hotelPan: 'AABCU9603R',
          status: 'EXPIRED' as const,
          grossBidPaise: 250_000,
        },
        {
          bookingId: 'bk_004',
          paymentOrderId: 'order_004',
          propertyId: 'prop_02',
          hotelGstin: '09AABCU9603R1ZL',
          hotelPan: 'AABCU9603R',
          status: 'CONFIRMED' as const,
          grossBidPaise: 180_000, // Confirmed in DB without gateway capture
        },
      ];

      const audit = recon.run0700AmDiscrepancyAudit(gatewayRecords, dbRecords);

      expect(audit.isClean).toBe(false);
      expect(audit.discrepancies).toHaveLength(3);

      const types = audit.discrepancies.map((d) => d.type);
      expect(types).toContain('AMOUNT_MISMATCH');
      expect(types).toContain('CAPTURED_IN_GATEWAY_NOT_CONFIRMED_IN_DB');
      expect(types).toContain('CONFIRMED_WITHOUT_GATEWAY_CAPTURE');
    });

    it('generates statutory GSTR-8 (0.5% TCS) and Form 26Q (0.1% TDS) CSV exports', () => {
      const recon = new DailyReconciliationController();

      const confirmed = [
        {
          bookingId: 'bk_101',
          paymentOrderId: 'order_101',
          propertyId: 'prop_bareilly_01',
          hotelGstin: '09AABCU9603R1ZL',
          hotelPan: 'AABCU9603R',
          status: 'CONFIRMED' as const,
          grossBidPaise: 200_000, // ₹2,000
        },
        {
          bookingId: 'bk_102',
          paymentOrderId: 'order_102',
          propertyId: 'prop_bareilly_01',
          hotelGstin: '09AABCU9603R1ZL',
          hotelPan: 'AABCU9603R',
          status: 'CONFIRMED' as const,
          grossBidPaise: 350_000, // ₹3,500 with Sec 194-O exemption
          exemptSec194O: true,
        },
      ];

      const exports = recon.generateStatutoryTaxExports(confirmed);

      expect(exports.totalTcsPaise).toBe(952 + 1667); // 2619 paise
      expect(exports.totalTdsPaise).toBe(200);        // 200 paise
      expect(exports.totalNetBankRemittancePaise).toBe(176_371 + 309_000); // 485,371 paise

      expect(exports.gstr8TcsCsv).toContain(
        'booking_id,property_id,hotel_gstin,base_tariff_paise,tcs_sec52_0_5pct_paise'
      );
      expect(exports.gstr8TcsCsv).toContain('bk_101,prop_bareilly_01,09AABCU9603R1ZL,190476,952');

      expect(exports.form26QTdsCsv).toContain(
        'booking_id,property_id,hotel_pan,gross_bid_paise,tds_sec194o_0_1pct_paise'
      );
      expect(exports.form26QTdsCsv).toContain('bk_101,prop_bareilly_01,AABCU9603R,200000,200');
      expect(exports.form26QTdsCsv).toContain('bk_102,prop_bareilly_01,AABCU9603R,350000,0');
    });

    it('approves partner KYC validating Uttar Pradesh (09) GSTIN and provisions 72-hour magic link', () => {
      const recon = new DailyReconciliationController();
      const simulatedNow = Date.parse('2026-11-01T12:00:00+05:30');

      // Rejects unverified bank account
      expect(() =>
        recon.approvePartnerKycAndProvisionMagicLink({
          propertyId: 'prop_01',
          gstin: '09AABCU9603R1ZL',
          bankAccountVerified: false,
        })
      ).toThrow('PARTNER_BANK_ACCOUNT_UNVERIFIED');

      // Rejects non-UP state code for Bareilly pilot
      expect(() =>
        recon.approvePartnerKycAndProvisionMagicLink({
          propertyId: 'prop_01',
          gstin: '27AAPFU0939F1ZV', // Maharashtra (27)
          bankAccountVerified: true,
        })
      ).toThrow(/UNSUPPORTED_PILOT_STATE_CODE:27/);

      // Approves valid UP (09) GSTIN and provisions 72h magic link
      const approval = recon.approvePartnerKycAndProvisionMagicLink({
        propertyId: 'prop_01',
        gstin: '09AABCU9603R1ZL',
        bankAccountVerified: true,
        overrideNowEpochMs: simulatedNow,
      });

      expect(approval.approved).toBe(true);
      expect(approval.normalizedGstin).toBe('09AABCU9603R1ZL');
      expect(approval.pan).toBe('AABCU9603R');
      expect(approval.magicLinkExpiresAtEpochMs).toBe(simulatedNow + 72 * 3600 * 1000);
    });
  });
});
