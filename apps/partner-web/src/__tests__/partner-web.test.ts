// apps/partner-web/src/__tests__/partner-web.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { InStayHttpClient } from '@instay/auction-client';
import { AllotmentCutoffController } from '../allotment-cutoff-controller';
import { InventoryYieldController } from '../inventory-yield-controller';
import { generateMonthlySettlementLedger } from '../settlement-ledger';

describe('apps/partner-web Unit Test Suite', () => {
  let mockHttpClient: InStayHttpClient;

  beforeEach(() => {
    mockHttpClient = new InStayHttpClient({
      baseUrl: 'https://api.instay.in',
      getAccessToken: vi.fn(async () => 'mock_token'),
    });
  });

  describe('AllotmentCutoffController (fe-9)', () => {
    const configuredRooms = {
      STANDARD: 4,
      DELUXE: 6,
      EXECUTIVE: 2,
      SUITE: 1,
    };

    it('reports full configured inventory before 8:00 PM IST cutoff', () => {
      const controller = new AllotmentCutoffController('prop_bareilly_01', mockHttpClient);
      // 6:00 PM IST on 2026-11-01 (2 hours / 7200s before cutoff)
      const simulatedNow = Date.parse('2026-11-01T18:00:00+05:30');

      const state = controller.evaluateCutoffState(configuredRooms, false, simulatedNow);

      expect(state.businessDate).toBe('2026-11-01');
      expect(state.isPastCutoff).toBe(false);
      expect(state.remainingSecondsToCutoff).toBe(7200);
      expect(state.effectiveAvailableRooms).toEqual(configuredRooms);
    });

    it('zeroes out unconfirmed inventory after 8:00 PM IST cutoff', () => {
      const controller = new AllotmentCutoffController('prop_bareilly_01', mockHttpClient);
      // 8:30 PM IST on 2026-11-01 (past 20:00 IST cutoff)
      const simulatedNow = Date.parse('2026-11-01T20:30:00+05:30');

      const state = controller.evaluateCutoffState(configuredRooms, false, simulatedNow);

      expect(state.businessDate).toBe('2026-11-01');
      expect(state.isPastCutoff).toBe(true);
      expect(state.remainingSecondsToCutoff).toBe(0);
      expect(state.effectiveAvailableRooms).toEqual({
        STANDARD: 0,
        DELUXE: 0,
        EXECUTIVE: 0,
        SUITE: 0,
      });
    });

    it('handles late-night 01:30 AM IST operations correctly: operational business date is previous day and cutoff has elapsed', () => {
      const controller = new AllotmentCutoffController('prop_bareilly_01', mockHttpClient);
      // 01:30 AM IST on 2026-11-02 (before 06:00 AM rollover, operational date: 2026-11-01)
      const simulatedNow = Date.parse('2026-11-02T01:30:00+05:30');

      const state = controller.evaluateCutoffState(configuredRooms, false, simulatedNow);

      expect(state.businessDate).toBe('2026-11-01');
      expect(state.isPastCutoff).toBe(true);
      expect(state.remainingSecondsToCutoff).toBe(0);
      expect(state.effectiveAvailableRooms).toEqual({
        STANDARD: 0,
        DELUXE: 0,
        EXECUTIVE: 0,
        SUITE: 0,
      });
    });

    it('preserves full inventory when confirmed by hotelier even after cutoff', () => {
      const controller = new AllotmentCutoffController('prop_bareilly_01', mockHttpClient);
      const simulatedNow = Date.parse('2026-11-01T21:00:00+05:30');

      const state = controller.evaluateCutoffState(configuredRooms, true, simulatedNow);

      expect(state.isPastCutoff).toBe(true);
      expect(state.isConfirmedByHotelier).toBe(true);
      expect(state.effectiveAvailableRooms).toEqual(configuredRooms);
    });

    it('dispatches allotment confirmation to REST backend with valid PIN', async () => {
      const controller = new AllotmentCutoffController('prop_bareilly_01', mockHttpClient);
      vi.spyOn(mockHttpClient, 'request').mockResolvedValueOnce({ confirmed: true });

      await expect(
        controller.confirmTonightAllotment({
          allotments: configuredRooms,
          gmOrClerkPin: '12', // Too short
        })
      ).rejects.toThrow('INVALID_PIN_FORMAT');

      const res = await controller.confirmTonightAllotment({
        allotments: configuredRooms,
        gmOrClerkPin: '4829',
        overrideNowEpochMs: Date.parse('2026-11-01T20:30:00+05:30'),
      });

      expect(res.confirmed).toBe(true);
      expect(res.business_date).toBe('2026-11-01');
      expect(res.effectiveAvailableRooms).toEqual(configuredRooms);
    });
  });

  describe('InventoryYieldController', () => {
    it('dispatches walk-in room inventory increment and decrement via WalkInAdjustmentRequestSchema', async () => {
      const yieldCtrl = new InventoryYieldController('prop_bareilly_01', mockHttpClient);
      vi.spyOn(mockHttpClient, 'request')
        .mockResolvedValueOnce({ room_tier: 'DELUXE', available_rooms: 5 })
        .mockResolvedValueOnce({ room_tier: 'DELUXE', available_rooms: 6 });

      const decRes = await yieldCtrl.adjustWalkInRoomInventory({
        roomTier: 'DELUXE',
        delta: -1,
        shiftClerkPin: '4829',
      });
      expect(decRes.available_rooms).toBe(5);

      const incRes = await yieldCtrl.adjustWalkInRoomInventory({
        roomTier: 'DELUXE',
        delta: 1,
        shiftClerkPin: '4829',
      });
      expect(incRes.available_rooms).toBe(6);
    });

    it('steps counter tariff in integer paise and clamps to [MIN_BID_PAISE, MAX_BID_PAISE]', () => {
      const yieldCtrl = new InventoryYieldController('prop_bareilly_01', mockHttpClient);

      // Step up by ₹100 (+10,000 paise)
      expect(yieldCtrl.stepCounterTariffPaise(180_000, 10_000)).toBe(190_000);

      // Step down by ₹200 (-20,000 paise)
      expect(yieldCtrl.stepCounterTariffPaise(180_000, -20_000)).toBe(160_000);

      // Clamps at ceiling (MAX_BID_PAISE = 780_000)
      expect(yieldCtrl.stepCounterTariffPaise(770_000, 50_000)).toBe(780_000);

      // Clamps at floor (MIN_BID_PAISE = 120_000)
      expect(yieldCtrl.stepCounterTariffPaise(130_000, -50_000)).toBe(120_000);
    });

    it('calculates linear Auto-Pilot RevPAR decay floor curve over 360-minute night window', () => {
      const yieldCtrl = new InventoryYieldController('prop_bareilly_01', mockHttpClient);

      // Start: 250_000 paise (₹2,500), Absolute Floor: 150_000 paise (₹1,500)
      // Drop: 100_000 paise over 360 minutes
      // At 0 mins (20:00 IST): 250_000
      const t0 = yieldCtrl.computeAutoPilotDecayFloorPaise({
        eveningStartFloorPaise: 250_000,
        nightAbsoluteFloorPaise: 150_000,
        minutesSince2000Ist: 0,
      });
      expect(t0.activeFloorPaise).toBe(250_000);

      // At 180 mins (23:00 IST, halfway): 250_000 - 50_000 = 200_000
      const t180 = yieldCtrl.computeAutoPilotDecayFloorPaise({
        eveningStartFloorPaise: 250_000,
        nightAbsoluteFloorPaise: 150_000,
        minutesSince2000Ist: 180,
      });
      expect(t180.activeFloorPaise).toBe(200_000);

      // At 360 mins (02:00 AM IST): hits absolute floor 150_000
      const t360 = yieldCtrl.computeAutoPilotDecayFloorPaise({
        eveningStartFloorPaise: 250_000,
        nightAbsoluteFloorPaise: 150_000,
        minutesSince2000Ist: 360,
      });
      expect(t360.activeFloorPaise).toBe(150_000);

      // Beyond 360 mins (e.g. 400 mins): remains clamped at absolute floor 150_000
      const t400 = yieldCtrl.computeAutoPilotDecayFloorPaise({
        eveningStartFloorPaise: 250_000,
        nightAbsoluteFloorPaise: 150_000,
        minutesSince2000Ist: 400,
      });
      expect(t400.activeFloorPaise).toBe(150_000);

      // Rejects if absolute floor exceeds start floor
      expect(() =>
        yieldCtrl.computeAutoPilotDecayFloorPaise({
          eveningStartFloorPaise: 150_000,
          nightAbsoluteFloorPaise: 200_000,
          minutesSince2000Ist: 60,
        })
      ).toThrow(RangeError);
    });
  });

  describe('MonthlySettlementLedger', () => {
    it('generates statutory monthly settlement ledger with exact 0.5% Section 52 TCS and 0.1% TDS', () => {
      const summary = generateMonthlySettlementLedger([
        {
          bookingId: 'bk_001',
          businessDate: '2026-11-01',
          grossBidPaise: 200_000, // ₹2,000
        },
        {
          bookingId: 'bk_002',
          businessDate: '2026-11-01',
          grossBidPaise: 350_000, // ₹3,500
          exemptSec194O: true,    // TDS exempt
        },
      ]);

      expect(summary.rows).toHaveLength(2);
      expect(summary.totals.grossBidPaise).toBe(550_000); // ₹5,500.00
      expect(summary.totals.netHotelPayoutPaise).toBe(485_371);
      expect(summary.totals.formattedNetPayoutINR).toBe('₹4,853.71');

      // Row 1: ₹2,000 -> 0.5% TCS = 952 paise, 0.1% TDS = 200 paise
      const r1 = summary.rows[0]!;
      expect(r1.tcsSec52HalfPercentPaise).toBe(952);
      expect(r1.tdsSec194OPointOnePercentPaise).toBe(200);

      // Row 2: ₹3,500 with Sec 194-O exemption -> TDS = 0
      const r2 = summary.rows[1]!;
      expect(r2.tdsSec194OPointOnePercentPaise).toBe(0);

      // Verify CSV export string contains header and data rows
      expect(summary.csvContent).toContain(
        'booking_id,business_date,gross_paise,base_tariff_paise,room_gst_5pct_paise,platform_fee_10pct_paise,fee_gst_18pct_paise,tcs_sec52_0_5pct_paise,tds_sec194o_0_1pct_paise,net_payout_paise'
      );
      expect(summary.csvContent).toContain('bk_001,2026-11-01,200000');
      expect(summary.csvContent).toContain('bk_002,2026-11-01,350000');
    });
  });
});
