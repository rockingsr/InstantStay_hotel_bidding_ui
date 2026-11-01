// apps/guest-web/src/legal-compliance.ts
import { computeTtlVisualState, type TtlVisualState } from '@instay/ui-kit/tokens';

export const INSTAY_STATUTORY_LEGAL_REGISTRY = {
  legalEntityName: 'InStay Hospitality Technologies Private Limited',
  cin: 'U55101UP2026PTC210842',
  gstin: '09AABCU9603R1ZL',
  sacCode: '996311',
  registeredOfficeAddress: 'Civil Lines, Station Road Corridor, Bareilly, Uttar Pradesh - 243001, India',
  grievanceOfficer: {
    name: 'Nodal Grievance Officer — InStay Operations (UP-25)',
    email: 'grievance@instay.in',
    helplineE164: '+915812409900',
    acknowledgementSlaHours: 24,
    resolutionSlaDays: 15,
  },
  dpdpCompliance: {
    actReference: 'Digital Personal Data Protection Act, 2023 (DPDP Act)',
    foregroundLocationOnly: true,
    rawNationalIdStorageProhibited: true,
    allowedKycModes: ['PASSPORT', 'DRIVING_LICENSE', 'VOTER_ID_EPIC', 'DIGILOCKER_OAUTH'] as const,
    inAppPiiDeletionEndpoint: 'DELETE /api/v1/users/me',
    statutoryTaxLedgerRetentionYears: 8, // Companies Act 2013 & CGST Act Section 36
  },
  escrowAndRefundPolicy: {
    paymentHoldWindowSeconds: 180,
    holdReaperCutoffSeconds: 210,
    lateWebhookAutoRefundTrigger: 'AUTOMATIC_INSTANT_REVERSAL',
    refundSettlementSlaBusinessDays: 5,
  },
} as const;

export function buildDesktopUpiQrSessionState(
  paymentOrderId: string,
  grossPaise: number,
  remainingHoldMs: number
): {
  paymentOrderId: string;
  grossPaise: number;
  ttlVisual: TtlVisualState;
  isExpired: boolean;
} {
  const ttlVisual = computeTtlVisualState(remainingHoldMs, 180_000);
  return {
    paymentOrderId,
    grossPaise,
    ttlVisual,
    isExpired: ttlVisual.urgencyTier === 'EXPIRED',
  };
}
