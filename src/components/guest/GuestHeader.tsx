// GuestHeader.tsx — Guest Portal header (login state, install, WS status)
import { Link } from 'react-router-dom';
import { UserCheck, Download, ArrowLeft } from 'lucide-react';

interface GuestHeaderProps {
  onBackToHub?: () => void;
  isGuestLoggedIn: boolean;
  guestPhone: string;
  showOtpModal: boolean;
  setShowOtpModal: (v: boolean) => void;
  handleTriggerInstall: () => Promise<void>;
  showInstallHelp: boolean;
  setShowInstallHelp: (v: boolean) => void;
  wsStatus: 'connecting' | 'connected' | 'disconnected' | 'offline';
  onLogout: () => void;
}

export default function GuestHeader({
  onBackToHub,
  isGuestLoggedIn,
  guestPhone,
  showOtpModal: _showOtpModal,
  setShowOtpModal: _setShowOtpModal,
  handleTriggerInstall,
  showInstallHelp: _showInstallHelp,
  setShowInstallHelp: _setShowInstallHelp,
  wsStatus,
  onLogout,
}: GuestHeaderProps) {
  return (
    <header className="sticky top-0 z-40 bg-[#0d1017]/95 backdrop-blur-md border-b border-zinc-800 px-4 py-2 flex items-center justify-between">
      <div className="flex items-center gap-2">
        {onBackToHub && (
          <Link
            to="/hub"
            onClick={(e) => {
              e.preventDefault();
              onBackToHub();
            }}
            className="p-1 rounded-lg bg-zinc-800 text-zinc-300 hover:text-white mr-1"
            title="Back to Hub"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
        )}
        <div className="w-7 h-7 rounded-lg bg-[#a3e635] flex items-center justify-center text-black font-black text-sm">
          in
        </div>
        <span className="font-bold text-white text-sm">InStay Mobile</span>
      </div>

      <div className="flex items-center gap-1.5 text-[10px] font-mono">
        {isGuestLoggedIn ? (
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-950/80 border border-red-700/50 text-red-300 text-[10px] font-bold hover:bg-red-900/80 active:scale-95 transition cursor-pointer"
            title="Sign Out"
          >
            <UserCheck className="w-3 h-3 text-red-400" />
            <span>{guestPhone.slice(-10)} · Sign Out</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => _setShowOtpModal(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-700 text-zinc-200 text-[10px] font-bold hover:border-[#a3e635] active:scale-95 transition cursor-pointer"
            title="Guest Phone Login"
          >
            <UserCheck className="w-3 h-3 text-[#a3e635]" />
            <span>Sign In</span>
          </button>
        )}

        <button
          type="button"
          id="install-app-btn"
          onClick={handleTriggerInstall}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#a3e635]/15 border border-[#a3e635]/40 text-[#a3e635] text-[10px] font-bold hover:bg-[#a3e635]/25 active:scale-95 transition cursor-pointer"
          title="Install InStay Mobile App"
        >
          <Download className="w-3 h-3" />
          <span>App</span>
        </button>

        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${
          wsStatus === 'connected'
            ? 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300'
            : 'bg-zinc-900 border-zinc-700 text-zinc-400'
        }`}>
          <span className={`w-1.5 h-1.5 rounded-full ${wsStatus === 'connected' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
          <span>{wsStatus === 'connected' ? 'LIVE' : 'OFFLINE'}</span>
        </span>
      </div>
    </header>
  );
}
