// packages/ui-kit/src/__tests__/tokens.test.ts
import { describe, it, expect } from 'vitest';
import {
  INSTAY_DARK_INDUSTRIAL_TOKENS,
  computeTtlVisualState,
} from '../tokens';

describe('computeTtlVisualState', () => {
  it('returns NORMAL tier and emerald color when remaining time is > 30s', () => {
    const totalMs = 60_000;
    const state = computeTtlVisualState(45_000, totalMs);
    expect(state.urgencyTier).toBe('NORMAL');
    expect(state.remainingSeconds).toBe(45);
    expect(state.progressFraction).toBe(0.75);
    expect(state.hexColor).toBe(INSTAY_DARK_INDUSTRIAL_TOKENS.urgency.normalEmerald);
  });

  it('returns WARNING tier and amber color when remaining time is between 11s and 30s', () => {
    const totalMs = 60_000;
    const state = computeTtlVisualState(25_000, totalMs);
    expect(state.urgencyTier).toBe('WARNING');
    expect(state.remainingSeconds).toBe(25);
    expect(state.progressFraction).toBeCloseTo(0.4166, 3);
    expect(state.hexColor).toBe(INSTAY_DARK_INDUSTRIAL_TOKENS.urgency.warningAmber);
  });

  it('returns CRITICAL tier and crimson color when remaining time is <= 10s', () => {
    const totalMs = 60_000;
    const state = computeTtlVisualState(8_500, totalMs);
    expect(state.urgencyTier).toBe('CRITICAL');
    expect(state.remainingSeconds).toBe(9);
    expect(state.hexColor).toBe(INSTAY_DARK_INDUSTRIAL_TOKENS.urgency.criticalCrimson);
  });

  it('handles expired state (0ms or negative) with EXPIRED tier and clamped fraction', () => {
    const stateZero = computeTtlVisualState(0, 60_000);
    expect(stateZero.urgencyTier).toBe('EXPIRED');
    expect(stateZero.remainingSeconds).toBe(0);
    expect(stateZero.progressFraction).toBe(0);
    expect(stateZero.hexColor).toBe(INSTAY_DARK_INDUSTRIAL_TOKENS.colors.textMuted);

    const stateNegative = computeTtlVisualState(-5000, 60_000);
    expect(stateNegative.urgencyTier).toBe('EXPIRED');
    expect(stateNegative.remainingSeconds).toBe(0);
    expect(stateNegative.progressFraction).toBe(0);
  });

  it('clamps progress fraction to 1.0 even if remainingMs exceeds totalWindowMs', () => {
    const state = computeTtlVisualState(70_000, 60_000);
    expect(state.progressFraction).toBe(1);
    expect(state.remainingSeconds).toBe(70);
  });

  it('computes 180s escrow hold states with expected thresholds', () => {
    const totalEscrowMs = 180_000;
    // 120s remaining in 180s window -> NORMAL
    const normalState = computeTtlVisualState(120_000, totalEscrowMs);
    expect(normalState.urgencyTier).toBe('NORMAL');
    expect(normalState.remainingSeconds).toBe(120);

    // 25s remaining in 180s window -> WARNING
    const warningState = computeTtlVisualState(25_000, totalEscrowMs);
    expect(warningState.urgencyTier).toBe('WARNING');

    // 5s remaining in 180s window -> CRITICAL
    const criticalState = computeTtlVisualState(5_000, totalEscrowMs);
    expect(criticalState.urgencyTier).toBe('CRITICAL');
  });
});
