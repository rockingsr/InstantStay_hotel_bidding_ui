// GuestApp.tsx — Guest Portal (mobile-first PWA/native)
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { triggerHaptic } from '@/utils/haptics';
import { API_BASE } from '@/config/api';
import { useGuestAppLogic } from './guest/useGuestAppLogic';
import GuestHeader from './guest/GuestHeader';
import GuestScreenSwitcher from './guest/GuestScreenSwitcher';
import GuestVoipOverlay from './guest/GuestVoipOverlay';
import GuestMapScreen from './guest/GuestMapScreen';
import GuestAuctionScreen from './guest/GuestAuctionScreen';
import GuestEnrouteScreen from './guest/GuestEnrouteScreen';
import { PaymentModal, OtpModal, InstallHelpModal } from './guest/GuestModals';
import type { GuestScreenType } from './guest/types';
import type { RoomTier } from '@/types/api';

// New pages — integrated into the guest portal navigation
import GuestHomeScreen from '@/pages/guest/GuestHomeScreen';
import HotelDetailPage from '@/pages/guest/HotelDetailPage';
import BookingHistoryScreen from '@/pages/guest/BookingHistoryScreen';

interface GuestAppProps {
  onBackToHub?: () => void;
}

const SCREEN_TO_PATH: Record<GuestScreenType, string> = {
  map: '/guest',
  home: '/guest/home',
  bookings: '/guest/bookings',
  auction: '/guest/auction',
  enroute: '/guest/enroute',
  hotel_detail: '/guest/home',
};

