// FinanceDashboard.test.tsx — Unit tests for finance format helpers (100 paise = ₹1)

import { describe, test, expect } from 'vitest';
import { formatPaise, formatPaiseCompact } from './FinanceDashboard';

describe('formatPaise', () => {
  test('converts zero paise to zero', () => {
    expect(formatPaise(0)).toBe('0');
  });

  test('converts 100,000 paise to ₹1,000', () => {
    expect(formatPaise(100_000)).toBe('1,000');
  });

  test('converts 10,000,000 paise to ₹1,00,000', () => {
    expect(formatPaise(10_000_000)).toBe('1,00,000');
  });

  test('handles large values with Indian lakh/crore grouping', () => {
    expect(formatPaise(100_000_000)).toBe('10,00,000');
  });

  test('handles fractional rupees by rounding', () => {
    expect(formatPaise(100_001)).toBe('1,000');
  });
});

describe('formatPaiseCompact', () => {
  test('shows rupees for sub-thousand values', () => {
    expect(formatPaiseCompact(50_000)).toBe('₹500');
    expect(formatPaiseCompact(0)).toBe('₹0');
  });

  test('shows thousands with K suffix', () => {
    // ₹10,000 = 1,000,000 paise → ₹10.0K
    expect(formatPaiseCompact(1_000_000)).toBe('₹10.0K');
  });

  test('shows lakhs with L suffix', () => {
    // ₹5,00,000 = 50,000,000 paise → ₹5.0L
    expect(formatPaiseCompact(50_000_000)).toBe('₹5.0L');
  });

  test('shows crores with Cr suffix', () => {
    // ₹2,50,00,000 = 2,500,000,000 paise → ₹2.5Cr
    expect(formatPaiseCompact(2_500_000_000)).toBe('₹2.5Cr');
  });

  test('handles exact boundaries correctly', () => {
    // ₹999 → ₹999
    expect(formatPaiseCompact(99_900)).toBe('₹999');
    // Exactly ₹1,000 → ₹1.0K
    expect(formatPaiseCompact(100_000)).toBe('₹1.0K');
    // Exactly ₹1,00,000 → ₹1.0L
    expect(formatPaiseCompact(10_000_000)).toBe('₹1.0L');
    // Exactly ₹1,00,00,000 → ₹1.0Cr
    expect(formatPaiseCompact(1_000_000_000)).toBe('₹1.0Cr');
  });

  test('safely formats undefined, null, or NaN as zero without ₹NaN', () => {
    expect(formatPaise(undefined)).toBe('0');
    expect(formatPaise(null)).toBe('0');
    expect(formatPaise(Number.NaN)).toBe('0');
    expect(formatPaiseCompact(undefined)).toBe('₹0');
    expect(formatPaiseCompact(null)).toBe('₹0');
    expect(formatPaiseCompact(Number.NaN)).toBe('₹0');
  });
});
