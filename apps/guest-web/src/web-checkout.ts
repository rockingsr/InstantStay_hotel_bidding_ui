// apps/guest-web/src/web-checkout.ts
import { computeTtlVisualState, type TtlVisualState } from '@instay/ui-kit/tokens';

export interface DesktopUpiQrSession {
  paymentOrderId: string;
  grossPaise: number;
  qrPayloadString: string;
  ttlVisual: TtlVisualState;
  isExpired: boolean;
}

export function validateTurnstileToken(token: string): boolean {
  if (!token || typeof token !== 'string') return false;
  // Turnstile tokens are base64-like alphanumeric strings with hyphens/underscores (>= 20 chars)
  return token.length >= 20 && !/\s/.test(token);
}

export function generateDesktopUpiQrPayload(params: {
  paymentOrderId: string;
  payeeVpa: string;
  payeeName: string;
  amountPaise: number;
  remainingHoldMs: number;
  turnstileToken: string;
}): DesktopUpiQrSession {
  if (!validateTurnstileToken(params.turnstileToken)) {
    throw new Error('INVALID_TURNSTILE_TOKEN');
  }

  // Format amount as rupees with 2 decimal places using pure integer math
  const wholePart = Math.floor(params.amountPaise / 100);
  const fracPart = (params.amountPaise % 100).toString().padStart(2, '0');
  const amountRupees = `${wholePart}.${fracPart}`;

  const upiString = `upi://pay?pa=${encodeURIComponent(params.payeeVpa)}&pn=${encodeURIComponent(
    params.payeeName
  )}&tr=${encodeURIComponent(params.paymentOrderId)}&am=${amountRupees}&cu=INR`;

  const ttlVisual = computeTtlVisualState(params.remainingHoldMs, 180_000);

  return {
    paymentOrderId: params.paymentOrderId,
    grossPaise: params.amountPaise,
    qrPayloadString: upiString,
    ttlVisual,
    isExpired: ttlVisual.urgencyTier === 'EXPIRED',
  };
}
