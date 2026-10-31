// packages/shared-types/src/ed25519-token.ts
import nacl from 'tweetnacl';
import { decodeUTF8, encodeUTF8, decodeBase64 } from 'tweetnacl-util';
import { getOperationalBusinessDate, nowServerMs } from './business-date';

export interface AegisPassPayload {
  v: 1;
  bid: string;          // booking_id
  pid: string;          // property_id
  tier: string;         // allocated_room_type
  bdate: string;        // YYYY-MM-DD (06:00 AM IST rollover)
  gross_paise: number;
  exp: number;          // Unix epoch seconds (11:00 AM IST checkout)
}

export type AegisCryptoVerifyResult =
  | { valid: true; payload: AegisPassPayload; verifiedAtEpochMs: number }
  | {
      valid: false;
      reason:
        | 'MALFORMED_TOKEN'
        | 'INVALID_KEY_OR_SIG_LENGTH'
        | 'INVALID_ED25519_SIGNATURE'
        | 'INVALID_PAYLOAD_SCHEMA'
        | 'WRONG_PROPERTY_ID'
        | `WRONG_BUSINESS_DATE (${string})`
        | 'PASS_EXPIRED'
        | 'CORRUPTED_QR_PAYLOAD';
    };

export function normalizeBase64(b64Url: string): string {
  const base64 = b64Url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = base64.length % 4;
  return pad === 0 ? base64 : base64 + '='.repeat(4 - pad);
}

export function isValidPayloadShape(raw: unknown): raw is AegisPassPayload {
  if (typeof raw !== 'object' || raw === null) return false;
  const p = raw as Record<string, unknown>;
  return (
    p.v === 1 &&
    typeof p.bid === 'string' &&
    p.bid.length > 0 &&
    typeof p.pid === 'string' &&
    p.pid.length > 0 &&
    typeof p.tier === 'string' &&
    p.tier.length > 0 &&
    typeof p.bdate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(p.bdate) &&
    typeof p.gross_paise === 'number' &&
    Number.isSafeInteger(p.gross_paise) &&
    p.gross_paise >= 120_000 &&
    p.gross_paise <= 780_000 &&
    typeof p.exp === 'number' &&
    Number.isSafeInteger(p.exp)
  );
}

/**
 * Executes Gates 1 through 6 of the v6.1 Offline Aegis Pass Verification pipeline in <20ms.
 * Gate 7 (SQLite INSERT OR IGNORE replay check) is executed by the Kiosk scanner after this returns valid: true.
 */
export function verifyAegisTokenCrypto(
  qrRawString: string,
  currentPropertyId: string,
  serverEd25519PublicKeyBase64: string,
  overrideNowEpochMs?: number
): AegisCryptoVerifyResult {
  try {
    // Gate 1: Token Split & Base64URL Normalization
    const parts = qrRawString.trim().split('.');
    if (parts.length !== 2) {
      return { valid: false, reason: 'MALFORMED_TOKEN' };
    }

    const [rawPayloadB64, rawSignatureB64] = parts;
    if (!rawPayloadB64 || !rawSignatureB64) {
      return { valid: false, reason: 'MALFORMED_TOKEN' };
    }

    const messageBytes = decodeUTF8(rawPayloadB64);
    const signatureBytes = decodeBase64(normalizeBase64(rawSignatureB64));
    const publicKeyBytes = decodeBase64(normalizeBase64(serverEd25519PublicKeyBase64));

    if (
      signatureBytes.length !== nacl.sign.signatureLength ||
      publicKeyBytes.length !== nacl.sign.publicKeyLength
    ) {
      return { valid: false, reason: 'INVALID_KEY_OR_SIG_LENGTH' };
    }

    // Gate 2: Ed25519 Detached Signature Verification
    const isSignatureValid = nacl.sign.detached.verify(
      messageBytes,
      signatureBytes,
      publicKeyBytes
    );
    if (!isSignatureValid) {
      return { valid: false, reason: 'INVALID_ED25519_SIGNATURE' };
    }

    // Gate 3: Hermes-safe UTF-8 Decode & Runtime Schema Guard
    const jsonString = encodeUTF8(decodeBase64(normalizeBase64(rawPayloadB64)));
    const parsed: unknown = JSON.parse(jsonString);
    if (!isValidPayloadShape(parsed)) {
      return { valid: false, reason: 'INVALID_PAYLOAD_SCHEMA' };
    }

    const currentServerEpochMs = overrideNowEpochMs ?? nowServerMs();
    const nowSec = Math.floor(currentServerEpochMs / 1000);

    // Gate 4: Property ID Scope Match
    if (parsed.pid !== currentPropertyId) {
      return { valid: false, reason: 'WRONG_PROPERTY_ID' };
    }

    // Gate 5: 06:00 AM IST Business Date Check
    const expectedBdate = getOperationalBusinessDate(currentServerEpochMs);
    if (parsed.bdate !== expectedBdate) {
      return { valid: false, reason: `WRONG_BUSINESS_DATE (${parsed.bdate})` };
    }

    // Gate 6: Server-Synced Expiry Check (11:00 AM IST Checkout)
    if (nowSec > parsed.exp) {
      return { valid: false, reason: 'PASS_EXPIRED' };
    }

    return { valid: true, payload: parsed, verifiedAtEpochMs: currentServerEpochMs };
  } catch {
    return { valid: false, reason: 'CORRUPTED_QR_PAYLOAD' };
  }
}
