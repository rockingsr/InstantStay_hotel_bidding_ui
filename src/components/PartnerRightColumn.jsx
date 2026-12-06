// PartnerRightColumn.jsx — Occupancy + Auto-Pilot rules
import React from 'react';
import { Zap, Sliders } from 'lucide-react';

export default function PartnerRightColumn({
  occupancy,
  autopilot,
  handleSaveAutopilot,
}) {
  return (
    <div className="space-y-5">
      {/* Occupancy Card */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-white text-xs flex items-center gap-1.5">
            <Zap className="h-4 w-4 text-amber-400" />
            Live Occupancy & Yield Curve
          </h3>
          <span className="text-[10px] font-mono font-bold bg-[#a3e635]/20 text-[#a3e635] border border-[#a3e635]/40 px-2 py-0.5 rounded-full">
            {occupancy.regime}
          </span>
        </div>

        <div className="space-y-2 text-xs font-mono text-zinc-400 my-3">
          <div className="flex justify-between">
            <span>Occupancy Ratio:</span>
            <span className="font-bold text-white">
              {Math.round(occupancy.occupancy_ratio * 100)}% ({occupancy.total_allocated}/{occupancy.total_capacity} rooms)
            </span>
          </div>
          <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-all duration-500"
              style={{ width: `${occupancy.occupancy_ratio * 100}%` }}
            />
          </div>
          <p className="text-[10px] text-zinc-500 pt-1 font-sans">
            Time-Decay dynamically lowers pricing after 9:30 PM if empty rooms remain.
          </p>
        </div>
      </div>

      {/* Auto-Pilot Rules Drawer */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 shadow-xl space-y-4">
        <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
          <h3 className="font-bold text-white text-xs flex items-center gap-1.5">
            <Sliders className="h-4 w-4 text-sky-400" />
            Auto-Pilot Night Rules
          </h3>
          <span className="text-[10px] text-zinc-400 font-mono">SQLite WAL Engine</span>
        </div>

        <div className="space-y-3 font-mono text-xs">
          <div>
            <div className="flex justify-between text-[11px] font-bold text-zinc-300 mb-1">
              <span>Base Accept Floor</span>
              <span className="text-[#a3e635]">Rs.{autopilot.baseAcceptFloor}</span>
            </div>
            <input
              type="range"
              min="1800"
              max="4500"
              step="50"
              value={autopilot.baseAcceptFloor}
              onChange={(e) => setAutopilot({ ...autopilot, baseAcceptFloor: Number(e.target.value) })}
              onMouseUp={() => handleSaveAutopilot(autopilot)}
              className="w-full accent-[#a3e635] cursor-pointer"
            />
            <span className="text-[9px] text-zinc-500 font-sans block">Bids at or above this lock instantly 24/7.</span>
          </div>

          <div>
            <div className="flex justify-between text-[11px] font-bold text-zinc-300 mb-1">
              <span>Base Counter Floor</span>
              <span className="text-sky-400">Rs.{autopilot.baseCounterFloor}</span>
            </div>
            <input
              type="range"
              min="1400"
              max="3500"
              step="50"
              value={autopilot.baseCounterFloor}
              onChange={(e) => setAutopilot({ ...autopilot, baseCounterFloor: Number(e.target.value) })}
              onMouseUp={() => handleSaveAutopilot(autopilot)}
              className="w-full accent-sky-400 cursor-pointer"
            />
            <span className="text-[9px] text-zinc-500 font-sans block">Automated counter-offers sent for bids between counter and accept floor.</span>
          </div>

          <div className="pt-2 border-t border-zinc-800 space-y-2">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-[11px] text-zinc-300 font-bold">Auto Higher-Tier Upgrades</span>
              <input
                type="checkbox"
                checked={autopilot.allowTierUpgrade}
                onChange={(e) => handleSaveAutopilot({ ...autopilot, allowTierUpgrade: e.target.checked })}
                className="h-4 w-4 rounded bg-black border-zinc-700 text-[#a3e635] focus:ring-0"
              />
            </label>
            <p className="text-[9px] text-zinc-500 font-sans">
              Automatically upgrades traveler to Deluxe/Executive if Standard is sold out and vacancy &gt; 40%.
            </p>
          </div>

          <div className="pt-2 border-t border-zinc-800">
            <label className="block text-[11px] font-bold text-zinc-300 mb-1">Default Counter Perk</label>
            <select
              value={autopilot.defaultPerk}
              onChange={(e) => handleSaveAutopilot({ ...autopilot, defaultPerk: e.target.value })}
              className="w-full bg-black/80 border border-zinc-700 rounded-xl p-2 text-xs text-white outline-none"
            >
              <option value="Complimentary Buffet Breakfast">Complimentary Buffet Breakfast</option>
              <option value="Free Late Checkout (2 PM)">Free Late Checkout (2 PM)</option>
              <option value="Welcome Drink & High-Speed WiFi">Welcome Drink & High-Speed WiFi</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
