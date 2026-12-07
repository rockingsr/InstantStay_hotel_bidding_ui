// GuestHeader.tsx — Guest Portal header (Warm Luxury Hospitality Light Theme)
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
  setShowOtpModal,
  handleTriggerInstall,
  showInstallHelp: _showInstallHelp,
  setShowInstallHelp: _setShowInstallHelp,
  wsStatus,
  onLogout,
}: GuestHeaderProps) {
  return (
    <header className="sticky top-0 z-40 safe-top bg-white/95 backdrop-blur-md border-b border-[#E7E0D5] px-4 py-2.5 flex items-center justify-between">
      <div className="flex items-center gap-2.5">
        {onBackToHub && (
          <Link
            to="/hub"
            onClick={(e) => {
              e.preventDefault();
              onBackToHub();
            }}
            className="w-9 h-9 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] text-[#57534E] hover:text-[#1C1917] flex items-center justify-center transition"
            title="Back to Hub"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
        )}
        <div className="w-8 h-8 rounded-xl bg-[#C25E3A] flex items-center justify-center text-white font-serif-display font-bold text-base shadow-xs">
          In
        </div>
        <span className="font-serif-display font-bold text-[#1C1917] text-lg tracking-tight">
          InStay
        </span>
      </div>

      <div className="flex items-center gap-2 text-xs">
        {isGuestLoggedIn ? (
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] text-[#57534E] hover:text-[#1C1917] text-[11px] font-semibold transition cursor-pointer"
            title="Sign Out"
          >
            <UserCheck className="w-3.5 h-3.5 text-[#1F6F54]" />
            <span>{guestPhone ? `${guestPhone.slice(-4)} · ` : ''}Sign Out</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowOtpModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#C25E3A] text-white text-[11px] font-semibold hover:bg-[#A64B2A] transition cursor-pointer"
            title="Guest Phone Login"
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Sign In</span>
          </button>
        )}

        <button
          type="button"
          id="install-app-btn"
          onClick={handleTriggerInstall}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] text-[#1C1917] text-[11px] font-semibold hover:bg-[#F3EDE2] transition cursor-pointer"
          title="Install InStay Mobile App"
        >
          <Download className="w-3.5 h-3.5 text-[#C25E3A]" />
          <span>App</span>
        </button>

        <span
          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
            wsStatus === 'connected' ? 'bg-[#1F6F54]' : 'bg-[#B45309]'
          }`}
          title={wsStatus === 'connected' ? 'Real-time offers connected' : 'Connecting...'}
        />
      </div>
    </header>
  );
}
