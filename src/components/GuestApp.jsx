// GuestApp.jsx
import React from 'react';
import { triggerHaptic } from '../utils/haptics';
import { useGuestAppLogic } from './guest/useGuestAppLogic';
import GuestHeader from './guest/GuestHeader';
import GuestScreenSwitcher from './guest/GuestScreenSwitcher';
import GuestVoipOverlay from './guest/GuestVoipOverlay';
import GuestMapScreen from './guest/GuestMapScreen';
import GuestAuctionScreen from './guest/GuestAuctionScreen';
import GuestEnrouteScreen from './guest/GuestEnrouteScreen';
import { PaymentModal, OtpModal, InstallHelpModal } from './guest/GuestModals';

export default function GuestApp({ onBackToHub = null }) {
  const logic = useGuestAppLogic();

  const handleLogout = () => {
    sessionStorage.removeItem('instay_guest_token');
    if (onBackToHub) onBackToHub();
  };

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
        setGuestScreen={logic.setGuestScreen}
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
        // Razorpay Checkout props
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
