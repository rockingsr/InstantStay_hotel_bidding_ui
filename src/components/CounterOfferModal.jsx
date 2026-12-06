// CounterOfferModal.jsx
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
  Key
} from 'lucide-react';

const COMMON_PERKS = [
  'Complimentary Buffet Breakfast',
  'Early Check-in at 10 AM',
  'Late Checkout (2 PM)',
  'High-Speed WiFi & Work Desk',
  'Free Bareilly Jn Station Pickup'
];

export default function CounterOfferModal({
  isOpen,
  onClose,
  bid,
  propertyId,
  autopilotRules,
  onSubmitCounter
}) {
  if (!isOpen || !bid) return null;

  const minFloor = autopilotRules?.absoluteMinFloor || Math.round((autopilotRules?.baseCounterFloor || 2000) * 0.85);
  const rackRate = autopilotRules?.baseCounterFloor ? Math.round(autopilotRules.baseCounterFloor * 1.35) : 3200;

  const [counterPrice, setCounterPrice] = useState(
    Math.max(minFloor, bid.bid_amount + 200)
  );
  const [selectedPerks, setSelectedPerks] = useState(['Complimentary Buffet Breakfast']);
  const [deskNote, setDeskNote] = useState('');
  const [clerkPin, setClerkPin] = useState('');
  const [gmOverridePin, setGmOverridePin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const isBelowFloor = counterPrice < minFloor;

  const togglePerk = (perk) => {
    setSelectedPerks(prev =>
      prev.includes(perk) ? prev.filter(p => p !== perk) : [...prev, perk]
    );
  };

  const handlePriceChange = (e) => {
    const val = parseInt(e.target.value, 10);
    setCounterPrice(isNaN(val) ? 0 : val);
  };

  const handleStep = (delta) => {
    setCounterPrice(prev => Math.max(500, prev + delta));
  };

  const handleSetQuick = (amount) => {
    setCounterPrice(amount);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (counterPrice <= 0) {
      setErrorMsg('Please enter a valid counter tariff');
      return;
    }

    if (isBelowFloor && !gmOverridePin.trim()) {
      setErrorMsg(`Tariff ₹${counterPrice} is below dynamic floor (₹${minFloor}). GM Override PIN is required.`);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitCounter({
        auction_id: bid.auction_id,
        offered_price: counterPrice,
        perks: selectedPerks,
        desk_note: deskNote.trim() || undefined,
        staff_pin: clerkPin.trim() || undefined,
        gm_override_pin: isBelowFloor ? gmOverridePin.trim() : undefined
      });
      onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to dispatch counter offer');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
      <div className="bg-[#0e121b] border border-zinc-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl text-zinc-100 flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-400">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white">Custom Front-Desk Counter Offer</h3>
              <p className="text-[11px] text-zinc-400">
                Direct tariff negotiation with {bid.guest_name} • Requested {bid.requested_room}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-500 hover:text-white p-1 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {errorMsg && (
            <div className="p-3 bg-red-950/80 border border-red-800 rounded-xl text-red-300 text-xs font-mono">
              ⚠️ {errorMsg}
            </div>
          )}

          {/* Guest Original Bid Info Banner */}
          <div className="bg-zinc-900/90 border border-zinc-800 rounded-xl p-3 flex justify-between items-center text-xs font-mono">
            <div>
              <span className="text-zinc-400">Guest Offered: </span>
              <strong className="text-white text-sm">₹{bid.bid_amount}</strong>
              <span className="text-zinc-500 text-[10px] ml-2">(ETA: ~{bid.eta_mins}m)</span>
            </div>
            <div className="text-right">
              <span className="text-zinc-400">Dynamic Floor: </span>
              <strong className="text-[#a3e635]">₹{minFloor}</strong>
            </div>
          </div>

          {/* Custom Numeric Tariff Input & Stepper */}
          <div>
            <label className="block text-xs font-mono text-zinc-300 mb-1.5 font-bold">
              1. Hotel Counter Tariff (₹/night):
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleStep(-50)}
                className="w-11 h-11 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex items-center justify-center font-bold text-lg active:scale-95 transition-all"
              >
                <Minus className="w-4 h-4" />
              </button>

              <div className="relative flex-1">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 font-mono font-bold text-lg">₹</span>
                <input
                  type="number"
                  value={counterPrice || ''}
                  onChange={handlePriceChange}
                  className="w-full bg-zinc-950 border border-zinc-700 focus:border-sky-400 rounded-xl py-2 pl-9 pr-3 text-xl font-mono font-black text-white text-center outline-none"
                  placeholder="2200"
                  required
                />
              </div>

              <button
                type="button"
                onClick={() => handleStep(50)}
                className="w-11 h-11 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex items-center justify-center font-bold text-lg active:scale-95 transition-all"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Chips */}
            <div className="flex flex-wrap gap-1.5 mt-2">
              <button
                type="button"
                onClick={() => handleSetQuick(bid.bid_amount + 100)}
                className="text-[11px] font-mono bg-zinc-800 hover:bg-zinc-700 text-zinc-300 px-2.5 py-1 rounded-lg transition-colors"
              >
                +₹100 (₹{bid.bid_amount + 100})
              </button>
              <button
                type="button"
                onClick={() => handleSetQuick(bid.bid_amount + 250)}
                className="text-[11px] font-mono bg-zinc-800 hover:bg-zinc-700 text-zinc-300 px-2.5 py-1 rounded-lg transition-colors"
              >
                +₹250 (₹{bid.bid_amount + 250})
              </button>
              <button
                type="button"
                onClick={() => handleSetQuick(bid.bid_amount + 500)}
                className="text-[11px] font-mono bg-zinc-800 hover:bg-zinc-700 text-zinc-300 px-2.5 py-1 rounded-lg transition-colors"
              >
                +₹500 (₹{bid.bid_amount + 500})
              </button>
              <button
                type="button"
                onClick={() => handleSetQuick(minFloor)}
                className="text-[11px] font-mono bg-lime-950 text-lime-300 border border-lime-800 px-2.5 py-1 rounded-lg hover:bg-lime-900 transition-colors"
              >
                Match Floor (₹{minFloor})
              </button>
            </div>
          </div>

          {/* Sub-floor Warning & GM Override PIN */}
          {isBelowFloor && (
            <div className="p-3 bg-amber-950/70 border border-amber-800 rounded-xl space-y-2 animate-in fade-in">
              <div className="flex items-center gap-1.5 text-amber-300 text-xs font-mono font-bold">
                <ShieldAlert className="w-4 h-4" />
                <span>Price is below Yield Counter Floor (₹{minFloor})</span>
              </div>
              <p className="text-[11px] text-zinc-300 leading-snug">
                Discounts below the system floor require General Manager authorization to prevent price erosion.
              </p>
              <div className="flex items-center gap-2 pt-1">
                <Key className="w-3.5 h-3.5 text-amber-400" />
                <input
                  type="password"
                  value={gmOverridePin}
                  onChange={(e) => setGmOverridePin(e.target.value)}
                  placeholder="Enter 6-Digit GM Master PIN"
                  className="bg-black/80 border border-amber-800/80 rounded-lg px-2.5 py-1 text-xs font-mono text-amber-200 outline-none flex-1 placeholder:text-zinc-500"
                  maxLength={6}
                />
              </div>
            </div>
          )}

          {/* Multi-Perk Selector */}
          <div>
            <label className="block text-xs font-mono text-zinc-300 mb-1.5 font-bold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>2. Attach Complimentary Perks:</span>
            </label>
            <div className="space-y-1.5">
              {COMMON_PERKS.map((perk) => {
                const checked = selectedPerks.includes(perk);
                return (
                  <button
                    key={perk}
                    type="button"
                    onClick={() => togglePerk(perk)}
                    className={`w-full text-left p-2 rounded-xl text-xs font-mono flex items-center justify-between border transition-all ${
                      checked
                        ? 'bg-amber-950/40 border-amber-500/60 text-amber-200'
                        : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                    }`}
                  >
                    <span>{perk}</span>
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-amber-400" />
                    ) : (
                      <Square className="w-4 h-4 text-zinc-600" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Desk Note (Max 60 chars) */}
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-xs font-mono text-zinc-300 font-bold">
                3. Desk Note to Guest (Optional):
              </label>
              <span className="text-[10px] text-zinc-500 font-mono">{deskNote.length}/60</span>
            </div>
            <input
              type="text"
              value={deskNote}
              onChange={(e) => setDeskNote(e.target.value.slice(0, 60))}
              placeholder="e.g. Quiet corner room on 3rd floor, garden view"
              className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-zinc-200 outline-none focus:border-sky-400 font-sans"
              maxLength={60}
            />
          </div>

          {/* Shift Clerk PIN for Audit Log */}
          <div>
            <label className="block text-xs font-mono text-zinc-300 mb-1 font-bold flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-sky-400" />
              <span>4. Desk Clerk PIN (Audit Stamp):</span>
            </label>
            <input
              type="password"
              value={clerkPin}
              onChange={(e) => setClerkPin(e.target.value)}
              placeholder="Enter your 4-digit Shift PIN (e.g. 1111)"
              className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs font-mono text-zinc-200 outline-none focus:border-sky-400"
              maxLength={6}
            />
          </div>

          {/* Submit CTA */}
          <div className="pt-2 flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white text-xs font-mono"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-black font-mono font-bold text-xs py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-all"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Streaming to Guest...' : `Dispatch Counter Offer (₹${counterPrice})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
