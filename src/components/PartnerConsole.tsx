// PartnerConsole.tsx — Partner desk dispatch console
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { usePartnerAppLogic } from '@/components/usePartnerAppLogic';
import PartnerHeader from '@/components/PartnerHeader';
import PartnerOperationalStrip from '@/components/PartnerOperationalStrip';
import PartnerOrderBook from '@/components/PartnerOrderBook';
import PartnerRightColumn from '@/components/PartnerRightColumn';
import PartnerPinModal from '@/components/PartnerPinModal';

export interface PartnerConsoleProps {
  onBackToHub?: () => void;
}

export default function PartnerConsole({ onBackToHub }: PartnerConsoleProps) {
  const logic = usePartnerAppLogic();
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = (): void => {
    logout();
    if (onBackToHub) {
      onBackToHub();
    } else {
      navigate('/hub');
    }
  };

  return (
    <div className="min-h-screen bg-[#07090e] text-zinc-100 font-sans p-4 sm:p-6 flex flex-col">
      <PartnerHeader
        onBackToHub={onBackToHub}
        allProperties={logic.allProperties}
        propertyId={logic.propertyId}
        setPropertyId={logic.setPropertyId}
        propertyName={logic.propertyName}
        activeClerk={logic.activeClerk}
        userRole={logic.userRole}
        wsConnected={logic.wsConnected}
        audioChime={logic.audioChime}
        setAudioChime={logic.setAudioChime}
        autopilot={logic.autopilot}
        handleSaveAutopilot={logic.handleSaveAutopilot}
        showPinModal={logic.showPinModal}
        setShowPinModal={logic.setShowPinModal}
        onLogout={handleLogout}
      />

      <PartnerOperationalStrip
        isArmed={logic.isArmed}
        handleArmKiosk={logic.handleArmKiosk}
        roomInventory={logic.roomInventory}
        handleQuickAdjust={logic.handleQuickAdjust}
        showPinModal={logic.showPinModal}
        setShowPinModal={logic.setShowPinModal}
      />

      {/* Toast Notification Banner */}
      {logic.notification && (
        <div className={`mb-6 p-3.5 rounded-xl border flex items-center justify-between text-xs font-mono font-bold animate-in fade-in ${
          logic.notification.type === 'error'
            ? 'bg-red-950/80 border-red-800 text-red-200'
            : logic.notification.type === 'info'
            ? 'bg-sky-950/80 border-sky-800 text-sky-200'
            : 'bg-emerald-950/80 border-emerald-800 text-emerald-200'
        }`}>
          <span>{logic.notification.message}</span>
          <button type="button" onClick={() => logic.setNotification(null)} className="text-zinc-400 hover:text-white">x</button>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <PartnerOrderBook
          activeTab={logic.activeTab}
          setActiveTab={logic.setActiveTab}
          bids={logic.bids}
          otaConflicts={logic.otaConflicts}
          autopilot={logic.autopilot}
          selectedBidForCounter={logic.selectedBidForCounter}
          setSelectedBidForCounter={logic.setSelectedBidForCounter}
          handleAction={logic.handleAction}
          handleSendCounterOffer={logic.handleSendCounterOffer}
        />

        <PartnerRightColumn
          occupancy={logic.occupancy}
          autopilot={logic.autopilot}
          handleSaveAutopilot={logic.handleSaveAutopilot}
        />
      </div>

      <PartnerPinModal
        showPinModal={logic.showPinModal}
        setShowPinModal={logic.setShowPinModal}
        pinInput={logic.pinInput}
        setPinInput={logic.setPinInput}
        propertyId={logic.propertyId}
        activeClerk={logic.activeClerk}
        handleLoginPin={logic.handleLoginPin}
      />
    </div>
  );
}
