// packages/shared-types/src/__tests__/gstin.test.ts
import { describe, it, expect } from 'vitest';
import { validateIndianGstin } from '../gstin';

describe('validateIndianGstin', () => {
  it('validates authentic Uttar Pradesh (09) GSTIN with valid Modulo-36 checksum', () => {
    // 09AABCU9603R1ZL has valid Modulo-36 check character 'L'
    const result = validateIndianGstin('09AABCU9603R1ZL');
    expect(result.valid).toBe(true);
    expect(result.normalized).toBe('09AABCU9603R1ZL');
    expect(result.stateCode).toBe('09');
    expect(result.pan).toBe('AABCU9603R');
    expect(result.reason).toBeUndefined();
  });

  it('normalizes lowercase input and whitespace', () => {
    const result = validateIndianGstin('  09aabcu9603r1zl  ');
    expect(result.valid).toBe(true);
    expect(result.normalized).toBe('09AABCU9603R1ZL');
  });

  it('rejects invalid state code (00 or >38) as INVALID_FORMAT', () => {
    const resultZero = validateIndianGstin('00AABCU9603R1ZL');
    expect(resultZero.valid).toBe(false);
    expect(resultZero.reason).toBe('INVALID_FORMAT');

    const resultHigh = validateIndianGstin('99AABCU9603R1ZL');
    expect(resultHigh.valid).toBe(false);
    expect(resultHigh.reason).toBe('INVALID_FORMAT');
  });

  it('rejects malformed length or special characters as INVALID_FORMAT', () => {
    expect(validateIndianGstin('09AABCU9603R1').valid).toBe(false);
    expect(validateIndianGstin('09AABCU9603R1Z!').valid).toBe(false);
    expect(validateIndianGstin('').valid).toBe(false);
  });

  it('rejects checksum mismatch as INVALID_CHECKSUM when 15th character is altered', () => {
    // Correct check character is 'L', 'M' is invalid
    const result = validateIndianGstin('09AABCU9603R1ZM');
    expect(result.valid).toBe(false);
    expect(result.reason).toBe('INVALID_CHECKSUM');
  });

  it('detects single-character transposition / typo in body as INVALID_CHECKSUM', () => {
    // 'S' instead of 'R' in PAN
    const result = validateIndianGstin('09AABCU9603S1ZL');
    expect(result.valid).toBe(false);
    expect(result.reason).toBe('INVALID_CHECKSUM');
  });
});
