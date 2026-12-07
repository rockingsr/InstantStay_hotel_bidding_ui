// PartnerConsole.tsx — Partner Front-Desk Trading Console (Warm Luxury Hospitality Light Theme)
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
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
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] font-sans p-4 sm:p-6 flex flex-col">
      <div className="max-w-7xl w-full mx-auto flex-1 flex flex-col">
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

        {/* Real-time Admin Pause / Reactivation Banner (PROPERTY_STATUS_CHANGED) */}
        {logic.propertyStatusBanner && (
          <div
            className={`mb-4 px-4 py-3.5 rounded-2xl border flex items-start justify-between gap-3 shadow-xs ${
              logic.propertyStatusBanner.isActive
                ? 'bg-[#1F6F54]/10 border-[#1F6F54]/25 text-[#1F6F54]'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {logic.propertyStatusBanner.isActive ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider">
                  {logic.propertyStatusBanner.isActive
                    ? 'Property Reactivated by Super Admin'
                    : 'Property Paused by Super Admin'}
                </p>
                <p className="text-xs mt-0.5">{logic.propertyStatusBanner.reason}</p>
              </div>
            </div>
            {logic.propertyStatusBanner.isActive && (
              <button
                type="button"
                onClick={() => logic.setPropertyStatusBanner(null)}
                className="opacity-70 hover:opacity-100"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        <PartnerOperationalStrip
          isArmed={logic.isArmed}
          handleArmKiosk={logic.handleArmKiosk}
          roomInventory={logic.roomInventory}
          handleQuickAdjust={logic.handleQuickAdjust}
          allotmentConfirmed={logic.allotmentConfirmed}
          confirmingAllotment={logic.confirmingAllotment}
          handleConfirmAllotment={logic.handleConfirmAllotment}
          showPinModal={logic.showPinModal}
          setShowPinModal={logic.setShowPinModal}
        />

        {/* Toast Notification Banner */}
        {logic.notification && (
          <div
            className={`mb-5 px-4 py-3 rounded-xl border flex items-center justify-between text-xs font-medium shadow-xs ${
              logic.notification.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : logic.notification.type === 'info'
                ? 'bg-amber-50 border-amber-200 text-[#B45309]'
                : 'bg-[#1F6F54]/10 border-[#1F6F54]/25 text-[#1F6F54]'
            }`}
          >
            <span>{logic.notification.message}</span>
            <button
              type="button"
              onClick={() => logic.setNotification(null)}
              className="opacity-70 hover:opacity-100 ml-3"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <PartnerOrderBook
            activeTab={logic.activeTab}
            setActiveTab={logic.setActiveTab}
            bids={logic.bids}
            setBids={logic.setBids}
            propertyId={logic.propertyId}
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
            setAutopilot={logic.setAutopilot}
            handleSaveAutopilot={logic.handleSaveAutopilot}
          />
        </div>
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