export default function GuestApp({ onBackToHub }: GuestAppProps) {
  const logic = useGuestAppLogic();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { setGuestScreen, setSelectedPropertyId } = logic;

  // Sync guestScreen when navigated via /guest/* React Router paths
  useEffect(() => {
    const path = location.pathname;
    if (!path.startsWith('/guest')) return;
    if (path === '/guest' || path === '/guest/') {
      setGuestScreen('map');
    } else if (path === '/guest/home') {
      setGuestScreen('home');
    } else if (path === '/guest/bookings') {
      setGuestScreen('bookings');
    } else if (path === '/guest/auction') {
      setGuestScreen('auction');
    } else if (path === '/guest/enroute') {
      setGuestScreen('enroute');
    } else if (path.startsWith('/guest/hotel/')) {
      const propId = decodeURIComponent(path.slice('/guest/hotel/'.length));
      if (propId) {
        setSelectedPropertyId(propId);
        setGuestScreen('hotel_detail');
      }
    }
  }, [location.pathname, setGuestScreen, setSelectedPropertyId]);

  const navigateGuestScreen = (screen: GuestScreenType, propertyId?: string) => {
    setGuestScreen(screen);
    if (screen === 'hotel_detail' && propertyId) {
      setSelectedPropertyId(propertyId);
      if (location.pathname.startsWith('/guest')) {
        navigate(`/guest/hotel/${encodeURIComponent(propertyId)}`);
      }
      return;
    }
    if (location.pathname.startsWith('/guest')) {
      navigate(SCREEN_TO_PATH[screen]);
    }
  };

  const handleLogout = (): void => {
    logout();
    if (onBackToHub) {
      onBackToHub();
    } else {
      navigate('/hub');
    }
  };

  /* ── Screen routing ──────────────────────────────────────────────────── */

  // Pre-auth discovery screens (Home, Hotel Detail)
  if (logic.guestScreen === 'home') {
    return (
      <div className="min-h-screen bg-[#07090e] text-zinc-100 flex flex-col max-w-md mx-auto">
        <GuestHeader
          onBackToHub={onBackToHub}
          isGuestLoggedIn={logic.isGuestLoggedIn}
          guestPhone={logic.guestPhone}
          showOtpModal={logic.showOtpModal}
          setShowOtpModal={logic.setShowOtpModal}
          handleTriggerInstall={logic.handleTriggerInstall}
          showInstallHelp={logic.showInstallHelp}
          setShowInstallHelp={logic.setShowInstallHelp}
          wsStatus={logic.wsStatus}
          onLogout={handleLogout}
        />
        <GuestHomeScreen
          onSelectHotel={(propertyId) => {
            navigateGuestScreen('hotel_detail', propertyId);
          }}
          onBack={() => {
            if (logic.isGuestLoggedIn) {
              navigateGuestScreen('map');
            }
          }}
        />
        <OtpModal
          showOtpModal={logic.showOtpModal}
          setShowOtpModal={logic.setShowOtpModal}
          otpStep={logic.otpStep}
          setOtpStep={logic.setOtpStep}
          guestPhone={logic.guestPhone}
          setGuestPhone={logic.setGuestPhone}
          guestOtp={logic.guestOtp}
          setGuestOtp={logic.setGuestOtp}
          handleSendGuestOtp={logic.handleSendGuestOtp}
          handleVerifyGuestOtp={logic.handleVerifyGuestOtp}
        />
        <InstallHelpModal
          showInstallHelp={logic.showInstallHelp}
          setShowInstallHelp={logic.setShowInstallHelp}
        />
      </div>
    );
  }

  // Hotel detail screen
  if (logic.guestScreen === 'hotel_detail' && logic.selectedPropertyId) {
    return (
      <div className="min-h-screen bg-[#07090e] text-zinc-100 flex flex-col max-w-md mx-auto">
        <HotelDetailPage
          propertyId={logic.selectedPropertyId}
          onBack={() => navigateGuestScreen('home')}
          onStartBid={(tier?: RoomTier) => {
            if (tier?.base_floor_paise) {
              logic.setBidPrice(Math.round(tier.base_floor_paise / 100));
            }
            navigateGuestScreen('map');
          }}
        />
        <OtpModal
          showOtpModal={logic.showOtpModal}
          setShowOtpModal={logic.setShowOtpModal}
          otpStep={logic.otpStep}
          setOtpStep={logic.setOtpStep}
          guestPhone={logic.guestPhone}
          setGuestPhone={logic.setGuestPhone}
          guestOtp={logic.guestOtp}
          setGuestOtp={logic.setGuestOtp}
          handleSendGuestOtp={logic.handleSendGuestOtp}
          handleVerifyGuestOtp={logic.handleVerifyGuestOtp}
        />
      </div>
    );
  }

  // Booking history screen
  if (logic.guestScreen === 'bookings') {
    return (
      <div className="min-h-screen bg-[#07090e] text-zinc-100 flex flex-col max-w-md mx-auto">
        <GuestHeader
          onBackToHub={onBackToHub}
          isGuestLoggedIn={logic.isGuestLoggedIn}
          guestPhone={logic.guestPhone}
          showOtpModal={logic.showOtpModal}
          setShowOtpModal={logic.setShowOtpModal}
          handleTriggerInstall={logic.handleTriggerInstall}
          showInstallHelp={logic.showInstallHelp}
          setShowInstallHelp={logic.setShowInstallHelp}
          wsStatus={logic.wsStatus}
          onLogout={handleLogout}
        />
        <BookingHistoryScreen
          onBack={() => navigateGuestScreen(logic.isGuestLoggedIn ? 'map' : 'home')}
        />
        <OtpModal
          showOtpModal={logic.showOtpModal}
          setShowOtpModal={logic.setShowOtpModal}
          otpStep={logic.otpStep}
          setOtpStep={logic.setOtpStep}
          guestPhone={logic.guestPhone}
          setGuestPhone={logic.setGuestPhone}
          guestOtp={logic.guestOtp}
          setGuestOtp={logic.setGuestOtp}
          handleSendGuestOtp={logic.handleSendGuestOtp}
          handleVerifyGuestOtp={logic.handleVerifyGuestOtp}
        />
      </div>
    );
  }

  /* ── Existing auction flow screens ───────────────────────────────────── */

  return (
    <div className="min-h-screen bg-[#07090e] text-zinc-100 flex flex-col max-w-md mx-auto shadow-2xl relative">
      <GuestHeader
        onBackToHub={onBackToHub}
        isGuestLoggedIn={logic.isGuestLoggedIn}
        guestPhone={logic.guestPhone}
        showOtpModal={logic.showOtpModal}
        setShowOtpModal={logic.setShowOtpModal}
        handleTriggerInstall={logic.handleTriggerInstall}
        showInstallHelp={logic.showInstallHelp}
        setShowInstallHelp={logic.setShowInstallHelp}
        wsStatus={logic.wsStatus}
        onLogout={handleLogout}
      />

      <GuestScreenSwitcher
        guestScreen={logic.guestScreen}
        setGuestScreen={(screen) => navigateGuestScreen(screen)}
        liveOffers={logic.liveOffers}
      />

      <GuestVoipOverlay
        voipCallActive={logic.voipCallActive}
        setVoipCallActive={logic.setVoipCallActive}
        voipMuted={logic.voipMuted}
        setVoipMuted={logic.setVoipMuted}
      />

      {logic.guestScreen === 'map' && (
        <GuestMapScreen
          userLocationLabel="Your Location"
          handleSyncGooglePlaces={logic.handleSyncGooglePlaces}
          isSyncingPlaces={logic.isSyncingPlaces}
          isZoneActive={logic.isZoneActive}
          zoneLockoutReason={logic.zoneLockoutReason}
          stayMode={logic.stayMode}
          setStayMode={logic.setStayMode}
          activeFilter={logic.activeFilter}
          setActiveFilter={logic.setActiveFilter}
          selectedHex={logic.selectedHex}
          showHotelsList={logic.showHotelsList}
          setShowHotelsList={logic.setShowHotelsList}
          hotelsList={logic.hotelsList}
          roomCount={logic.roomCount}
          setRoomCount={logic.setRoomCount}
          guestCount={logic.guestCount}
          setGuestCount={logic.setGuestCount}
          bidPrice={logic.bidPrice}
          setBidPrice={logic.setBidPrice}
          confidence={logic.confidence}
          handleBroadcastBid={logic.handleBroadcastBid}
          triggerHaptic={triggerHaptic}
        />
      )}

      {logic.guestScreen === 'auction' && (
        <GuestAuctionScreen
          bidPrice={logic.bidPrice}
          setBidPrice={logic.setBidPrice}
          selectedHex={logic.selectedHex}
          auctionTimeLeft={logic.auctionTimeLeft}
          liveOffers={logic.liveOffers}
          recounterSentMap={logic.recounterSentMap}
          recounterOpenForId={logic.recounterOpenForId}
          setRecounterOpenForId={logic.setRecounterOpenForId}
          recounterPrice={logic.recounterPrice}
          setRecounterPrice={logic.setRecounterPrice}
          handleInitiatePayment={logic.handleInitiatePayment}
          handleSendRecounter={logic.handleSendRecounter}
          isProcessingPayment={logic.isProcessingPayment}
        />
      )}

      {logic.guestScreen === 'enroute' && (
        <GuestEnrouteScreen
          confirmedBooking={logic.confirmedBooking}
          lockedDeal={logic.lockedDeal}
          bidPrice={logic.bidPrice}
          voipCallActive={logic.voipCallActive}
          setVoipCallActive={logic.setVoipCallActive}
          guestDistanceMeters={logic.guestDistanceMeters}
          handleTelemetryChange={logic.handleTelemetryChange}
          kycStatus={logic.kycStatus}
          handleRunEdgeKyc={logic.handleRunEdgeKyc}
          isCheckedIn={logic.isCheckedIn}
          triggerHaptic={triggerHaptic}
        />
      )}

      <PaymentModal
        paymentOrder={logic.paymentOrder}
        paymentTtlSeconds={logic.paymentTtlSeconds}
        paymentModalOpen={logic.paymentModalOpen}
        setPaymentModalOpen={logic.setPaymentModalOpen}
        paymentQrDataUrl={logic.effectiveQrUrl}
        b2bGstEnabled={logic.b2bGstEnabled}
        setB2bGstEnabled={logic.setB2bGstEnabled}
        b2bCompanyName={logic.b2bCompanyName}
        setB2bCompanyName={logic.setB2bCompanyName}
        b2bGstin={logic.b2bGstin}
        setB2bGstin={logic.setB2bGstin}
        paymentError={logic.paymentError}
        isProcessingPayment={logic.isProcessingPayment}
        setIsProcessingPayment={logic.setIsProcessingPayment}
        handleCheckPaymentStatus={logic.handleCheckPaymentStatus}
        copiedVpa={logic.copiedVpa}
        setCopiedVpa={logic.setCopiedVpa}
        setPaymentError={logic.setPaymentError}
        razorpayOrderId={logic.razorpayOrderId}
        amountPaise={logic.razorpayAmountPaise}
        bookingId={logic.paymentOrder?.booking_id}
        useRazorpayCheckout={logic.useRazorpayCheckout}
        onPaymentComplete={logic.handlePaymentComplete}
        guestToken={logic.guestToken}
        API_BASE={API_BASE}
      />

      <OtpModal
        showOtpModal={logic.showOtpModal}
        setShowOtpModal={logic.setShowOtpModal}
        otpStep={logic.otpStep}
        setOtpStep={logic.setOtpStep}
        guestPhone={logic.guestPhone}
        setGuestPhone={logic.setGuestPhone}
        guestOtp={logic.guestOtp}
        setGuestOtp={logic.setGuestOtp}
        handleSendGuestOtp={logic.handleSendGuestOtp}
        handleVerifyGuestOtp={logic.handleVerifyGuestOtp}
      />

      <InstallHelpModal
        showInstallHelp={logic.showInstallHelp}
        setShowInstallHelp={logic.setShowInstallHelp}
      />
    </div>
  );
}
