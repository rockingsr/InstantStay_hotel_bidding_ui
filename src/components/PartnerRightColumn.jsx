// PartnerRightColumn.jsx — Occupancy & Auto-Pilot Yield Rules (Warm Luxury Light Theme)
import React from 'react';
import { Zap, Sliders } from 'lucide-react';

export default function PartnerRightColumn({
  occupancy,
  autopilot,
  setAutopilot,
  handleSaveAutopilot,
}) {
  const ratioPct = Math.round((occupancy?.occupancy_ratio || 0) * 100);

  return (
    <div className="space-y-5">
      {/* Occupancy Card */}
      <div className="bg-white border border-[#E7E0D5] rounded-2xl p-4 shadow-xs">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-semibold text-[#1C1917] text-xs flex items-center gap-1.5">
            <Zap className="h-4 w-4 text-[#B45309]" />
            Live Occupancy &amp; Yield Curve
          </h3>
          <span className="text-[10px] font-mono font-semibold bg-[#1F6F54]/10 text-[#1F6F54] border border-[#1F6F54]/20 px-2 py-0.5 rounded-md">
            {occupancy.regime}
          </span>
        </div>

        <div className="space-y-2.5 text-xs text-[#57534E] my-3 tabular-nums">
          <div className="flex justify-between">
            <span>Occupancy Ratio</span>
            <span className="font-mono font-bold text-[#1C1917]">
              {ratioPct}% ({occupancy.total_allocated}/{occupancy.total_capacity} rooms)
            </span>
          </div>
          <div className="h-2 w-full bg-[#F3EDE3] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#C25E3A] transition-all duration-500"
              style={{ width: `${Math.min(100, ratioPct)}%` }}
            />
          </div>
          <p className="text-[11px] text-[#78716C] pt-1 leading-relaxed">
            Time-decay yield protection adjusts floor guidance after 9:30 PM if rooms remain unsold.
          </p>
        </div>
      </div>

      {/* Auto-Pilot Rules Card */}
      <div className="bg-white border border-[#E7E0D5] rounded-2xl p-4 shadow-xs space-y-4">
        <div className="flex justify-between items-center border-b border-[#E7E0D5] pb-3">
          <h3 className="font-semibold text-[#1C1917] text-xs flex items-center gap-1.5">
            <Sliders className="h-4 w-4 text-[#C25E3A]" />
            Auto-Pilot Night Rules
          </h3>
          <span className="text-[10px] text-[#78716C] font-mono">Live Yield Engine</span>
        </div>

        <div className="space-y-4 text-xs">
          <div>
            <div className="flex justify-between text-xs font-semibold text-[#1C1917] mb-1.5 tabular-nums">
              <span>Base Accept Floor</span>
              <span className="font-mono text-[#1F6F54]">
                ₹{Number(autopilot.baseAcceptFloor || 0).toLocaleString('en-IN')}
              </span>
            </div>
            <input
              type="range"
              min="1200"
              max="7800"
              step="50"
              value={autopilot.baseAcceptFloor}
              onChange={(e) =>
                setAutopilot?.({ ...autopilot, baseAcceptFloor: Number(e.target.value) })
              }
              onMouseUp={() => handleSaveAutopilot(autopilot)}
              onTouchEnd={() => handleSaveAutopilot(autopilot)}
              className="w-full accent-[#1F6F54] cursor-pointer"
            />
            <span className="text-[11px] text-[#78716C] block mt-1">
              Bids at or above this tariff lock automatically 24/7.
            </span>
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-[#1C1917] mb-1.5 tabular-nums">
              <span>Base Counter Floor</span>
              <span className="font-mono text-[#C25E3A]">
                ₹{Number(autopilot.baseCounterFloor || 0).toLocaleString('en-IN')}
              </span>
            </div>
            <input
              type="range"
              min="1200"
              max="6500"
              step="50"
              value={autopilot.baseCounterFloor}
              onChange={(e) =>
                setAutopilot?.({ ...autopilot, baseCounterFloor: Number(e.target.value) })
              }
              onMouseUp={() => handleSaveAutopilot(autopilot)}
              onTouchEnd={() => handleSaveAutopilot(autopilot)}
              className="w-full accent-[#C25E3A] cursor-pointer"
            />
            <span className="text-[11px] text-[#78716C] block mt-1">
              Automated counter-offers sent for bids between counter and accept floor.
            </span>
          </div>

          <div className="pt-3 border-t border-[#F3EDE3] space-y-1.5">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-xs text-[#1C1917] font-semibold">
                Complimentary Tier Auto-Upgrades
              </span>
              <input
                type="checkbox"
                checked={Boolean(autopilot.allowTierUpgrade)}
                onChange={(e) =>
                  handleSaveAutopilot({ ...autopilot, allowTierUpgrade: e.target.checked })
                }
                className="h-4 w-4 rounded accent-[#C25E3A]"
              />
            </label>
            <p className="text-[11px] text-[#78716C] leading-relaxed">
              Automatically upgrades guest to a higher category when requested tier is sold out and vacancy exceeds 40%.
            </p>
          </div>

          <div className="pt-3 border-t border-[#F3EDE3]">
            <label className="block text-xs font-semibold text-[#1C1917] mb-1.5">
              Default Counter Perk
            </label>
            <select
              value={autopilot.defaultPerk}
              onChange={(e) => handleSaveAutopilot({ ...autopilot, defaultPerk: e.target.value })}
              className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-2.5 text-xs text-[#1C1917] outline-none focus:border-[#C25E3A]"
            >
              <option value="Complimentary Buffet Breakfast">Complimentary Buffet Breakfast</option>
              <option value="Free Late Checkout (2 PM)">Free Late Checkout (2 PM)</option>
              <option value="Welcome Drink & High-Speed WiFi">
                Welcome Drink &amp; High-Speed WiFi
              </option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
