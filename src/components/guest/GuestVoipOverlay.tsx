// GuestVoipOverlay.tsx — VoIP call overlay bar (Warm Luxury Light Theme)
import { PhoneCall, Mic, MicOff, PhoneOff } from 'lucide-react';

interface GuestVoipOverlayProps {
  voipCallActive: boolean;
  voipMuted: boolean;
  setVoipMuted: (muted: boolean) => void;
  setVoipCallActive: (active: boolean) => void;
}

export default function GuestVoipOverlay({
  voipCallActive,
  voipMuted,
  setVoipMuted,
  setVoipCallActive,
}: GuestVoipOverlayProps) {
  if (!voipCallActive) return null;

  return (
    <div className="mx-3.5 mt-2.5 p-3 rounded-2xl bg-[#1F6F54] text-white shadow-md flex items-center justify-between z-30">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center">
          <PhoneCall className="w-4 h-4 text-white" />
        </div>
        <div>
          <span className="text-xs font-bold block">Front Desk · VoIP</span>
          <span className="text-[10px] font-mono text-white/80">Encrypted Call Active</span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setVoipMuted(!voipMuted)}
          className={`w-9 h-9 rounded-full flex items-center justify-center transition ${
            voipMuted ? 'bg-[#B45309] text-white' : 'bg-white/15 text-white hover:bg-white/25'
          }`}
          title={voipMuted ? 'Unmute' : 'Mute'}
        >
          {voipMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => setVoipCallActive(false)}
          className="w-9 h-9 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center transition"
          title="End Call"
        >
          <PhoneOff className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
