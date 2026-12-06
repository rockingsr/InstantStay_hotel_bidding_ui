// GuestMapScreen.tsx — Map & Bid screen with hotel list and bid controls
import {
  MapPin, RefreshCw, Radio, Zap, Car,
  ShieldAlert,
} from 'lucide-react';
import BareillyInteractiveMap from '@/components/BareillyInteractiveMap';
import { H3_ZONES } from '@/components/guest/H3_ZONES';
import type { HexZone, BidConfidence, HotelItem } from './types';

interface GuestMapScreenProps {
  userLocationLabel: string;
  handleSyncGooglePlaces: () => Promise<void>;
  isSyncingPlaces: boolean;
  isZoneActive: boolean;
  zoneLockoutReason: string;
  stayMode: 'flash' | 'corridor';
  setStayMode: (mode: 'flash' | 'corridor') => void;
  activeFilter: string;
  setActiveFilter: (filter: string) => void;
  selectedHex: HexZone;
  showHotelsList: boolean;
  setShowHotelsList: (show: boolean) => void;
  hotelsList: HotelItem[];
  roomCount: number;
  setRoomCount: (count: number) => void;
  guestCount: number;
  setGuestCount: (count: number) => void;
  bidPrice: number;
  setBidPrice: (price: number) => void;
  confidence: BidConfidence;
  handleBroadcastBid: () => Promise<void>;
  triggerHaptic: (type: string) => void;
}

