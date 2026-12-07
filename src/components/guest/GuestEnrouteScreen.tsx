// GuestEnrouteScreen.tsx — En-route / check-in screen with geofence, KYC, and digital keycard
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
  const agreedAmount = confirmedBooking?.agreed_price ?? lockedDeal?.price ?? bidPrice;

  return (
    <div className="flex-1 flex flex-col justify-between p-3.5 space-y-3.5 overflow-y-auto bg-[#FAF7F2]">
      {/* Confirmed Booking Banner */}
      <div className="p-4 rounded-2xl bg-white border border-[#1F6F54]/30 flex items-center justify-between shadow-xs">
        <div className="min-w-0 pr-3">
          <span className="text-[10px] font-mono uppercase text-[#1F6F54] font-bold tracking-wider block">
            Escrow Locked · Confirmed
          </span>
          <h3 className="text-base font-bold text-[#1C1917] truncate mt-0.5">
            {confirmedBooking?.property_name || lockedDeal?.hotel?.name || 'Verified Partner Hotel'}
          </h3>
          <p className="text-xs text-[#57534E] font-mono tabular-nums mt-0.5">
            All-inclusive tariff:{' '}
            <strong className="text-[#1C1917]">₹{agreedAmount.toLocaleString('en-IN')}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setVoipCallActive(!voipCallActive)}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1F6F54] hover:bg-[#185943] text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition shrink-0"
        >
          <PhoneCall className="w-3.5 h-3.5" />
          <span>Desk</span>
        </button>
      </div>

      {/* Arrival Proximity */}
      <div className="p-4 rounded-2xl bg-white border border-[#E7E0D5] space-y-2.5 shadow-xs">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-[#1C1917] flex items-center gap-1.5">
            <Navigation className="w-4 h-4 text-[#C25E3A]" />
            <span>Arrival Proximity</span>
          </span>
          <span className="font-mono tabular-nums text-[#1F6F54] font-bold">
            {guestDistanceMeters <= 150 ? 'At Lobby (<150m)' : `${guestDistanceMeters}m away`}
          </span>
        </div>
        <input
          type="range"
          min={20}
          max={1500}
          step={20}
          value={guestDistanceMeters}
          onChange={(e) => {
            const dist = Number(e.target.value);
            triggerHaptic('light');
            handleTelemetryChange(dist);
          }}
          className="w-full accent-[#C25E3A] cursor-pointer h-1.5 bg-[#F3EDE2] rounded-lg"
        />
        <p className="text-[11px] text-[#57534E]">
          Priority check-in notifies reception automatically when you arrive within 150 meters.
        </p>
      </div>

      {/* Express Check-in KYC */}
      <div className="p-4 rounded-2xl bg-white border border-[#E7E0D5] space-y-2.5 shadow-xs">
        <h4 className="text-xs font-bold text-[#1C1917] flex items-center gap-1.5">
          <UserCheck className="w-4 h-4 text-[#1F6F54]" />
          <span>Express Arrival Verification</span>
        </h4>
        {kycStatus === 'pending' && (
          <button
            type="button"
            onClick={handleRunEdgeKyc}
            className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#FAF7F2] hover:bg-[#F3EDE2] border border-[#E7E0D5] text-[#1C1917] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <Eye className="w-4 h-4 text-[#C25E3A]" />
            <span>Verify Identity Before Arrival</span>
          </button>
        )}
        {kycStatus === 'scanning' && (
          <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] text-center text-xs font-mono text-[#57534E] flex items-center justify-center gap-2">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#C25E3A]" />
            <span>Verifying arrival attestation...</span>
          </div>
        )}
        {kycStatus === 'verified' && (
          <div className="p-3 rounded-xl bg-[#1F6F54]/10 border border-[#1F6F54]/25 text-xs text-[#1F6F54] font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>Express Check-In Verified</span>
            </div>
            <span className="text-[10px] font-mono bg-white px-2 py-0.5 rounded border border-[#1F6F54]/20">
              READY
            </span>
          </div>
        )}
      </div>

      {/* Digital Lobby Pass / Room Key */}
      <div
        className={`p-5 rounded-2xl border text-center transition-all shadow-xs ${
          isCheckedIn
            ? 'bg-white border-[#1F6F54]'
            : 'bg-white border-[#E7E0D5]'
        }`}
      >
        <div className="flex items-center justify-center gap-2 mb-3">
          <QrCode className={`w-5 h-5 ${isCheckedIn ? 'text-[#1F6F54]' : 'text-[#C25E3A]'}`} />
          <span className="font-serif-display text-lg font-bold text-[#1C1917]">
            {isCheckedIn ? 'Digital Room Key Active' : 'Digital Check-In Pass'}
          </span>
        </div>

        {isCheckedIn ? (
          <div className="space-y-3">
            <div className="p-3 bg-[#FAF7F2] rounded-2xl border border-[#E7E0D5] inline-block">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(
                  confirmedBooking?.room_access_key ||
                    'INSTAY_ROOM_ACCESS_' + (confirmedBooking?.assigned_room ?? '304'),
                )}&color=1C1917&bgcolor=FAF7F2`}
                alt="Digital Room Key QR"
                className="w-32 h-32 mx-auto rounded-lg"
              />
            </div>
            <div className="flex items-center justify-center gap-2 text-xs font-mono">
              <span className="text-[#57534E]">Assigned Room:</span>
              <span className="text-lg font-bold text-[#1F6F54] bg-[#1F6F54]/10 px-3 py-0.5 rounded-lg border border-[#1F6F54]/20">
                {confirmedBooking?.assigned_room
                  ? typeof confirmedBooking.assigned_room === 'string' &&
                    confirmedBooking.assigned_room.startsWith('Room')
                    ? confirmedBooking.assigned_room
                    : `Room ${confirmedBooking.assigned_room}`
                  : 'Assigned at Desk'}
              </span>
            </div>
            <p className="text-xs text-[#57534E]">
              Present this pass at reception or your door reader for instant entry.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="inline-block px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] font-mono text-xs text-[#1C1917] font-semibold">
              PASS: {confirmedBooking?.booking_id || 'AWAITING CONFIRMATION'}
            </div>
            <p className="text-xs text-[#57534E] leading-relaxed">
              {guestDistanceMeters <= 150
                ? 'Front desk has been notified of your arrival for express key release.'
                : 'Present your pass upon arrival at the hotel reception desk.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
