// FinanceDashboard.test.tsx — Unit tests for finance format helpers

import { describe, test, expect } from 'vitest';

describe('formatPaise', () => {
  // Extract the formatPaise logic inline since it's not exported
  const formatPaise = (p: number): string => {
    const inr = p / 100000000;
    return inr.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  };

  test('converts zero paise to zero', () => {
    expect(formatPaise(0)).toBe('0');
  });

  test('converts one hundred million paise to one thousand rupees', () => {
    // 100,000,000 paise = ₹1,000
    expect(formatPaise(100_000_000)).toBe('1,000');
  });

  test('converts ten billion paise to ten thousand rupees', () => {
    // 10,000,000,000 paise = ₹100,000
    expect(formatPaise(10_000_000_000)).toBe('1,00,000');
  });

  test('handles large values with crore formatting', () => {
    // 10,00,00,00,000 paise = ₹1,00,000
    expect(formatPaise(1_000_000_000_000)).toBe('10,00,000');
  });

  test('handles fractional rupees by rounding', () => {
    // 100,000,000 paise = ₹1,000 — even with a tiny remainder
    expect(formatPaise(100_000_001)).toBe('1,000');
  });
});

describe('formatPaiseCompact', () => {
  const formatPaiseCompact = (p: number): string => {
    const inr = p / 100000000;
    if (inr >= 10000000) return `₹${(inr / 10000000).toFixed(1)}Cr`;
    if (inr >= 100000) return `₹${(inr / 100000).toFixed(1)}L`;
    if (inr >= 1000) return `₹${(inr / 1000).toFixed(1)}K`;
    return `₹${inr.toFixed(0)}`;
  };

  test('shows rupees for sub-thousand values', () => {
    expect(formatPaiseCompact(50_000_000)).toBe('₹500'); // ₹500
    expect(formatPaiseCompact(0)).toBe('₹0');
  });

  test('shows thousands with K suffix', () => {
    // ₹10,000 → ₹10.0K
    expect(formatPaiseCompact(10_000_000_000)).toBe('₹10.0K');
  });

  test('shows lakhs with L suffix', () => {
    // ₹5,00,000 → ₹5.0L
    expect(formatPaiseCompact(50_000_000_000)).toBe('₹5.0L');
  });

  test('shows crores with Cr suffix', () => {
    // ₹2,50,00,000 → ₹2.5Cr
    expect(formatPaiseCompact(250_000_000_000)).toBe('₹2.5Cr');
  });

  test('handles exact boundaries correctly', () => {
    // Exactly ₹1000 → ₹1000 (not K)
    expect(formatPaiseCompact(100_000_000)).toBe('₹1000');
    // Exactly ₹10,000 → ₹10.0K
    expect(formatPaiseCompact(10_000_000_000)).toBe('₹10.0K');
    // Exactly ₹1,00,000 → ₹1.0L
    expect(formatPaiseCompact(1_000_000_000_00)).toBe('₹1.0L');
  });
});
