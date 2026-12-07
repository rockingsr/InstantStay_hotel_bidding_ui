// PartnerOperationalStrip.jsx — Kiosk arm, daily allotment confirmation, and walk-in room steppers
import React from 'react';
import { Zap, CheckCircle2, ClipboardCheck } from 'lucide-react';

export default function PartnerOperationalStrip({
  isArmed,
  handleArmKiosk,
  roomInventory,
  handleQuickAdjust,
  allotmentConfirmed,
  confirmingAllotment,
  handleConfirmAllotment,
  showPinModal,
  setShowPinModal,
}) {
  return (
    <div className="bg-white border border-[#E7E0D5] rounded-2xl p-4 mb-6 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-4 shadow-xs">
      {/* Kiosk Arm + Daily Allotment Controls */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handleArmKiosk}
          className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 border transition ${
            isArmed
              ? 'bg-[#1F6F54]/10 text-[#1F6F54] border-[#1F6F54]/25'
              : 'bg-amber-50 hover:bg-amber-100 text-[#B45309] border-amber-300'
          }`}
        >
          <Zap className="w-4 h-4" />
          {isArmed ? 'Desk Chime & Wake Lock Armed' : 'Arm Desk Audio & Keep Awake'}
        </button>

        {handleConfirmAllotment && (
          <button
            type="button"
            disabled={confirmingAllotment}
            onClick={handleConfirmAllotment}
            className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 border transition ${
              allotmentConfirmed
                ? 'bg-[#1F6F54] text-white border-[#1F6F54]'
                : 'bg-[#C25E3A] hover:bg-[#A64B2A] text-white border-[#C25E3A]'
            }`}
          >
            {allotmentConfirmed ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                Daily Allotment Confirmed
              </>
            ) : (
              <>
                <ClipboardCheck className="w-4 h-4" />
                {confirmingAllotment ? 'Confirming...' : 'Confirm Daily Allotment'}
              </>
            )}
          </button>
        )}
      </div>

      {/* 1-Click Walk-In Room Steppers */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 xl:pb-0">
        <span className="text-[11px] font-semibold text-[#57534E] uppercase tracking-wider shrink-0">
          Walk-in Stepper:
        </span>
        {Object.entries(roomInventory).map(([tier, inv]) => (
          <div
            key={tier}
            className="bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2 flex items-center gap-2.5 text-xs shrink-0 tabular-nums"
          >
            <span className="text-[#1C1917] font-semibold">{tier}</span>
            <span
              className={`font-mono font-bold ${
                inv.available > 0 ? 'text-[#1F6F54]' : 'text-red-600'
              }`}
            >
              {inv.available} left
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (!showPinModal) handleQuickAdjust(tier, 1);
                  else setShowPinModal(true);
                }}
                disabled={inv.available <= 0}
                className="w-7 h-7 rounded-lg bg-white border border-[#E7E0D5] hover:border-[#C25E3A] disabled:opacity-35 text-[#1C1917] flex items-center justify-center font-bold text-sm"
                title={`Record 1 ${tier} walk-in`}
              >
                +
              </button>
              <button
                type="button"
                onClick={() => handleQuickAdjust(tier, -1)}
                className="w-7 h-7 rounded-lg bg-white border border-[#E7E0D5] hover:border-[#1F6F54] text-[#1C1917] flex items-center justify-center font-bold text-sm"
                title={`Release 1 ${tier} room`}
              >
                −
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
