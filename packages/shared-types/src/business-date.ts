// packages/shared-types/src/business-date.ts
let serverOffsetMs = 0;

// Hoisted once at module load for <0.02ms execution on Android Kiosk Hermes runtime
const IST_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function syncServerClock(serverEpochMs: number): void {
  serverOffsetMs = serverEpochMs - Date.now();
}

export function nowServerMs(): number {
  return Date.now() + serverOffsetMs;
}

/**
 * Returns YYYY-MM-DD operational business_date for Asia/Kolkata.
 * Rollover occurs strictly at 06:00:00 AM IST.
 */
export function getOperationalBusinessDate(epochMs: number = nowServerMs()): string {
  const shiftedMs = epochMs - 6 * 60 * 60 * 1000;
  return IST_DATE_FORMATTER.format(new Date(shiftedMs));
}
