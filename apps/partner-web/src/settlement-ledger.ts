// apps/partner-web/src/settlement-ledger.ts
import {
  calculateV61Breakdown,
  formatPaiseToINR,
} from '@instay/shared-types/financials';

export interface SettledBookingInput {
  bookingId: string;
  businessDate: string;
  grossBidPaise: number;
  exemptSec194O?: boolean;
}

export interface SettlementLedgerRow {
  bookingId: string;
  businessDate: string;
  grossBidPaise: number;
  baseTariffPaise: number;
  roomGst5PercentPaise: number;
  platformFee10PercentPaise: number;
  platformFeeGst18PercentPaise: number;
  tcsSec52HalfPercentPaise: number; // 0.5% Section 52 TCS (0.25% CGST + 0.25% SGST)
  tdsSec194OPointOnePercentPaise: number; // 0.1% Section 194-O TDS
  netHotelPayoutPaise: number;
}

export interface MonthlySettlementSummary {
  rows: SettlementLedgerRow[];
  totals: {
    grossBidPaise: number;
    baseTariffPaise: number;
    roomGst5PercentPaise: number;
    platformFee10PercentPaise: number;
    platformFeeGst18PercentPaise: number;
    tcsSec52HalfPercentPaise: number;
    tdsSec194OPointOnePercentPaise: number;
    netHotelPayoutPaise: number;
    formattedNetPayoutINR: string;
  };
  csvContent: string;
}

export function generateMonthlySettlementLedger(
  bookings: readonly SettledBookingInput[]
): MonthlySettlementSummary {
  let totalGross = 0;
  let totalBase = 0;
  let totalRoomGst = 0;
  let totalPlatformFee = 0;
  let totalPlatformFeeGst = 0;
  let totalTcs = 0;
  let totalTds = 0;
  let totalNet = 0;

  const rows: SettlementLedgerRow[] = bookings.map((b) => {
    const calc = calculateV61Breakdown(b.grossBidPaise, Boolean(b.exemptSec194O));
    totalGross += calc.grossBidPaise;
    totalBase += calc.baseTariffPaise;
    totalRoomGst += calc.roomGstPaise;
    totalPlatformFee += calc.platformFeePaise;
    totalPlatformFeeGst += calc.platformFeeGstPaise;
    totalTcs += calc.tcsSec52Paise;
    totalTds += calc.tdsSec194OPaise;
    totalNet += calc.netHotelPayoutPaise;

    return {
      bookingId: b.bookingId,
      businessDate: b.businessDate,
      grossBidPaise: calc.grossBidPaise,
      baseTariffPaise: calc.baseTariffPaise,
      roomGst5PercentPaise: calc.roomGstPaise,
      platformFee10PercentPaise: calc.platformFeePaise,
      platformFeeGst18PercentPaise: calc.platformFeeGstPaise,
      tcsSec52HalfPercentPaise: calc.tcsSec52Paise,
      tdsSec194OPointOnePercentPaise: calc.tdsSec194OPaise,
      netHotelPayoutPaise: calc.netHotelPayoutPaise,
    };
  });

  const header =
    'booking_id,business_date,gross_paise,base_tariff_paise,room_gst_5pct_paise,platform_fee_10pct_paise,fee_gst_18pct_paise,tcs_sec52_0_5pct_paise,tds_sec194o_0_1pct_paise,net_payout_paise';

  const csvLines = rows.map(
    (r) =>
      `${r.bookingId},${r.businessDate},${r.grossBidPaise},${r.baseTariffPaise},${r.roomGst5PercentPaise},${r.platformFee10PercentPaise},${r.platformFeeGst18PercentPaise},${r.tcsSec52HalfPercentPaise},${r.tdsSec194OPointOnePercentPaise},${r.netHotelPayoutPaise}`
  );

  return {
    rows,
    totals: {
      grossBidPaise: totalGross,
      baseTariffPaise: totalBase,
      roomGst5PercentPaise: totalRoomGst,
      platformFee10PercentPaise: totalPlatformFee,
      platformFeeGst18PercentPaise: totalPlatformFeeGst,
      tcsSec52HalfPercentPaise: totalTcs,
      tdsSec194OPointOnePercentPaise: totalTds,
      netHotelPayoutPaise: totalNet,
      formattedNetPayoutINR: formatPaiseToINR(totalNet),
    },
    csvContent: [header, ...csvLines].join('\n'),
  };
}
