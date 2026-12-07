// CounterOfferModal.jsx — Custom Front-Desk Counter Offer Modal (Warm Luxury Light Theme)
import React, { useState } from 'react';
import {
  TrendingUp,
  X,
  Plus,
  Minus,
  CheckSquare,
  Square,
  ShieldAlert,
  Sparkles,
  Send,
  Lock,
  Key,
} from 'lucide-react';

const COMMON_PERKS = [
  'Complimentary Buffet Breakfast',
  'Early Check-in at 10 AM',
  'Late Checkout (2 PM)',
  'High-Speed WiFi & Work Desk',
  'Complimentary Station / Airport Pickup',
];

export default function CounterOfferModal({
  isOpen,
  onClose,
  bid,
  autopilotRules,
  onSubmitCounter,
}) {
  const minFloor =
    autopilotRules?.absoluteMinFloor ||
    Math.round((autopilotRules?.baseCounterFloor || 2000) * 0.85);

  const [counterPrice, setCounterPrice] = useState(
    bid ? Math.max(minFloor, (bid.bid_amount || 2000) + 200) : minFloor
  );
  const [selectedPerks, setSelectedPerks] = useState(['Complimentary Buffet Breakfast']);
  const [deskNote, setDeskNote] = useState('');
  const [clerkPin, setClerkPin] = useState('');
  const [gmOverridePin, setGmOverridePin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen || !bid) return null;

  const isBelowFloor = counterPrice < minFloor;

  const togglePerk = (perk) => {
    setSelectedPerks((prev) =>
      prev.includes(perk) ? prev.filter((p) => p !== perk) : [...prev, perk]
    );
  };

  const handlePriceChange = (e) => {
    const val = parseInt(e.target.value, 10);
    setCounterPrice(Number.isNaN(val) ? 0 : val);
  };

  const handleStep = (delta) => {
    setCounterPrice((prev) => Math.max(500, prev + delta));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (counterPrice <= 0) {
      setErrorMsg('Please enter a valid counter tariff.');
      return;
    }

    if (isBelowFloor && !gmOverridePin.trim()) {
      setErrorMsg(
        `Tariff ₹${counterPrice.toLocaleString('en-IN')} is below floor (₹${minFloor.toLocaleString('en-IN')}). GM Override PIN is required.`
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitCounter({
        auction_id: bid.auction_id,
        room_tier_id: bid.room_tier_id,
        guest_id: bid.guest_id,
        offered_price: counterPrice,
        perks: selectedPerks,
        desk_note: deskNote.trim() || undefined,
        staff_pin: clerkPin.trim() || undefined,
        gm_override_pin: isBelowFloor ? gmOverridePin.trim() : undefined,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to dispatch counter offer');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/45 backdrop-blur-xs">
      <div className="bg-white border border-[#E7E0D5] rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl text-[#1C1917] flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E7E0D5] flex justify-between items-center bg-[#FAF7F2]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#C25E3A]/10 border border-[#C25E3A]/25 flex items-center justify-center text-[#C25E3A]">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
                Custom Front-Desk Counter Offer
              </h3>
              <p className="text-xs text-[#57534E]">
                {bid.guest_name} • Requested {bid.requested_room}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#57534E] hover:text-[#1C1917] p-1 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          {/* Guest Bid Summary */}
          <div className="bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-3 flex justify-between items-center text-xs tabular-nums">
            <div>
              <span className="text-[#57534E]">Guest Offered: </span>
              <strong className="text-[#1C1917] font-mono text-sm">
                ₹{Number(bid.bid_amount || 0).toLocaleString('en-IN')}
              </strong>
              <span className="text-[#78716C] text-[11px] ml-2">(ETA ~{bid.eta_mins}m)</span>
            </div>
            <div className="text-right">
              <span className="text-[#57534E]">Floor: </span>
              <strong className="text-[#1F6F54] font-mono">
                ₹{minFloor.toLocaleString('en-IN')}
              </strong>
            </div>
          </div>

          {/* Numeric Tariff Stepper */}
          <div>
            <label className="block text-xs text-[#1C1917] mb-1.5 font-semibold">
              1. Hotel Counter Tariff (₹/night)
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleStep(-50)}
                className="w-11 h-11 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] hover:border-[#C25E3A] text-[#1C1917] flex items-center justify-center"
              >
                <Minus className="w-4 h-4" />
              </button>

              <div className="relative flex-1">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#57534E] font-mono font-bold text-lg">
                  ₹
                </span>
                <input
                  type="number"
                  value={counterPrice || ''}
                  onChange={handlePriceChange}
                  className="w-full bg-[#FAF7F2] border border-[#E7E0D5] focus:border-[#C25E3A] rounded-xl py-2 pl-9 pr-3 text-xl font-mono font-bold text-[#1C1917] text-center tabular-nums outline-none"
                  placeholder="2200"
                  required
                />
              </div>

              <button
                type="button"
                onClick={() => handleStep(50)}
                className="w-11 h-11 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] hover:border-[#C25E3A] text-[#1C1917] flex items-center justify-center"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 mt-2 tabular-nums">
              {[100, 250, 500].map((inc) => (
                <button
                  key={inc}
                  type="button"
                  onClick={() => setCounterPrice((bid.bid_amount || 0) + inc)}
                  className="text-[11px] font-mono bg-[#FAF7F2] hover:border-[#C25E3A] border border-[#E7E0D5] text-[#1C1917] px-2.5 py-1 rounded-lg transition"
                >
                  +₹{inc} (₹{((bid.bid_amount || 0) + inc).toLocaleString('en-IN')})
                </button>
              ))}
              <button
                type="button"
                onClick={() => setCounterPrice(minFloor)}
                className="text-[11px] font-mono bg-[#1F6F54]/10 text-[#1F6F54] border border-[#1F6F54]/25 px-2.5 py-1 rounded-lg font-semibold"
              >
                Match Floor (₹{minFloor.toLocaleString('en-IN')})
              </button>
            </div>
          </div>

          {isBelowFloor && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-2">
              <div className="flex items-center gap-1.5 text-[#B45309] text-xs font-semibold">
                <ShieldAlert className="w-4 h-4" />
                <span>Tariff is below yield floor (₹{minFloor.toLocaleString('en-IN')})</span>
              </div>
              <p className="text-[11px] text-[#57534E]">
                Discounts below floor require General Manager authorization.
              </p>
              <div className="flex items-center gap-2 pt-1">
                <Key className="w-3.5 h-3.5 text-[#B45309]" />
                <input
                  type="password"
                  value={gmOverridePin}
                  onChange={(e) => setGmOverridePin(e.target.value)}
                  placeholder="Enter 6-Digit GM Master PIN"
                  className="bg-white border border-amber-300 rounded-lg px-2.5 py-1.5 text-xs font-mono text-[#1C1917] outline-none flex-1"
                  maxLength={6}
                />
              </div>
            </div>
          )}

          {/* Perks */}
          <div>
            <label className="text-xs text-[#1C1917] mb-1.5 font-semibold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#B45309]" />
              <span>2. Attach Complimentary Perks</span>
            </label>
            <div className="space-y-1.5">
              {COMMON_PERKS.map((perk) => {
                const checked = selectedPerks.includes(perk);
                return (
                  <button
                    key={perk}
                    type="button"
                    onClick={() => togglePerk(perk)}
                    className={`w-full text-left p-2.5 rounded-xl text-xs flex items-center justify-between border transition ${
                      checked
                        ? 'bg-[#C25E3A]/8 border-[#C25E3A]/40 text-[#1C1917] font-medium'
                        : 'bg-[#FAF7F2] border-[#E7E0D5] text-[#57534E]'
                    }`}
                  >
                    <span>{perk}</span>
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-[#C25E3A]" />
                    ) : (
                      <Square className="w-4 h-4 text-[#A8A29E]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Desk Note */}
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-xs text-[#1C1917] font-semibold">
                3. Desk Note to Guest (Optional)
              </label>
              <span className="text-[10px] text-[#78716C] font-mono">{deskNote.length}/60</span>
            </div>
            <input
              type="text"
              value={deskNote}
              onChange={(e) => setDeskNote(e.target.value.slice(0, 60))}
              placeholder="e.g. Quiet corner room on 3rd floor, garden view"
              className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2 text-xs text-[#1C1917] outline-none focus:border-[#C25E3A]"
              maxLength={60}
            />
          </div>

          {/* Shift Clerk PIN */}
          <div>
            <label className="text-xs text-[#1C1917] mb-1 font-semibold flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#C25E3A]" />
              <span>4. Desk Clerk PIN (Optional Audit Stamp)</span>
            </label>
            <input
              type="password"
              value={clerkPin}
              onChange={(e) => setClerkPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="4-digit Shift PIN"
              className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2 text-xs font-mono text-[#1C1917] outline-none focus:border-[#C25E3A]"
              maxLength={6}
            />
          </div>

          {/* Actions */}
          <div className="pt-2 flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#E7E0D5] bg-[#FAF7F2] text-[#57534E] text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 bg-[#C25E3A] hover:bg-[#A64B2A] disabled:opacity-50 text-white font-semibold text-xs py-2.5 px-4 rounded-xl inline-flex items-center justify-center gap-2 transition tabular-nums"
            >
              <Send className="w-4 h-4" />
              {submitting
                ? 'Dispatching...'
                : `Send Counter Offer (₹${counterPrice.toLocaleString('en-IN')})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
