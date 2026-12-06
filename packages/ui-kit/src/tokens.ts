// packages/ui-kit/src/tokens.ts
export const INSTAY_WARM_HOSPITALITY_TOKENS = {
  colors: {
    canvasIvory: '#FAF7F2',
    surfacePaper: '#FFFFFF',
    surfaceLinen: '#F3EDE3',
    surfaceSand: '#EAE1D4',
    borderStone: '#E4D9C9',
    textPrimary: '#1C1917',
    textSecondary: '#57534E',
    textMuted: '#78716C',
    accentTerracotta: '#B85032',
    accentTerracottaHover: '#9A3F24',
    accentTerracottaSoft: '#F8EAE4',
    statusEmerald: '#15803D',
    statusAmber: '#B45309',
    statusCrimson: '#B91C1C',
  },
  urgency: {
    normalEmerald: '#15803D',
    warningAmber: '#B45309',
    criticalCrimson: '#B91C1C',
  },
} as const;

export const INSTAY_DARK_INDUSTRIAL_TOKENS = {
  colors: {
    canvasObsidian: '#090A0F',
    surfaceSlate: '#12151E',
    surfaceElevated: '#1A1E2B',
    borderSubtle: '#262B3D',
    textPrimary: '#F8FAFC',
    textSecondary: '#94A3B8',
    textMuted: '#64748B',
    accentTransitAmber: '#F59E0B',
    escrowEmerald: '#10B981',
    circuitCrimson: '#EF4444',
    infoCyan: '#06B6D4',
  },
  urgency: {
    normalEmerald: '#10B981',   // > 30s remaining
    warningAmber: '#F59E0B',    // 11s - 30s remaining
    criticalCrimson: '#EF4444', // <= 10s remaining
  },
} as const;

export type UrgencyTier = 'NORMAL' | 'WARNING' | 'CRITICAL' | 'EXPIRED';

export interface TtlVisualState {
  remainingSeconds: number;
  progressFraction: number; // Clamped 0.0 to 1.0
  urgencyTier: UrgencyTier;
  hexColor: string;
}

/**
 * Computes deterministic countdown bar state for both 60s auctions and 180s escrow holds.
 */
export function computeTtlVisualState(
  remainingMs: number,
  totalWindowMs: number
): TtlVisualState {
  if (remainingMs <= 0 || totalWindowMs <= 0) {
    return {
      remainingSeconds: 0,
      progressFraction: 0,
      urgencyTier: 'EXPIRED',
      hexColor: INSTAY_DARK_INDUSTRIAL_TOKENS.colors.textMuted,
    };
  }

  const remainingSeconds = Math.ceil(remainingMs / 1000);
  const rawFraction = remainingMs / totalWindowMs;
  const progressFraction = Math.min(1, Math.max(0, rawFraction));

  if (remainingSeconds <= 10) {
    return {
      remainingSeconds,
      progressFraction,
      urgencyTier: 'CRITICAL',
      hexColor: INSTAY_DARK_INDUSTRIAL_TOKENS.urgency.criticalCrimson,
    };
  }
  if (remainingSeconds <= 30) {
    return {
      remainingSeconds,
      progressFraction,
      urgencyTier: 'WARNING',
      hexColor: INSTAY_DARK_INDUSTRIAL_TOKENS.urgency.warningAmber,
    };
  }
  return {
    remainingSeconds,
    progressFraction,
    urgencyTier: 'NORMAL',
    hexColor: INSTAY_DARK_INDUSTRIAL_TOKENS.urgency.normalEmerald,
  };
}
