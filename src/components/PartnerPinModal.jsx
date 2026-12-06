// PartnerPinModal.jsx — Clerk / Owner PIN Authentication Modal
import React from 'react';
import { Lock } from 'lucide-react';

export default function PartnerPinModal({
  showPinModal,
  setShowPinModal,
  pinInput,
  setPinInput,
  _propertyId,
  _activeClerk,
  handleLoginPin,
}) {
  if (!showPinModal) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
      <div className="bg-[#0e121b] border border-zinc-800 rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl p-5 text-zinc-100">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-bold text-sm text-white flex items-center gap-2">
            <Lock className="w-4 h-4 text-sky-400" />
            Hotel Clerk / Owner Authentication
          </h3>
          <button onClick={() => setShowPinModal(false)} className="text-zinc-500 hover:text-white">x</button>
        </div>
        <p className="text-xs text-zinc-400 mb-4 font-sans leading-relaxed">
          Enter your 4-digit Shift Clerk PIN (e.g. 1111 for Day Shift, 2222 for Night Shift) or 6-digit Owner Master PIN for full override permissions.
        </p>
        <form onSubmit={handleLoginPin} className="space-y-3 font-mono">
          <input
            type="password"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="Enter PIN (e.g. 1111 or 123456)"
            className="w-full bg-zinc-950 border border-zinc-700 rounded-xl p-2.5 text-center text-lg text-white font-mono tracking-widest outline-none focus:border-sky-400"
            maxLength={6}
            required
            autoFocus
          />
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowPinModal(false)}
              className="px-3 py-2 bg-zinc-800 text-zinc-400 hover:text-white rounded-xl text-xs flex-1"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3 py-2 bg-[#a3e635] text-black font-bold rounded-xl text-xs flex-1 active:scale-95 transition-all"
            >
              Verify PIN
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
