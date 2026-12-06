// PartnerOperationalStrip.jsx
import React from 'react';
import { Zap } from 'lucide-react';

export default function PartnerOperationalStrip({
  isArmed,
  handleArmKiosk,
  roomInventory,
  handleQuickAdjust,
  showPinModal,
  setShowPinModal,
}) {
  return (
    <div className="bg-gradient-to-r from-zinc-900 via-[#0d121c] to-zinc-900 border border-zinc-800 rounded-2xl p-3.5 mb-6 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 shadow-xl">
      {/* Kiosk Audio / Wake Lock Arm */}
      <div className="flex items-center gap-3">
        <button
          onClick={handleArmKiosk}
          className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold flex items-center gap-2 border transition-all active:scale-95 shadow ${
            isArmed
              ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700/80'
              : 'bg-amber-500 hover:bg-amber-400 text-black border-amber-400 animate-pulse'
          }`}
        >
          <Zap className="w-4 h-4" />
          {isArmed ? 'Front Desk Armed (880Hz Chime & Wake Lock Active)' : 'Arm Front Desk Audio & Keep Screen Awake'}
        </button>
      </div>

      {/* 1-Click Physical Walk-In Steppers */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
        <span className="text-[11px] font-mono text-zinc-400 uppercase tracking-wider shrink-0 font-bold">
          Walk-in Stepper:
        </span>
        {Object.entries(roomInventory).map(([tier, inv]) => (
          <div
            key={tier}
            className="bg-black/60 border border-zinc-800 rounded-xl px-2.5 py-1.5 flex items-center gap-2 text-xs font-mono shrink-0"
          >
            <span className="text-zinc-300 font-bold">{tier}</span>
            <span className={`font-black ${inv.available > 0 ? 'text-[#a3e635]' : 'text-red-400'}`}>
              {inv.available} left
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  if (!showPinModal) handleQuickAdjust(tier, 1);
                  else setShowPinModal(true);
                }}
                disabled={inv.available <= 0}
                className="w-5 h-5 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 text-zinc-200 flex items-center justify-center font-bold text-xs"
                title={`Book 1 ${tier} room for physical walk-in`}
              >
                +
              </button>
              <button
                onClick={() => handleQuickAdjust(tier, -1)}
                className="w-5 h-5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex items-center justify-center font-bold text-xs"
                title={`Checkout / release 1 ${tier} room`}
              >
                -
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
