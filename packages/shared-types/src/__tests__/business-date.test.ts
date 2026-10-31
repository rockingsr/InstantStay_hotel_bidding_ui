import { describe, it, expect } from 'vitest';
import {
  getOperationalBusinessDate,
  syncServerClock,
  nowServerMs,
} from '../business-date';

describe('@instay/shared-types business-date (06:00 AM IST Rollover)', () => {
  it('binds 02:30 AM IST and 05:59:59 AM IST to the previous calendar date', () => {
    const twoThirtyAmIst = Date.parse('2026-11-02T02:30:00+05:30');
    const fiveFiftyNineAmIst = Date.parse('2026-11-02T05:59:59+05:30');
    expect(getOperationalBusinessDate(twoThirtyAmIst)).toBe('2026-11-01');
    expect(getOperationalBusinessDate(fiveFiftyNineAmIst)).toBe('2026-11-01');
  });

  it('rolls over strictly at 06:00:00 AM IST to the current calendar date', () => {
    const sixAmExactIst = Date.parse('2026-11-02T06:00:00+05:30');
    const elevenPmIst = Date.parse('2026-11-02T23:45:00+05:30');
    expect(getOperationalBusinessDate(sixAmExactIst)).toBe('2026-11-02');
    expect(getOperationalBusinessDate(elevenPmIst)).toBe('2026-11-02');
  });

  it('neutralizes client device clock skew via syncServerClock()', () => {
    const fakeServerEpoch = Date.now() + 120_000; // Server is +2 minutes ahead
    syncServerClock(fakeServerEpoch);
    const delta = Math.abs(nowServerMs() - fakeServerEpoch);
    expect(delta).toBeLessThan(50);
  });
});
