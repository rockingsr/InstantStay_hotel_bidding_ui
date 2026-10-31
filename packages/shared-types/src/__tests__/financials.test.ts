import { describe, it, expect } from 'vitest';
import {
  calculateV61Breakdown,
  formatPaiseToINR,
  MIN_BID_PAISE,
  MAX_BID_PAISE,
} from '../financials';

describe('@instay/shared-types financials (v6.1 Pure Integer Paise)', () => {
  it('reconciles Test Vector 1 (₹2,200.00 / 220,000 paise) to the exact paise', () => {
    const res = calculateV61Breakdown(220_000);
    expect(res.grossBidPaise).toBe(220_000);
    expect(res.baseTariffPaise).toBe(209_524);
    expect(res.roomGstPaise).toBe(10_476);
    expect(res.platformFeePaise).toBe(20_952);
    expect(res.platformFeeGstPaise).toBe(3_771);
    expect(res.tcsSec52Paise).toBe(1_048);
    expect(res.tdsSec194OPaise).toBe(220);
    expect(res.netHotelPayoutPaise).toBe(194_009);

    // Accounting identity invariant
    expect(res.baseTariffPaise + res.roomGstPaise).toBe(res.grossBidPaise);
    expect(
      res.grossBidPaise -
        res.platformFeePaise -
        res.platformFeeGstPaise -
        res.tcsSec52Paise -
        res.tdsSec194OPaise
    ).toBe(res.netHotelPayoutPaise);
  });

  it('reconciles the ₹2,400.00 (240,000 paise) worked example from Master Plan Section 3.1', () => {
    const res = calculateV61Breakdown(240_000);
    expect(res.baseTariffPaise).toBe(228_571);
    expect(res.roomGstPaise).toBe(11_429);
    expect(res.platformFeePaise).toBe(22_857);
    expect(res.platformFeeGstPaise).toBe(4_114);
    expect(res.tcsSec52Paise).toBe(1_143);
    expect(res.tdsSec194OPaise).toBe(240);
    expect(res.netHotelPayoutPaise).toBe(211_646);
  });

  it('locks Test Vector 2 (Max Bid ₹7,800.00 / 780,000 paise) below the ₹7,500 statutory 5% GST threshold', () => {
    const res = calculateV61Breakdown(MAX_BID_PAISE);
    expect(res.baseTariffPaise).toBe(742_857); // ₹7,428.57 <= ₹7,500.00
    expect(res.baseTariffPaise).toBeLessThanOrEqual(750_000);
  });

  it('applies Section 194-O TDS exemption when hotel is an exempt INDIVIDUAL/HUF (< ₹5L YTD)', () => {
    const standard = calculateV61Breakdown(240_000, false);
    const exempt = calculateV61Breakdown(240_000, true);
    expect(exempt.tdsSec194OPaise).toBe(0);
    expect(exempt.netHotelPayoutPaise).toBe(standard.netHotelPayoutPaise + 240);
  });

  it('rejects out-of-range bids and non-integer values with RangeError', () => {
    expect(() => calculateV61Breakdown(MIN_BID_PAISE - 1)).toThrow(RangeError);
    expect(() => calculateV61Breakdown(MAX_BID_PAISE + 1)).toThrow(RangeError);
    expect(() => calculateV61Breakdown(240000.5)).toThrow(RangeError);
  });

  it('formats positive credits, negative Night Ops penalties, and sub-rupee paise accurately', () => {
    expect(formatPaiseToINR(220_000)).toBe('₹2,200.00');
    expect(formatPaiseToINR(2_500_000)).toBe('₹25,000.00');
    expect(formatPaiseToINR(-100_000)).toBe('-₹1,000.00');
    expect(formatPaiseToINR(-40_000)).toBe('-₹400.00');
    expect(formatPaiseToINR(75)).toBe('₹0.75');
    expect(formatPaiseToINR(0)).toBe('₹0.00');
  });
});
