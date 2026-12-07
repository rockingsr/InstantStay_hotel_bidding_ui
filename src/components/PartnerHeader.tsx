// PartnerHeader.tsx — Front-Desk Header (Warm Luxury Hospitality Light Theme)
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
    <header className="flex flex-col lg:flex-row justify-between items-start lg:items-center border-b border-[#E7E0D5] pb-5 mb-5 gap-4">
      <div className="flex items-center gap-3 flex-wrap">
        <Link
          to="/hub"
          onClick={(e) => {
            if (onBackToHub) {
              e.preventDefault();
              onBackToHub();
            }
          }}
          className="text-xs font-medium text-[#57534E] hover:text-[#1C1917] px-3 py-2 rounded-xl bg-white border border-[#E7E0D5] inline-flex items-center gap-1.5 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Launchpad
        </Link>
        <div className="w-10 h-10 rounded-2xl bg-[#C25E3A]/10 border border-[#C25E3A]/25 flex items-center justify-center text-[#C25E3A] shrink-0">
          <Building2 className="w-5 h-5" />
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-serif text-xl sm:text-2xl font-semibold tracking-tight text-[#1C1917]">
              {propertyName}
            </h1>

            {allProperties.length > 0 && (
              <select
                value={propertyId}
                onChange={(e) => setPropertyId(e.target.value)}
                className="bg-white border border-[#E7E0D5] text-xs font-medium text-[#1C1917] px-2.5 py-1.5 rounded-xl outline-none focus:border-[#C25E3A]"
              >
                {allProperties.map((p) => (
                  <option key={p.property_id} value={p.property_id}>
                    {p.name} ({p.property_id})
                  </option>
                ))}
              </select>
            )}
          </div>
          <p className="text-xs text-[#57534E] mt-0.5">
            Front-Desk Live Trading Desk • Real-Time Order Book &amp; Yield Controls
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Link
          to="/partner-mobile/home"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#E7E0D5] text-[#1C1917] text-xs font-medium hover:border-[#C25E3A] transition"
          title="Open Partner Mobile View"
        >
          <Smartphone className="w-3.5 h-3.5 text-[#C25E3A]" />
          <span>Mobile</span>
        </Link>

        <Link
          to="/partner/onboard"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#E7E0D5] text-[#1C1917] text-xs font-medium hover:border-[#1F6F54] transition"
          title="Onboard New Property"
        >
          <PlusCircle className="w-3.5 h-3.5 text-[#1F6F54]" />
          <span>Onboard</span>
        </Link>

        <button
          type="button"
          onClick={() => setShowPinModal(true)}
          className="flex items-center gap-1.5 bg-white hover:border-[#C25E3A] border border-[#E7E0D5] px-3 py-2 rounded-xl text-xs font-medium text-[#1C1917] transition"
          title="Switch Clerk PIN"
        >
          <span className="w-2 h-2 rounded-full bg-[#1F6F54]" />
          <span>{activeClerk}</span>
          <span className="text-[10px] bg-[#FAF7F2] border border-[#E7E0D5] text-[#57534E] px-1.5 py-0.5 rounded font-mono">
            {userRole === 'hotel_owner' ? 'Owner' : 'Shift'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setAudioChime(!audioChime)}
          className={`p-2 rounded-xl border transition ${
            audioChime
              ? 'bg-[#C25E3A]/10 text-[#C25E3A] border-[#C25E3A]/30'
              : 'bg-white text-[#78716C] border-[#E7E0D5]'
          }`}
          title="Toggle Audio Bid Chime"
        >
          {audioChime ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        <div className="flex items-center gap-1.5 bg-white border border-[#E7E0D5] px-3 py-2 rounded-xl text-xs font-medium">
          <span
            className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-[#1F6F54]' : 'bg-[#B45309]'}`}
          />
          <span className={wsConnected ? 'text-[#1F6F54]' : 'text-[#B45309]'}>
            {wsConnected ? 'Live' : 'Connecting'}
          </span>
        </div>

        <div className="flex items-center gap-2 bg-white border border-[#E7E0D5] px-3 py-1.5 rounded-xl">
          <span className="text-xs text-[#57534E] font-medium">Auto-Pilot</span>
          <button
            type="button"
            onClick={() => handleSaveAutopilot({ ...autopilot, enabled: !autopilot.enabled })}
            className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
              autopilot.enabled ? 'bg-[#1F6F54]' : 'bg-[#D6CEC2]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                autopilot.enabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <button
          type="button"
          onClick={handleLogoutClick}
          className="inline-flex items-center px-3 py-2 rounded-xl bg-white border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 transition"
        >
          Sign Out
        </button>
      </div>
    </header>
  );
}
