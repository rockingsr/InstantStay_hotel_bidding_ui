// PartnerPinModal.jsx — Clerk / Owner PIN Authentication Modal (Warm Luxury Light Theme)
import React from 'react';
import { Lock, X } from 'lucide-react';

export default function PartnerPinModal({
  showPinModal,
  setShowPinModal,
  pinInput,
  setPinInput,
  handleLoginPin,
}) {
  if (!showPinModal) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/45 backdrop-blur-xs">
      <div className="bg-white border border-[#E7E0D5] rounded-2xl w-full max-w-sm overflow-hidden shadow-xl p-5 text-[#1C1917]">
        <div className="flex justify-between items-center mb-3 pb-3 border-b border-[#E7E0D5]">
          <h3 className="font-serif text-lg font-semibold text-[#1C1917] flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#C25E3A]" />
            Front-Desk PIN Verification
          </h3>
          <button
            type="button"
            onClick={() => setShowPinModal(false)}
            className="text-[#57534E] hover:text-[#1C1917]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-[#57534E] mb-4 leading-relaxed">
          Enter your 4-digit Shift Clerk PIN or 6-digit Owner Master PIN to authorize live bids and inventory updates.
        </p>
        <form onSubmit={handleLoginPin} className="space-y-3">
          <input
            type="password"
            inputMode="numeric"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="••••••"
            className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-3 text-center text-xl text-[#1C1917] font-mono tracking-[0.4em] tabular-nums outline-none focus:border-[#C25E3A]"
            maxLength={6}
            required
            autoFocus
          />
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowPinModal(false)}
              className="px-3 py-2.5 bg-[#FAF7F2] border border-[#E7E0D5] text-[#57534E] rounded-xl text-xs font-semibold flex-1"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-2.5 bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold rounded-xl text-xs flex-1 transition"
            >
              Verify PIN
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
