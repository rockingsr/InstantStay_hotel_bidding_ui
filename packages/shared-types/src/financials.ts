// packages/shared-types/src/financials.ts
export type Paise = number & { readonly __brand: unique symbol };

export const MIN_BID_PAISE = 120_000 as Paise; // ₹1,200.00
export const MAX_BID_PAISE = 780_000 as Paise; // ₹7,800.00 (Base <= ₹7,428.57 -> 5% GST)

export interface PayoutBreakdown {
  grossBidPaise: Paise;
  baseTariffPaise: Paise;
  roomGstPaise: Paise;          // 5% SAC 996311
  platformFeePaise: Paise;      // 10% of BaseTariff
  platformFeeGstPaise: Paise;   // 18% of PlatformFee
  tcsSec52Paise: Paise;         // 0.5% of BaseTariff (25 bps CGST + 25 bps SGST)
  tdsSec194OPaise: Paise;       // 0.1% of GrossBid (0 if INDIVIDUAL/HUF < ₹5L YTD)
  netHotelPayoutPaise: Paise;
}

/**
 * Pure integer division with half-to-even / half-up rounding: round(num / den)
 * Avoids any floating-point intermediate values.
 */
export function divRound(numerator: number, denominator: number): number {
  return Math.floor((numerator + Math.floor(denominator / 2)) / denominator);
}

export function calculateV61Breakdown(
  grossBidPaise: number,
  exemptSec194O = false
): PayoutBreakdown {
  if (
    !Number.isSafeInteger(grossBidPaise) ||
    grossBidPaise < MIN_BID_PAISE ||
    grossBidPaise > MAX_BID_PAISE
  ) {
    throw new RangeError(
      `Bid must be a safe integer between ${MIN_BID_PAISE} and ${MAX_BID_PAISE} paise.`
    );
  }

  // Pure integer basis-point arithmetic: zero floating-point literals
  const baseTariffPaise = divRound(grossBidPaise * 100, 105);
  const roomGstPaise = grossBidPaise - baseTariffPaise;
  const platformFeePaise = divRound(baseTariffPaise * 10, 100);
  const platformFeeGstPaise = divRound(platformFeePaise * 18, 100);
  const tcsSec52Paise = divRound(baseTariffPaise * 5, 1000);
  const tdsSec194OPaise = exemptSec194O ? 0 : divRound(grossBidPaise * 1, 1000);

  const netHotelPayoutPaise =
    grossBidPaise -
    platformFeePaise -
    platformFeeGstPaise -
    tcsSec52Paise -
    tdsSec194OPaise;

  return {
    grossBidPaise: grossBidPaise as Paise,
    baseTariffPaise: baseTariffPaise as Paise,
    roomGstPaise: roomGstPaise as Paise,
    platformFeePaise: platformFeePaise as Paise,
    platformFeeGstPaise: platformFeeGstPaise as Paise,
    tcsSec52Paise: tcsSec52Paise as Paise,
    tdsSec194OPaise: tdsSec194OPaise as Paise,
    netHotelPayoutPaise: netHotelPayoutPaise as Paise,
  };
}

/**
 * Indian currency formatter supporting both positive credits and negative debits/penalties.
 * Example: 220000 -> "₹2,200.00" | -100000 -> "-₹1,000.00"
 */
export function formatPaiseToINR(paise: number): string {
  const sign = paise < 0 ? '-' : '';
  const absPaise = Math.abs(paise);
  const rupees = (absPaise / 100).toFixed(2);
  const [intPart, decPart] = rupees.split('.');
  const safeIntPart = intPart ?? '0';
  const safeDecPart = decPart ?? '00';
  const lastThree = safeIntPart.slice(-3);
  const otherNumbers = safeIntPart.slice(0, -3);
  const formattedInt =
    otherNumbers !== ''
      ? otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + lastThree
      : lastThree;
  return `${sign}₹${formattedInt}.${safeDecPart}`;
}
