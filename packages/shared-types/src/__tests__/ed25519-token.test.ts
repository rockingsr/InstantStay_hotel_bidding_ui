import { describe, it, expect } from 'vitest';
import nacl from 'tweetnacl';
import { decodeUTF8, encodeBase64 } from 'tweetnacl-util';
import {
  verifyAegisTokenCrypto,
  isValidPayloadShape,
  type AegisPassPayload,
} from '../ed25519-token';

describe('@instay/shared-types ed25519-token (Gates 1-6 Offline Verifier)', () => {
  const keyPair = nacl.sign.keyPair();
  const publicKeyB64 = encodeBase64(keyPair.publicKey);
  const simulatedNowMs = Date.parse('2026-11-02T01:30:00+05:30'); // Operational date: 2026-11-01

  const validPayload: AegisPassPayload = {
    v: 1,
    bid: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
    pid: 'prop_bareilly_civil_lines_01',
    tier: 'DELUXE',
    bdate: '2026-11-01',
    gross_paise: 240_000,
    exp: Math.floor(Date.parse('2026-11-02T11:00:00+05:30') / 1000),
  };

  function signPayload(payload: unknown, secretKey = keyPair.secretKey): string {
    const jsonBytes = decodeUTF8(JSON.stringify(payload));
    const payloadB64 = encodeBase64(jsonBytes);
    const sigBytes = nacl.sign.detached(decodeUTF8(payloadB64), secretKey);
    return `${payloadB64}.${encodeBase64(sigBytes)}`;
  }

  it('accepts an authentic Ed25519-signed Aegis Pass across Gates 1-6', () => {
    const token = signPayload(validPayload);
    const res = verifyAegisTokenCrypto(
      token,
      'prop_bareilly_civil_lines_01',
      publicKeyB64,
      simulatedNowMs
    );
    expect(res.valid).toBe(true);
    if (res.valid) {
      expect(res.payload.bid).toBe(validPayload.bid);
      expect(res.payload.tier).toBe('DELUXE');
    }
  });

  it('rejects a pass signed by an attacker keypair (Gate 2: INVALID_ED25519_SIGNATURE)', () => {
    const attackerKeyPair = nacl.sign.keyPair();
    const forgedToken = signPayload(validPayload, attackerKeyPair.secretKey);
    const res = verifyAegisTokenCrypto(
      forgedToken,
      'prop_bareilly_civil_lines_01',
      publicKeyB64,
      simulatedNowMs
    );
    expect(res).toEqual({ valid: false, reason: 'INVALID_ED25519_SIGNATURE' });
  });

  it('rejects a valid pass scanned at the wrong hotel (Gate 4: WRONG_PROPERTY_ID)', () => {
    const token = signPayload(validPayload);
    const res = verifyAegisTokenCrypto(
      token,
      'prop_bareilly_junction_02',
      publicKeyB64,
      simulatedNowMs
    );
    expect(res).toEqual({ valid: false, reason: 'WRONG_PROPERTY_ID' });
  });

  it('rejects a pass from a prior business date (Gate 5: WRONG_BUSINESS_DATE)', () => {
    const token = signPayload({ ...validPayload, bdate: '2026-10-31' });
    const res = verifyAegisTokenCrypto(
      token,
      'prop_bareilly_civil_lines_01',
      publicKeyB64,
      simulatedNowMs
    );
    expect(res).toEqual({ valid: false, reason: 'WRONG_BUSINESS_DATE (2026-10-31)' });
  });

  it('rejects a pass scanned after 11:00 AM IST checkout (Gate 6: PASS_EXPIRED)', () => {
    const token = signPayload(validPayload);
    const afterElevenAmMs = Date.parse('2026-11-02T11:05:00+05:30');
    const res = verifyAegisTokenCrypto(
      token,
      'prop_bareilly_civil_lines_01',
      publicKeyB64,
      afterElevenAmMs
    );
    // Note: At 11:05 AM on Nov 2, operational business date has also rolled over to 2026-11-02.
    // Test expiry specifically within the same business date window:
    const expiredSameDayToken = signPayload({
      ...validPayload,
      exp: Math.floor(simulatedNowMs / 1000) - 60,
    });
    const resSameDay = verifyAegisTokenCrypto(
      expiredSameDayToken,
      'prop_bareilly_civil_lines_01',
      publicKeyB64,
      simulatedNowMs
    );
    expect(resSameDay).toEqual({ valid: false, reason: 'PASS_EXPIRED' });
    expect(res.valid).toBe(false);
  });

  it('validates runtime schema shapes via isValidPayloadShape()', () => {
    expect(isValidPayloadShape(validPayload)).toBe(true);
    expect(isValidPayloadShape({ ...validPayload, v: 2 })).toBe(false);
    expect(isValidPayloadShape({ ...validPayload, gross_paise: 999_999 })).toBe(false);
  });
});
