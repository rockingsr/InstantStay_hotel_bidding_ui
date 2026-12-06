// PartnerHeader.tsx
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Volume2, VolumeX, ArrowLeft, Smartphone, PlusCircle } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

interface PropertyOption {
  property_id: string;
  name: string;
}

interface AutopilotConfig {
  enabled: boolean;
  baseAcceptFloor: number;
  baseCounterFloor: number;
  absoluteMinFloor: number;
  allowTierUpgrade: boolean;
  defaultPerk: string;
}

interface PartnerHeaderProps {
  onBackToHub?: () => void;
  allProperties: PropertyOption[];
  propertyId: string;
  setPropertyId: (id: string) => void;
  propertyName: string;
  activeClerk: string;
  userRole: string;
  wsConnected: boolean;
  audioChime: boolean;
  setAudioChime: (v: boolean) => void;
  autopilot: AutopilotConfig;
  handleSaveAutopilot: (next: AutopilotConfig) => void;
  showPinModal?: boolean;
  setShowPinModal: (v: boolean) => void;
  onLogout?: () => void;
}

export default function PartnerHeader({
  onBackToHub,
  allProperties,
  propertyId,
  setPropertyId,
  propertyName,
  activeClerk,
  userRole,
  wsConnected,
  audioChime,
  setAudioChime,
  autopilot,
  handleSaveAutopilot,
  setShowPinModal,
  onLogout,
}: PartnerHeaderProps) {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const handleLogoutClick = () => {
    if (onLogout) {
      onLogout();
    } else {
      logout();
      navigate('/hub');
    }
  };

  return (
    <header className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-zinc-800 pb-5 mb-4 gap-4">
      <div>
        <div className="flex items-center gap-3">
          <Link
            to="/hub"
            onClick={(e) => {
              if (onBackToHub) {
                e.preventDefault();
                onBackToHub();
              }
            }}
            className="text-xs font-mono text-zinc-400 hover:text-white px-2.5 py-1 rounded-lg bg-zinc-800 flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Launchpad
          </Link>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-400/40 flex items-center justify-center text-sky-400">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">{propertyName}</h1>

              {/* Property Selector Dropdown */}
              {allProperties.length > 0 && (
                <select
                  value={propertyId}
                  onChange={(e) => setPropertyId(e.target.value)}
                  className="bg-zinc-900 border border-zinc-700 text-xs font-mono text-[#a3e635] px-2 py-1 rounded-lg outline-none"
                >
                  {allProperties.map((p) => (
                    <option key={p.property_id} value={p.property_id}>
                      {p.name} ({p.property_id})
                    </option>
                  ))}
                </select>
              )}
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Front-Desk Live Trading Desk • Real-Time Order Book &amp; PMS Channel Switch
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <Link
          to="/partner-mobile/home"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-300 text-xs font-mono hover:text-white hover:border-sky-400/50 transition"
          title="Open Partner Mobile View"
        >
          <Smartphone className="w-3.5 h-3.5 text-sky-400" />
          <span>Mobile</span>
        </Link>

        <Link
          to="/partner/onboard"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-300 text-xs font-mono hover:text-white hover:border-emerald-400/50 transition"
          title="Onboard New Property"
        >
          <PlusCircle className="w-3.5 h-3.5 text-emerald-400" />
          <span>Onboard</span>
        </Link>

        {/* Sign Out Button */}
        <button
          type="button"
          onClick={handleLogoutClick}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-red-950/80 border border-red-700/50 text-red-300 text-xs font-bold hover:bg-red-900/80 active:scale-95 transition cursor-pointer"
          title="Sign Out"
        >
          <span>Sign Out</span>
        </button>

        {/* Clerk / Role Badge */}
        <button
          type="button"
          onClick={() => setShowPinModal(true)}
          className="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 px-3 py-1.5 rounded-xl text-xs font-mono transition-colors"
          title="Click to Switch Clerk PIN"
        >
          <span className="w-2 h-2 rounded-full bg-sky-400" />
          <span className="text-zinc-200">{activeClerk}</span>
          <span className="text-[10px] bg-zinc-800 text-zinc-400 px-1.5 py-0.5 rounded ml-1">
            {userRole === 'hotel_owner' ? 'Owner PIN' : 'Shift PIN'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setAudioChime(!audioChime)}
          className={`p-2 rounded-xl text-xs font-mono border transition-all ${
            audioChime
              ? 'bg-zinc-900 text-[#a3e635] border-[#a3e635]/40'
              : 'bg-zinc-900 text-zinc-500 border-zinc-800'
          }`}
          title="Toggle Audio Bid Chime"
        >
          {audioChime ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 px-3 py-1.5 rounded-xl text-xs font-mono">
          <span className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-emerald-400 animate-ping' : 'bg-red-400'}`} />
          <span className={wsConnected ? 'text-emerald-400' : 'text-red-400'}>
            {wsConnected ? 'Radar Connected' : 'Reconnecting...'}
          </span>
        </div>

        <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 px-3 py-1.5 rounded-xl">
          <span className="text-xs text-zinc-400 font-mono">Auto-Pilot:</span>
          <button
            type="button"
            onClick={() => handleSaveAutopilot({ ...autopilot, enabled: !autopilot.enabled })}
            className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
              autopilot.enabled ? 'bg-[#a3e635]' : 'bg-zinc-700'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-black shadow ring-0 transition duration-200 ease-in-out ${
                autopilot.enabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>
    </header>
  );
}
