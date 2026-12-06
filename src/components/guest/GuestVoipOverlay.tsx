// GuestVoipOverlay.tsx — VoIP call overlay bar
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
    <div className="mx-3 mt-2 p-2.5 rounded-2xl bg-emerald-950/95 border border-emerald-400/50 shadow-xl flex items-center justify-between z-30">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-400 flex items-center justify-center animate-pulse">
          <PhoneCall className="w-4 h-4 text-emerald-300" />
        </div>
        <div>
          <span className="text-xs font-bold text-white block">Front Desk • VoIP</span>
          <span className="text-[10px] font-mono text-emerald-300">WebRTC Encrypted</span>
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setVoipMuted(!voipMuted)}
          className={`p-2 rounded-full ${voipMuted ? 'bg-amber-500 text-black' : 'bg-zinc-900 text-zinc-200'}`}
        >
          {voipMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
        </button>
        <button
          type="button"
          onClick={() => setVoipCallActive(false)}
          className="p-2 rounded-full bg-rose-600 text-white"
        >
          <PhoneOff className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
