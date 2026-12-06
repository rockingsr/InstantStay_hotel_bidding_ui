// GuestEnrouteScreen.tsx — En-route / check-in screen with geofence, KYC, and keycard
import { Navigation, UserCheck, Eye, QrCode, CheckCircle2, PhoneCall, RefreshCw } from 'lucide-react';
import type { ConfirmedBooking } from './types';

interface GuestEnrouteScreenProps {
  confirmedBooking: ConfirmedBooking | null;
  lockedDeal: { id: string; hotel: { name: string }; price: number } | null;
  bidPrice: number;
  voipCallActive: boolean;
  setVoipCallActive: (active: boolean) => void;
  guestDistanceMeters: number;
  handleTelemetryChange: (distance: number) => Promise<void>;
  kycStatus: 'pending' | 'scanning' | 'verified';
  handleRunEdgeKyc: () => Promise<void>;
  isCheckedIn: boolean;
  triggerHaptic: (type: string) => void;
}

export default function GuestEnrouteScreen({
  confirmedBooking,
  lockedDeal,
  bidPrice,
  voipCallActive,
  setVoipCallActive,
  guestDistanceMeters,
  handleTelemetryChange,
  kycStatus,
  handleRunEdgeKyc,
  isCheckedIn,
  triggerHaptic,
}: GuestEnrouteScreenProps) {
  return (
    <div className="flex-1 flex flex-col justify-between p-3.5 space-y-3 overflow-y-auto">
      <div className="p-3 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 flex items-center justify-between">
        <div>
          <span className="text-[10px] font-mono uppercase text-emerald-400 font-bold block">ESCROW LOCKED</span>
          <h3 className="text-sm font-bold text-white">{confirmedBooking?.property_name || lockedDeal?.hotel?.name || 'Lemon Tree Premier'}</h3>
          <p className="text-[11px] text-zinc-300">Rate: <strong className="text-[#a3e635]">₹{confirmedBooking?.agreed_price ?? lockedDeal?.price ?? bidPrice}</strong></p>
        </div>
        <button
          type="button"
          onClick={() => setVoipCallActive(!voipCallActive)}
          className="px-3 py-2 rounded-xl bg-emerald-500 text-black font-bold text-xs flex items-center gap-1.5 cursor-pointer hover:bg-emerald-400"
        >
          <PhoneCall className="w-3.5 h-3.5" />
          <span>VoIP</span>
        </button>
      </div>

      {/* Geofence Simulator */}
      <div className="p-3.5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-white flex items-center gap-1">
            <Navigation className="w-3.5 h-3.5 text-sky-400" />
            <span>Geofence Simulator</span>
          </span>
          <span className="font-mono text-[#a3e635] font-bold">
            {guestDistanceMeters <= 150 ? 'INSIDE 150m GEOFENCE!' : `${guestDistanceMeters}m to Lobby`}
          </span>
        </div>
        <input
          type="range"
          min="20"
          max="1500"
          step="20"
          value={guestDistanceMeters}
          onChange={(e) => {
            const dist = Number(e.target.value);
            triggerHaptic('light');
            handleTelemetryChange(dist);
          }}
          className="w-full accent-[#a3e635] cursor-pointer h-1.5 bg-zinc-800 rounded-lg"
        />
      </div>

      {/* Edge KYC */}
      <div className="p-3.5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
        <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
          <UserCheck className="w-4 h-4 text-[#a3e635]" />
          <span>Zero-Wait Edge KYC</span>
        </h4>
        {kycStatus === 'pending' && (
          <button
            type="button"
            onClick={handleRunEdgeKyc}
            className="w-full py-2.5 rounded-xl bg-zinc-800 border border-[#a3e635]/40 text-[#a3e635] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer hover:bg-zinc-700 transition"
          >
            <Eye className="w-4 h-4" />
            <span>Run Edge Face Liveness (2s)</span>
          </button>
        )}
        {kycStatus === 'scanning' && (
          <div className="p-3 rounded-xl bg-black/60 border border-[#a3e635]/40 text-center text-xs font-mono text-[#a3e635] flex items-center justify-center gap-2">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>Scanning face landmarks & attestation...</span>
          </div>
        )}
        {kycStatus === 'verified' && (
          <div className="p-2.5 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-300 font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Biometric KYC Attested & Signed</span>
            </div>
            <span className="text-[10px] font-mono text-emerald-400/80 bg-emerald-900/40 px-1.5 py-0.5 rounded">SHA256: 7F29...E91</span>
          </div>
        )}
      </div>

      {/* Digital Keycard */}
      <div className={`p-4 rounded-2xl border text-center transition-all ${
        isCheckedIn
          ? 'bg-gradient-to-b from-emerald-950/60 to-black border-emerald-400 shadow-[0_0_25px_rgba(16,185,129,0.3)]'
          : guestDistanceMeters <= 150 || kycStatus === 'verified'
          ? 'bg-lime-950/30 border-[#a3e635]'
          : 'bg-zinc-900 border-zinc-800'
      }`}>
        <div className="flex items-center justify-center gap-2 mb-2">
          <QrCode className={`w-6 h-6 ${isCheckedIn ? 'text-emerald-400 animate-bounce' : 'text-[#a3e635]'}`} />
          <span className="text-sm font-bold text-white">
            {isCheckedIn ? 'Digital Room Key Unlocked!' : 'Digital Lobby Keycard Pass'}
          </span>
        </div>

        {isCheckedIn ? (
          <div className="space-y-3">
            <div className="p-3 bg-black/80 rounded-xl border border-emerald-500/50 inline-block shadow-inner">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(confirmedBooking?.room_access_key || 'INSTAY_ROOM_ACCESS_' + (confirmedBooking?.assigned_room ?? '304'))}&color=10-185-129&bgcolor=000`}
                alt="Digital Room Key QR"
                className="w-28 h-28 mx-auto rounded-lg shadow"
              />
            </div>
            <div className="flex items-center justify-center gap-3 text-xs font-mono">
              <span className="text-zinc-400">Assigned Room:</span>
              <span className="text-xl font-black text-emerald-400 bg-emerald-950/80 px-3 py-0.5 rounded-lg border border-emerald-500/40">
                {confirmedBooking?.assigned_room
                  ? (typeof confirmedBooking.assigned_room === 'string' && confirmedBooking.assigned_room.startsWith('Room') ? confirmedBooking.assigned_room : `Room ${confirmedBooking.assigned_room}`)
                  : 'Room #304'}
              </span>
            </div>
            <p className="text-[11px] text-zinc-300">
              Tap your phone or scan at door scanner. WiFi, AC & power automatically enabled.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="inline-block px-3 py-1 rounded bg-black/60 border border-zinc-700 font-mono text-xs text-[#a3e635]">
              TOKEN: {confirmedBooking?.booking_id || 'Aegis-H3-99481A'}
            </div>
            <p className="text-[11px] text-zinc-400">
              {guestDistanceMeters <= 150
                ? 'Front desk alerted of your arrival. Awaiting 1-click key release.'
                : 'Approach within 150m to trigger autonomous priority check-in.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
