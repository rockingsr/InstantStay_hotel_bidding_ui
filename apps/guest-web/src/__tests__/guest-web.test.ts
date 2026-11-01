// apps/guest-web/src/__tests__/guest-web.test.ts
import { describe, it, expect } from 'vitest';
import {
  INSTAY_STATUTORY_LEGAL_REGISTRY,
  buildDesktopUpiQrSessionState,
} from '../legal-compliance';
import {
  BAREILLY_TRANSIT_CORRIDORS,
  generateCorridorSeoMetadata,
} from '../transit-seo';
import {
  validateTurnstileToken,
  generateDesktopUpiQrPayload,
} from '../web-checkout';

describe('apps/guest-web Unit Test Suite', () => {
  describe('Statutory Legal Compliance (DPDP & Escrow Registry)', () => {
    it('contains authoritative statutory company registration and Bareilly grievance contact', () => {
      expect(INSTAY_STATUTORY_LEGAL_REGISTRY.legalEntityName).toBe(
        'InStay Hospitality Technologies Private Limited'
      );
      expect(INSTAY_STATUTORY_LEGAL_REGISTRY.cin).toBe('U55101UP2026PTC210842');
      expect(INSTAY_STATUTORY_LEGAL_REGISTRY.sacCode).toBe('996311');
      expect(INSTAY_STATUTORY_LEGAL_REGISTRY.registeredOfficeAddress).toContain('Bareilly, Uttar Pradesh - 243001');

      const grievance = INSTAY_STATUTORY_LEGAL_REGISTRY.grievanceOfficer;
      expect(grievance.email).toBe('grievance@instay.in');
      expect(grievance.acknowledgementSlaHours).toBe(24);
      expect(grievance.resolutionSlaDays).toBe(15);
    });

    it('enforces statutory DPDP Act 2023 mandates and 8-year tax audit retention', () => {
      const dpdp = INSTAY_STATUTORY_LEGAL_REGISTRY.dpdpCompliance;
      expect(dpdp.actReference).toContain('Digital Personal Data Protection Act, 2023');
      expect(dpdp.foregroundLocationOnly).toBe(true);
      expect(dpdp.rawNationalIdStorageProhibited).toBe(true);
      expect(dpdp.allowedKycModes).toEqual([
        'PASSPORT',
        'DRIVING_LICENSE',
        'VOTER_ID_EPIC',
        'DIGILOCKER_OAUTH',
      ]);
      expect(dpdp.statutoryTaxLedgerRetentionYears).toBe(8);
    });

    it('enforces 180-second payment hold window and 210-second hold reaper policy', () => {
      const escrow = INSTAY_STATUTORY_LEGAL_REGISTRY.escrowAndRefundPolicy;
      expect(escrow.paymentHoldWindowSeconds).toBe(180);
      expect(escrow.holdReaperCutoffSeconds).toBe(210);
      expect(escrow.lateWebhookAutoRefundTrigger).toBe('AUTOMATIC_INSTANT_REVERSAL');
      expect(escrow.refundSettlementSlaBusinessDays).toBe(5);
    });

    it('builds desktop UPI QR session state with accurate TTL urgency tier', () => {
      // 120s remaining of 180s -> NORMAL urgency tier
      const activeState = buildDesktopUpiQrSessionState('order_123', 180_000, 120_000);
      expect(activeState.paymentOrderId).toBe('order_123');
      expect(activeState.grossPaise).toBe(180_000);
      expect(activeState.isExpired).toBe(false);
      expect(activeState.ttlVisual.urgencyTier).toBe('NORMAL');

      // 0ms remaining -> EXPIRED
      const expiredState = buildDesktopUpiQrSessionState('order_123', 180_000, 0);
      expect(expiredState.isExpired).toBe(true);
      expect(expiredState.ttlVisual.urgencyTier).toBe('EXPIRED');
    });
  });

  describe('Bareilly Transit Corridor SEO Metadata', () => {
    it('defines all 3 primary transit corridors in Bareilly UP-25', () => {
      expect(BAREILLY_TRANSIT_CORRIDORS).toHaveLength(3);
      const slugs = BAREILLY_TRANSIT_CORRIDORS.map((c) => c.slug);
      expect(slugs).toContain('railway-junction');
      expect(slugs).toContain('civil-lines');
      expect(slugs).toContain('satellite-bus-stand');
    });

    it('generates rich SSR metadata and Schema.org JSON-LD for Bareilly Junction (BE)', () => {
      const meta = generateCorridorSeoMetadata('railway-junction');
      expect(meta.title).toContain('Bareilly Junction Railway Station');
      expect(meta.title).toContain('Live 60s Reverse-Auction Hotels');
      expect(meta.canonicalUrl).toBe('https://instay.in/bareilly/railway-junction');
      expect(meta.jsonLd['@type']).toBe('LodgingReservation');
      expect(meta.jsonLd.areaServed.name).toContain('Bareilly Junction Railway Station');
      expect(meta.jsonLd.areaServed.geo.latitude).toBe(28.3372);
      expect(meta.jsonLd.areaServed.geo.longitude).toBe(79.4126);
    });

    it('throws error for unknown corridor slug', () => {
      expect(() => generateCorridorSeoMetadata('unknown-hub' as any)).toThrow(
        'UNKNOWN_CORRIDOR_SLUG:unknown-hub'
      );
    });
  });

  describe('Web Desktop Checkout Parity (Cloudflare Turnstile & Desktop QR)', () => {
    it('validates Turnstile bot protection token', () => {
      expect(validateTurnstileToken('')).toBe(false);
      expect(validateTurnstileToken('short')).toBe(false);
      expect(validateTurnstileToken('token with spaces in between')).toBe(false);
      expect(validateTurnstileToken('0.CfDJ8N3N9xO2p4xAm_valid_turnstile_token_string')).toBe(true);
    });

    it('generates 180-second desktop UPI QR code intent payload with pure integer amount', () => {
      const session = generateDesktopUpiQrPayload({
        paymentOrderId: 'order_desktop_001',
        payeeVpa: 'instay.escrow@icici',
        payeeName: 'InStay Hospitality',
        amountPaise: 250_000, // ₹2,500.00
        remainingHoldMs: 150_000,
        turnstileToken: '0.CfDJ8N3N9xO2p4xAm_valid_turnstile_token_string',
      });

      expect(session.paymentOrderId).toBe('order_desktop_001');
      expect(session.grossPaise).toBe(250_000);
      expect(session.isExpired).toBe(false);
      expect(session.qrPayloadString).toContain('upi://pay?');
      expect(session.qrPayloadString).toContain('pa=instay.escrow%40icici');
      expect(session.qrPayloadString).toContain('am=2500.00');
      expect(session.qrPayloadString).toContain('cu=INR');
    });

    it('rejects desktop QR payload generation if Turnstile token is invalid', () => {
      expect(() =>
        generateDesktopUpiQrPayload({
          paymentOrderId: 'order_bad_001',
          payeeVpa: 'instay.escrow@icici',
          payeeName: 'InStay Hospitality',
          amountPaise: 250_000,
          remainingHoldMs: 150_000,
          turnstileToken: 'invalid',
        })
      ).toThrow('INVALID_TURNSTILE_TOKEN');
    });
  });
});
