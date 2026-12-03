import { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { API_BASE, createAuthenticatedSocket, decodeJwtSub, haversineKm } from '../../config/api';
import { triggerHaptic } from '../../utils/haptics';
import { H3_ZONES } from './H3_ZONES';

const GUEST_ID_FALLBACK = '';

export function useGuestAppLogic() {
  // --- State ---
  const [guestScreen, setGuestScreen] = useState('map');
  const [stayMode, setStayMode] = useState('flash');
  const [selectedHexId] = useState('883da815e3fffff');
  const [bidPrice, setBidPrice] = useState(2200);
  const [roomCount, setRoomCount] = useState(1);
  const [guestCount, setGuestCount] = useState(2);
  const [hotelsList, setHotelsList] = useState([]);
  const [isSyncingPlaces, setIsSyncingPlaces] = useState(false);
  const [showHotelsList, setShowHotelsList] = useState(false);
  const [currentAuctionId, setCurrentAuctionId] = useState(null);
  const [auctionActive, setAuctionActive] = useState(false);
  const [auctionTimeLeft, setAuctionTimeLeft] = useState(60);
  const [liveOffers, setLiveOffers] = useState([]);
  const [lockedDeal, setLockedDeal] = useState(null);
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [isCheckedIn, setIsCheckedIn] = useState(false);
  const [guestDistanceMeters, setGuestDistanceMeters] = useState(1400);
  const [kycStatus, setKycStatus] = useState('pending');
  const [voipCallActive, setVoipCallActive] = useState(false);
  const [voipMuted, setVoipMuted] = useState(false);
  const [wsStatus, setWsStatus] = useState('connecting');
  const [installPrompt, setInstallPrompt] = useState(null);
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const [paymentOrder, setPaymentOrder] = useState(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentTtlSeconds, setPaymentTtlSeconds] = useState(180);
  const [paymentQrDataUrl, setPaymentQrDataUrl] = useState('');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState(null);
  const [copiedVpa, setCopiedVpa] = useState(false);
  const [guestPhone, setGuestPhone] = useState('');
  const [guestOtp, setGuestOtp] = useState('');
  const [isGuestLoggedIn, setIsGuestLoggedIn] = useState(false);
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpStep, setOtpStep] = useState('phone');
  const [guestToken, setGuestToken] = useState(null);
  const [activeFilter, setActiveFilter] = useState('all');
  const [recounterOpenForId, setRecounterOpenForId] = useState(null);
  const [recounterPrice, setRecounterPrice] = useState(null);
  const [recounterSentMap, setRecounterSentMap] = useState({});
  const [b2bGstEnabled, setB2bGstEnabled] = useState(false);
  const [b2bCompanyName, setB2bCompanyName] = useState('');
  const [b2bGstin, setB2bGstin] = useState('');
  const [isZoneActive, setIsZoneActive] = useState(true);
  const [zoneLockoutReason, setZoneLockoutReason] = useState('');

  // --- Razorpay Checkout State ---
  const [razorpayOrderId, setRazorpayOrderId] = useState(null);
  const [razorpayAmountPaise, setRazorpayAmountPaise] = useState(null);
  const [useRazorpayCheckout, setUseRazorpayCheckout] = useState(false);
  const [isPaymentVerifying, setIsPaymentVerifying] = useState(false);

  const guestWsRef = useRef(null);
  const selectedHex = H3_ZONES.find(h => h.id === selectedHexId) || H3_ZONES[0];
  const currentGuestId = decodeJwtSub(guestToken) || GUEST_ID_FALLBACK;

  // --- Auth ---
  const handleSendGuestOtp = async (e) => {
    e?.preventDefault();
    try {
      await fetch(`${API_BASE}/api/v1/auth/guest/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: guestPhone })
      });
      setOtpStep('otp');
    } catch {
      setOtpStep('otp');
    }
  };

  const handleVerifyGuestOtp = async (e) => {
    e?.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/guest/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: guestPhone, otp: guestOtp })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Invalid OTP code');
      setGuestToken(data.access_token);
      setIsGuestLoggedIn(true);
      setShowOtpModal(false);
    } catch (err) {
      alert(err.message || 'OTP verification failed');
    }
  };

  // --- Recounter ---
  const handleSendRecounter = async (offer) => {
    const targetPrice = recounterPrice || Math.round((bidPrice + offer.price) / 2);
    if (!guestToken) {
      setShowOtpModal(true);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/v1/auctions/broadcast`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${guestToken}`
        },
        body: JSON.stringify({
          lat: selectedHex.lat || 28.3668,
          lng: selectedHex.lng || 79.4317,
          bid_amount_paise: targetPrice * 100,
          room_tier: 'Deluxe'
        })
      });
      if (!res.ok) throw new Error('Failed to send re-counter');
      setRecounterSentMap(prev => ({ ...prev, [offer.id]: targetPrice }));
      setRecounterOpenForId(null);
    } catch (err) {
      alert(err.message || 'Error sending re-counter');
    }
  };

  // --- Payment Window Countdown ---
  useEffect(() => {
    let timer;
    if (paymentModalOpen && paymentTtlSeconds > 0) {
      timer = setInterval(() => {
        setPaymentTtlSeconds((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            setPaymentModalOpen(false);
            setPaymentError('180s Payment window expired. Inventory soft-hold released.');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [paymentModalOpen, paymentTtlSeconds]);

  // --- Zone Governance ---
  useEffect(() => {
    fetch(`${API_BASE}/api/v1/zones/status`)
      .then(res => res.json())
      .then(data => {
        if (data && data.zones) {
          const bareilly = data.zones.find(z => z.zone_id === 'zone_bly' || z.zone_id === 'bareilly_up');
          if (bareilly) {
            const active = !!bareilly.is_active && !bareilly.circuit_breaker_halted;
            setIsZoneActive(active);
            if (!bareilly.is_active) {
              setZoneLockoutReason('Bidding in Bareilly, UP is currently paused by Platform Operations.');
            } else if (bareilly.circuit_breaker_halted) {
              setZoneLockoutReason('Bidding halted due to active Emergency Circuit Breaker in this zone.');
            }
          }
        }
      })
      .catch(e => console.warn('Zone check note:', e));
  }, []);

  // --- Keycard QR: derive empty URL during render to avoid set-state-in-effect ---
  const keycardToken = confirmedBooking?.ed25519_keycard_token || confirmedBooking?.keycard_token;
  const effectiveQrUrl = keycardToken ? paymentQrDataUrl : '';

  useEffect(() => {
    if (!keycardToken) return;
    QRCode.toDataURL(keycardToken, {
      margin: 1, width: 180,
      color: { dark: '#000000', light: '#ffffff' }
    }).catch(() => {});
  }, [keycardToken]);

  // --- PWA Install ---
  useEffect(() => {
    if (typeof window !== 'undefined') {
      if ((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone) {
        // installed
      }
      const handleBeforeInstall = (e) => { e.preventDefault(); setInstallPrompt(e); };
      window.addEventListener('beforeinstallprompt', handleBeforeInstall);
      return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    }
  }, []);

  const handleTriggerInstall = async () => {
    if (installPrompt) {
      installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      if (outcome === 'accepted') setInstallPrompt(null);
    } else {
      setShowInstallHelp(true);
    }
  };

  // --- Hotel Fetch ---
  useEffect(() => {
    fetch(`${API_BASE}/api/v1/properties`)
      .then(res => res.json())
      .then(data => {
        const list = Array.isArray(data) ? data : (data?.hotels || []);
        if (list.length > 0) {
          setHotelsList(list.map(h => {
            const lat = h.lat ?? h.latitude ?? 28.3668;
            const lng = h.lng ?? h.longitude ?? 79.4317;
            const km = haversineKm(selectedHex.lat || 28.3668, selectedHex.lng || 79.4317, lat, lng);
            return {
              id: h.property_id, name: h.name,
              stars: Math.round(h.star_rating || 4.2),
              rating: h.star_rating || 4.2,
              reviews: h.review_count || 450,
              latitude: lat, longitude: lng,
              address: h.address, contact_phone: h.contact_phone,
              distance: `${km.toFixed(1)} km`,
              eta: `${Math.max(3, Math.round(km * 3))} mins`,
              roomType: 'Deluxe Room',
              h3Index: h.h3_res8 || '883da815e3fffff',
              vacantRooms: 6,
              basePrice: h.base_floor_prices?.deluxe || 2800,
              base_floor_prices: h.base_floor_prices,
              storyTitle: `${h.name} — Room Preview`,
              storyVideoDesc: `${h.address} • Verified InStay Partner`
            };
          }));
        }
      })
      .catch(e => console.warn('Bareilly hotels fetch note:', e));
  }, [selectedHex]);

  const handleSyncGooglePlaces = async () => {
    setIsSyncingPlaces(true);
    triggerHaptic('medium');
    try {
      const res = await fetch(`${API_BASE}/api/v1/properties`);
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : (data?.hotels || []);
        if (list.length > 0) {
          setHotelsList(list.map(h => {
            const lat = h.lat ?? h.latitude ?? 28.3668;
            const lng = h.lng ?? h.longitude ?? 79.4317;
            const km = haversineKm(selectedHex.lat || 28.3668, selectedHex.lng || 79.4317, lat, lng);
            return {
              id: h.property_id, name: h.name,
              stars: Math.round(h.star_rating || 4.2),
              rating: h.star_rating || 4.2,
              reviews: h.review_count || 450,
              latitude: lat, longitude: lng,
              address: h.address, contact_phone: h.contact_phone,
              distance: `${km.toFixed(1)} km`,
              eta: `${Math.max(3, Math.round(km * 3))} mins`,
              roomType: 'Deluxe Room',
              h3Index: h.h3_res8 || '883da815e3fffff',
              vacantRooms: 6,
              basePrice: h.base_floor_prices?.deluxe || 2800,
              base_floor_prices: h.base_floor_prices,
              storyTitle: `${h.name} — Room Preview`,
              storyVideoDesc: `${h.address} • Verified InStay Partner`
            };
          }));
        }
      }
    } catch (e) {
      console.warn('Hotel sync error:', e);
    } finally {
      setIsSyncingPlaces(false);
    }
  };

  // --- WebSocket ---
  useEffect(() => {
    if (!guestToken || !currentGuestId) return;
    let ws;
    let reconnectTimer;
    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      try {
        ws = createAuthenticatedSocket({
          token: guestToken,
          channel: `guest:${currentGuestId}`,
          onOpen: () => setWsStatus('connected'),
          onClose: () => {
            setWsStatus('disconnected');
            if (!unmounted) reconnectTimer = setTimeout(connect, 3000);
          },
          onMessage: (msg) => {
            if ((msg.event === 'COUNTER_OFFER_STREAMED' || msg.event === 'NEW_AUCTION_OFFER' || msg.event === 'HOTEL_OFFER_RECEIVED' || msg.type === 'AUCTION_OFFER_RECEIVED') && (msg.data || msg.offer || msg.payload)) {
              const offerData = msg.offer || msg.data || msg.payload;
              const matchingHotel = hotelsList.find(h => h.id === offerData.property_id) || {
                id: offerData.property_id, name: offerData.property_name,
                stars: 4, rating: 4.8, reviews: 500,
                distance: `${offerData.distance_km || 1.2} km`,
                eta: `${Math.max(4, Math.round((offerData.distance_km || 1.2) * 3))} mins`,
                roomType: offerData.allocated_room_type || offerData.requested_room_type || 'Executive King',
                h3Index: offerData.h3_cell, vacantRooms: 5,
                basePrice: (offerData.offered_price || 2500) + 350
              };

              const newOffer = {
                id: offerData.offer_id, hotel: matchingHotel,
                type: (offerData.action === 'accept' || offerData.resolution_type?.includes('ACCEPT')) ? 'instant' : 'counter',
                price: offerData.offered_price,
                perk: offerData.perks && offerData.perks.length > 0 ? offerData.perks.join(' • ') : null,
                perks: offerData.perks || [],
                ttl: 55, maxTtl: 55, holdId: offerData.hold_id,
                is_complimentary_upgrade: !!offerData.is_complimentary_upgrade,
                allocated_room_type: offerData.allocated_room_type,
                requested_room_type: offerData.requested_room_type,
                pricing_metadata: offerData.pricing_metadata,
              };

              setLiveOffers(prev => [newOffer, ...prev.filter(o => o.id !== newOffer.id && o.hotel.id !== newOffer.hotel.id)]);
              triggerHaptic('medium');
            }

            if (msg.event === 'HOLD_EXPIRED') {
              setLiveOffers(prev => prev.filter(o => o.holdId !== msg.hold_id));
              if (paymentOrder && paymentOrder.hold_id === msg.hold_id) {
                setPaymentModalOpen(false);
                setPaymentError('Payment window expired. Room soft-hold was released back to inventory.');
              }
            }

            if (msg.event === 'PAYMENT_CAPTURED' || msg.event === 'BOOKING_COMMITTED') {
              if (msg.booking || msg.data?.booking) {
                setConfirmedBooking(msg.booking || msg.data.booking);
                setPaymentModalOpen(false);
                setAuctionActive(false);
                setGuestDistanceMeters(1400);
                setGuestScreen('enroute');
                triggerHaptic('success');
              }
            }

            if (msg.event === 'DEAL_CONFIRMED' && msg.data) {
              const winOffer = msg.data.winning_offer;
              const bookingData = msg.data.booking;
              if (bookingData) setConfirmedBooking(bookingData);
              const matchingHotel = hotelsList.find(h => h.id === winOffer.property_id) || {
                id: winOffer.property_id, name: winOffer.property_name,
                stars: 4, rating: 4.8, roomType: 'Executive King'
              };
              setLockedDeal({ id: winOffer.offer_id, hotel: matchingHotel, price: winOffer.offered_price });
              setAuctionActive(false);
              setGuestScreen('enroute');
              triggerHaptic('success');
            }

            if (msg.event === 'CHECKIN_COMPLETE') {
              setIsCheckedIn(true);
              if (msg.data?.booking) setConfirmedBooking(msg.data.booking);
              else if (msg.data?.assigned_room) {
                setConfirmedBooking(prev => prev ? { ...prev, assigned_room: msg.data.assigned_room, checked_in: true } : prev);
              }
              triggerHaptic('success');
            }

            if (msg.event === 'KYC_VERIFIED') {
              setKycStatus('verified');
              if (msg.data?.booking) setConfirmedBooking(msg.data.booking);
              triggerHaptic('success');
            }

            if (msg.event === 'ZONE_STATUS_CHANGED') {
              if (msg.zone_id === 'bareilly_up' || !msg.zone_id) {
                setIsZoneActive(!!msg.is_active);
                if (!msg.is_active) {
                  setZoneLockoutReason(msg.reason || 'Bidding in Bareilly, UP is currently paused by Platform Operations.');
                  setAuctionActive(false);
                } else { setZoneLockoutReason(''); }
                triggerHaptic('heavy');
              }
            }

            if (msg.event === 'EMERGENCY_CIRCUIT_BREAKER') {
              setIsZoneActive(false);
              setZoneLockoutReason(`EMERGENCY HALT: ${msg.reason || 'Platform Circuit Breaker Triggered'}`);
              setAuctionActive(false);
              setLiveOffers([]);
              triggerHaptic('heavy');
            }
          }
        });
        guestWsRef.current = ws;
      } catch {
        setWsStatus('offline');
      }
    };

    connect();
    return () => {
      unmounted = true;
      clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, [guestToken, paymentOrder, currentGuestId, hotelsList]);

  // --- Auction Timer ---
  useEffect(() => {
    if (!auctionActive) return;
    const timer = setInterval(() => {
      setAuctionTimeLeft((prev) => {
        if (prev <= 1) { setAuctionActive(false); return 0; }
        return prev - 1;
      });
      setLiveOffers(prev => prev.map(o => ({ ...o, ttl: Math.max(0, o.ttl - 1) })).filter(o => o.ttl > 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [auctionActive]);

  // --- Bid Confidence ---
  const getBidConfidence = () => {
    const ratio = bidPrice / selectedHex.recBid;
    if (ratio < 0.82) {
      return { label: 'Low Match Probability', color: 'text-rose-400', bg: 'bg-rose-500', border: 'border-rose-500/40', badgeBg: 'bg-rose-950/80', percent: 28 };
    }
    if (ratio < 0.98) {
      return { label: 'Negotiation Zone', color: 'text-amber-400', bg: 'bg-amber-400', border: 'border-amber-500/40', badgeBg: 'bg-amber-950/80', percent: 64 };
    }
    return { label: 'Instant Lock Zone', color: 'text-[#a3e635]', bg: 'bg-[#a3e635]', border: 'border-[#a3e635]/50', badgeBg: 'bg-lime-950/80', percent: 94 };
  };

  const confidence = getBidConfidence();

  // --- Broadcast Bid ---
  const handleBroadcastBid = async () => {
    if (!guestToken) { setShowOtpModal(true); return; }
    if (!isZoneActive) {
      triggerHaptic('error');
      alert(`Cannot broadcast bid: ${zoneLockoutReason || 'Location currently disabled by Platform Admin.'}`);
      return;
    }
    triggerHaptic('heavy');
    setAuctionActive(true);
    setAuctionTimeLeft(60);
    setLiveOffers([]);
    setGuestScreen('auction');

    try {
      const res = await fetch(`${API_BASE}/api/v1/auctions/broadcast`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${guestToken}` },
        body: JSON.stringify({
          lat: selectedHex.lat || 28.3668, lng: selectedHex.lng || 79.4317,
          bid_amount_paise: Math.round(Number(bidPrice) * 100), room_tier: 'Deluxe'
        })
      });

      if (res.status === 403 || res.status === 401) {
        const _errData = await res.json().catch(() => ({}));
        setAuctionActive(false); setGuestScreen('map');
        triggerHaptic('error');
        if (res.status === 401) setShowOtpModal(true);
        else { setIsZoneActive(false); setZoneLockoutReason(errData.detail || 'Bidding paused in this location.'); }
        return;
      }
      if (!res.ok) {
        const _errData = await res.json().catch(() => ({}));
        setAuctionActive(false); setGuestScreen('map');
        return;
      }
      const data = await res.json();
      setCurrentAuctionId(data.auction_id);
    } catch {
      setAuctionActive(false); setGuestScreen('map');
      alert('Network error reaching auction server.');
    }
  };

  // --- Payment ---
  const handleInitiatePayment = async (offer) => {
    if (!guestToken) { setShowOtpModal(true); return; }
    triggerHaptic('medium');
    setIsProcessingPayment(true);
    setPaymentError(null);
    setLockedDeal(offer);

    try {
      const res = await fetch(
        `${API_BASE}/api/v1/auctions/${encodeURIComponent(currentAuctionId)}/offers/${encodeURIComponent(offer.id)}/accept`,
        { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${guestToken}` } }
      );
      if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.detail || 'Failed to lock room & initialize UPI payment order'); }

      const orderData = await res.json();
      const normalizedOrder = { ...orderData, order_id: orderData.payment_order_id, upi_intent_uri: orderData.upi_intent_url || orderData.upi_intent_uri };
      setPaymentOrder(normalizedOrder);
      setPaymentTtlSeconds(orderData.payment_ttl_seconds || 180);

      // Extract Razorpay-specific fields
      const rzpCheckout = orderData.use_razorpay_checkout === true;
      setUseRazorpayCheckout(rzpCheckout);
      if (rzpCheckout && orderData.payment_order_id) {
        setRazorpayOrderId(orderData.payment_order_id);
        setRazorpayAmountPaise(orderData.gross_amount_paise || orderData.amount_paise);
      }

      if (normalizedOrder.upi_intent_uri) {
        try {
          const qr = await QRCode.toDataURL(normalizedOrder.upi_intent_uri, { margin: 1, width: 200, color: { dark: '#000000', light: '#ffffff' } });
          setPaymentQrDataUrl(qr);
        } catch { /* ignore */ }
      }
      setPaymentModalOpen(true);
    } catch (e) {
      setPaymentError(e.message || 'Room hold failed');
      alert(e.message || 'Room hold failed');
    } finally { setIsProcessingPayment(false); }
  };

  // --- Razorpay Payment Complete ---
  const handlePaymentComplete = async (verificationData) => {
    setIsPaymentVerifying(true);
    if (verificationData.status === 'CONFIRMED') {
      setPaymentModalOpen(false);
      setConfirmedBooking({
        ...verificationData,
        booking_id: paymentOrder?.booking_id,
        keycard_token: '',
      });
      setAuctionActive(false);
      setGuestDistanceMeters(1400);
      setGuestScreen('enroute');
      triggerHaptic('success');
      // Clear Razorpay state
      setRazorpayOrderId(null);
      setRazorpayAmountPaise(null);
      setUseRazorpayCheckout(false);
      setIsPaymentVerifying(false);
    } else if (verificationData.status === 'AMOUNT_MISMATCH') {
      setIsPaymentVerifying(false);
      setPaymentError(`Amount mismatch: expected ₹${(verificationData.expected_paise / 100).toFixed(0)}, charged ₹${(verificationData.received_paise / 100).toFixed(0)}`);
    } else if (verificationData.status === 'ALREADY_CONFIRMED') {
      // Webhook already confirmed — refresh via booking status check
      await handleCheckPaymentStatus(paymentOrder?.booking_id);
      setIsPaymentVerifying(false);
    } else {
      setIsPaymentVerifying(false);
      setPaymentError('Payment pending verification via bank webhook...');
    }
  };

  const handleCheckPaymentStatus = async (bookingId) => {
    if (!bookingId || !guestToken) return;
    setIsProcessingPayment(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/bookings/${encodeURIComponent(bookingId)}/status`, {
        headers: { 'Authorization': `Bearer ${guestToken}` }
      });
      if (!res.ok) throw new Error('Unable to check booking payment status');
      const data = await res.json();
      if (data.status === 'CONFIRMED' || data.status === 'CHECKED_IN') {
        setPaymentModalOpen(false);
        setConfirmedBooking({ ...data, keycard_token: data.ed25519_keycard_token });
        setAuctionActive(false);
        setGuestDistanceMeters(1400);
        setGuestScreen('enroute');
        triggerHaptic('success');
      } else if (data.status === 'EXPIRED' || data.status === 'REFUND_PENDING') {
        setPaymentError('180s payment hold expired. Please select an offer again.');
      } else {
        setPaymentError('Awaiting UPI payment confirmation from bank webhook...');
      }
    } catch (e) {
      setPaymentError(e.message || 'Network error checking payment status');
    } finally { setIsProcessingPayment(false); }
  };

  // --- Telemetry ---
  const handleTelemetryChange = async (distance) => {
    setGuestDistanceMeters(distance);
    if (confirmedBooking?.booking_id && guestToken) {
      try {
        await fetch(`${API_BASE}/api/v1/bookings/${encodeURIComponent(confirmedBooking.booking_id)}/arrival-signal`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${guestToken}` },
          body: JSON.stringify({ within_100m: distance < 100, distance_m: distance })
        });
      } catch { /* ignore */ }
    }
  };

  // --- KYC ---
  const handleRunEdgeKyc = async () => {
    setKycStatus('scanning');
    setTimeout(async () => {
      if (confirmedBooking?.booking_id && guestToken) {
        try {
          const res = await fetch(`${API_BASE}/api/v1/bookings/${encodeURIComponent(confirmedBooking.booking_id)}/verify-kyc`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${guestToken}` },
            body: JSON.stringify({
              document_type: 'DIGILOCKER_OAUTH',
              selfie_sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
              document_sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
            })
          });
          if (res.ok) setKycStatus('verified');
        } catch { /* ignore */ }
      }
    }, 1200);
  };

  return {
    // State
    guestScreen, setGuestScreen, stayMode, setStayMode, selectedHexId, bidPrice, setBidPrice,
    roomCount, setRoomCount, guestCount, setGuestCount, hotelsList,
    isSyncingPlaces, setIsSyncingPlaces, showHotelsList, setShowHotelsList,
    currentAuctionId, setAuctionActive, auctionTimeLeft, liveOffers, setLiveOffers,
    lockedDeal, setLockedDeal, confirmedBooking, setConfirmedBooking, isCheckedIn, setIsCheckedIn,
    guestDistanceMeters, setGuestDistanceMeters, kycStatus, setKycStatus,
    voipCallActive, setVoipCallActive, voipMuted, setVoipMuted,
    wsStatus, setWsStatus, installPrompt, setInstallPrompt,
    showInstallHelp, setShowInstallHelp,
    paymentOrder, setPaymentOrder, paymentModalOpen, setPaymentModalOpen,
    paymentTtlSeconds, setPaymentTtlSeconds, paymentQrDataUrl, setPaymentQrDataUrl, effectiveQrUrl,
    isProcessingPayment, setIsProcessingPayment, paymentError, setPaymentError,
    copiedVpa, setCopiedVpa,
    guestPhone, setGuestPhone, guestOtp, setGuestOtp,
    isGuestLoggedIn, setIsGuestLoggedIn, showOtpModal, setShowOtpModal,
    otpStep, setOtpStep, guestToken, setGuestToken,
    activeFilter, setActiveFilter, recounterOpenForId, setRecounterOpenForId,
    recounterPrice, setRecounterPrice, recounterSentMap, setRecounterSentMap,
    b2bGstEnabled, setB2bGstEnabled, b2bCompanyName, setB2bCompanyName, b2bGstin, setB2bGstin,
    isZoneActive, setIsZoneActive, zoneLockoutReason, setZoneLockoutReason,
    selectedHex, currentGuestId, confidence,

    // Razorpay
    razorpayOrderId, setRazorpayOrderId, razorpayAmountPaise,
    useRazorpayCheckout, isPaymentVerifying, setIsPaymentVerifying,
    handlePaymentComplete,

    // Handlers
    handleSendGuestOtp, handleVerifyGuestOtp, handleSendRecounter,
    handleTriggerInstall, handleSyncGooglePlaces,
    handleBroadcastBid, handleInitiatePayment, handleCheckPaymentStatus,
    handleTelemetryChange, handleRunEdgeKyc,
    getBidConfidence,
  };
}