export default function GuestMapScreen({
  userLocationLabel,
  handleSyncGooglePlaces,
  isSyncingPlaces,
  isZoneActive,
  zoneLockoutReason,
  stayMode,
  setStayMode,
  activeFilter,
  setActiveFilter,
  selectedHex,
  showHotelsList,
  setShowHotelsList,
  hotelsList,
  roomCount,
  setRoomCount,
  guestCount,
  setGuestCount,
  bidPrice,
  setBidPrice,
  confidence,
  handleBroadcastBid,
  triggerHaptic,
}: GuestMapScreenProps) {
  return (
    <div className="flex-1 flex flex-col justify-between overflow-y-auto">
      {/* Location & Google Maps Sync */}
      <div className="px-3 pt-2.5 pb-2 bg-[#090c13] flex items-center justify-between border-b border-zinc-800/80">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#a3e635] opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#a3e635]"></span>
          </span>
          <span className="text-[11px] font-bold text-white truncate flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-[#a3e635] shrink-0" />
            <span>{userLocationLabel}</span>
          </span>
        </div>
        <button
          type="button"
          onClick={handleSyncGooglePlaces}
          disabled={isSyncingPlaces}
          className="px-2 py-0.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[#a3e635] border border-[#a3e635]/30 text-[10px] font-mono font-bold flex items-center gap-1 transition active:scale-95 shrink-0"
          title="Query Google Places API (New) for Bareilly hotels"
        >
          <RefreshCw className={`w-3 h-3 ${isSyncingPlaces ? 'animate-spin' : ''}`} />
          <span>{isSyncingPlaces ? 'Syncing...' : 'Google Maps Sync'}</span>
        </button>
      </div>

      {/* Zone Paused Banner */}
      {!isZoneActive && (
        <div className="mx-3 mt-2.5 p-3 rounded-2xl bg-red-950/90 border border-red-700/80 text-red-200 text-xs font-semibold flex items-center gap-2.5 shadow-lg animate-pulse">
          <ShieldAlert className="w-5 h-5 text-red-400 shrink-0" />
          <div className="flex-1">
            <div className="font-bold text-white text-[11px] uppercase tracking-wide">Market Paused by Admin</div>
            <div className="text-[11px] text-red-300 mt-0.5">{zoneLockoutReason || 'Bidding is currently disabled by Admin'}</div>
          </div>
        </div>
      )}

      {/* Stay Mode & Filters */}
      <div className="p-3 bg-[#0f131c] border-b border-zinc-800/80">
        <div className="grid grid-cols-2 gap-1.5 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
          <button
            type="button"
            onClick={() => setStayMode('flash')}
            className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              stayMode === 'flash' ? 'bg-[#a3e635] text-black shadow' : 'text-zinc-400'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Flash Stay (Walk-In)</span>
          </button>
          <button
            type="button"
            onClick={() => setStayMode('corridor')}
            className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              stayMode === 'corridor' ? 'bg-[#a3e635] text-black shadow' : 'text-zinc-400'
            }`}
          >
            <Car className="w-3.5 h-3.5" />
            <span>En-Route Highway</span>
          </button>
        </div>

        {/* Local Stays Filter Pills */}
        <div className="flex gap-1.5 overflow-x-auto pt-2 text-[11px] font-mono scrollbar-none">
          {[
            { id: 'all', label: 'All Stays' },
            { id: 'couple', label: '👫 Couple Friendly (Local ID)' },
            { id: 'latenight', label: '🌙 Late Night (2 AM)' },
            { id: 'breakfast', label: '🍳 Free Breakfast' },
          ].map(f => (
            <button
              type="button"
              key={f.id}
              onClick={() => setActiveFilter(f.id)}
              className={`px-2.5 py-1 rounded-full border shrink-0 transition ${
                activeFilter === f.id
                  ? 'bg-[#a3e635]/20 border-[#a3e635] text-[#a3e635] font-bold'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Map */}
      <BareillyInteractiveMap
        selectedHexId={selectedHex.id}
        hotelsList={hotelsList}
        stayMode={stayMode}
        onSyncGooglePlaces={handleSyncGooglePlaces}
        isSyncingPlaces={isSyncingPlaces}
        h3Zones={H3_ZONES}
      />

      {/* Bottom Sheet */}
      <div className="bg-[#11151f] border-t border-zinc-800 p-4 rounded-t-3xl space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#a3e635]" />
              <span>{selectedHex.name}</span>
            </h3>
            <div className="flex items-center gap-2 mt-0.5">
              <p className="text-[11px] text-zinc-400">
                <strong className="text-white">{selectedHex.hotelsCount} Verified Hotels</strong> in cell
              </p>
              <button
                type="button"
                onClick={() => setShowHotelsList(!showHotelsList)}
                className="text-[10px] font-mono text-[#a3e635] hover:underline"
              >
                {showHotelsList ? 'Hide Hotels' : 'View Hotels'}
              </button>
            </div>
          </div>
          <div className="text-right font-mono">
            <span className="text-[10px] text-zinc-400 block">REC. BID</span>
            <span className="text-sm font-bold text-[#a3e635]">₹{selectedHex.recBid}</span>
          </div>
        </div>

        {/* Expandable Verified Hotels Drawer */}
        {showHotelsList && (
          <div className="max-h-40 overflow-y-auto space-y-1.5 p-2 rounded-xl bg-black/50 border border-zinc-800">
            {hotelsList.slice(0, 6).map((h) => (
              <div key={h.id} className="flex items-center justify-between text-xs py-1 px-1.5 rounded-lg bg-zinc-900/60 border border-zinc-800/80">
                <div className="min-w-0 pr-2">
                  <span className="font-bold text-white block truncate text-[11px]">{h.name}</span>
                  <span className="text-[10px] text-zinc-400">⭐ {h.rating} • {h.distance} ({h.eta})</span>
                </div>
                <span className="font-mono text-[11px] font-bold text-[#a3e635] shrink-0">
                  ₹{h.basePrice}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <div className="bg-zinc-900/90 border border-zinc-800 rounded-xl px-3 py-1.5 flex items-center justify-between text-xs">
            <span className="text-zinc-400">Rooms</span>
            <div className="flex items-center gap-2 font-mono">
              <button type="button" onClick={() => setRoomCount(Math.max(1, roomCount - 1))} className="w-5 h-5 rounded bg-zinc-800">-</button>
              <span className="font-bold">{roomCount}</span>
              <button type="button" onClick={() => setRoomCount(roomCount + 1)} className="w-5 h-5 rounded bg-zinc-800">+</button>
            </div>
          </div>
          <div className="bg-zinc-900/90 border border-zinc-800 rounded-xl px-3 py-1.5 flex items-center justify-between text-xs">
            <span className="text-zinc-400">Guests</span>
            <div className="flex items-center gap-2 font-mono">
              <button type="button" onClick={() => setGuestCount(Math.max(1, guestCount - 1))} className="w-5 h-5 rounded bg-zinc-800">-</button>
              <span className="font-bold">{guestCount}</span>
              <button type="button" onClick={() => setGuestCount(guestCount + 1)} className="w-5 h-5 rounded bg-zinc-800">+</button>
            </div>
          </div>
        </div>

        {/* Bid Confidence & Stepper */}
        <div className={`p-3 rounded-2xl border ${confidence.border} bg-zinc-900/70`}>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-mono uppercase text-zinc-400">Your Offer</span>
            <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${confidence.badgeBg} ${confidence.color}`}>
              {confidence.label} ({confidence.percent}%)
            </span>
          </div>

          <div className="flex items-center justify-between my-1">
            <button
              type="button"
              onClick={() => {
                setBidPrice(Math.max(1000, bidPrice - 100));
                triggerHaptic('light');
              }}
              className="w-10 h-10 rounded-xl bg-zinc-800 text-white font-bold text-lg active:scale-95"
            >
              -
            </button>
            <span className="text-3xl font-black font-mono text-white">₹{bidPrice.toLocaleString()}</span>
            <button
              type="button"
              onClick={() => {
                setBidPrice(bidPrice + 100);
                triggerHaptic('light');
              }}
              className="w-10 h-10 rounded-xl bg-zinc-800 text-white font-bold text-lg active:scale-95"
            >
              +
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5 mt-2">
            {[-200, -100, +100, +250].map((delta) => (
              <button
                type="button"
                key={delta}
                onClick={() => {
                  setBidPrice(Math.max(1000, bidPrice + delta));
                  triggerHaptic('light');
                }}
                className="py-1 rounded-lg bg-zinc-800 text-[11px] font-mono font-semibold text-zinc-200 border border-zinc-700"
              >
                {delta > 0 ? `+₹${delta}` : `-₹${Math.abs(delta)}`}
              </button>
            ))}
          </div>

          <div className="mt-2">
            <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
              <div className={`h-full ${confidence.bg} transition-all duration-300`} style={{ width: `${confidence.percent}%` }} />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleBroadcastBid}
          disabled={!isZoneActive}
          className={`w-full py-3.5 rounded-2xl font-black text-sm tracking-wide flex items-center justify-center gap-2 transition ${
            isZoneActive
              ? 'bg-[#a3e635] text-black shadow-[0_0_20px_rgba(163,230,53,0.3)] active:scale-95'
              : 'bg-zinc-800 text-zinc-500 cursor-not-allowed border border-zinc-700'
          }`}
        >
          <Radio className={`w-4 h-4 ${isZoneActive ? 'animate-pulse' : ''}`} />
          <span>{isZoneActive ? 'BROADCAST BID (60s)' : 'BIDDING PAUSED BY ADMIN'}</span>
        </button>
      </div>
    </div>
  );
}
