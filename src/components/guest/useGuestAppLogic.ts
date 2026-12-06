// useGuestAppLogic.ts — Guest Portal state machine (map → auction → enroute)
import { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { API_BASE, createAuthenticatedSocket, decodeJwtSub, haversineKm } from '@/config/api';
import { triggerHaptic } from '@/utils/haptics';
import { H3_ZONES } from '@/components/guest/H3_ZONES';
import type { GuestScreenType, HexZone, HotelItem, LiveOffer } from './types';

interface OfferData {
  offer_id?: string;
  property_id?: string;
  property_name?: string;
  offered_price?: number;
  distance_km?: number;
  allocated_room_type?: string;
  requested_room_type?: string;
  h3_cell?: string;
  hold_id?: string;
  perks?: string[];
  is_complimentary_upgrade?: boolean;
  pricing_metadata?: unknown;
  action?: string;
  resolution_type?: string;
}

interface BidConfidence {
  label: string;
  color: string;
  bg: string;
  border: string;
  badgeBg: string;
  percent: number;
}

interface PaymentOrder {
  booking_id?: string;
  payment_order_id?: string;
  order_id?: string;
  amount_paise?: number;
  gross_amount_paise?: number;
  hotelName?: string;
  roomType?: string;
  upi_intent_url?: string;
  upi_intent_uri?: string;
  payment_ttl_seconds?: number;
  taxes_and_splits?: {
    room_tariff?: string | number;
    gst_rate?: string | number;
    gst_amount?: string | number;
    platform_fee?: string | number;
  };
  gateways?: string;
  amount?: string | number;
  hold_id?: string;
  gateway_key_id?: string;
  [key: string]: unknown;
}

interface ConfirmedBooking {
  booking_id?: string;
  property_name?: string;
  agreed_price?: number;
  assigned_room?: string | number;
  ed25519_keycard_token?: string;
  keycard_token?: string;
  room_access_key?: string;
  [key: string]: unknown;
}

type OtpStepType = 'phone' | 'otp';
type WsStatusType = 'connecting' | 'connected' | 'disconnected' | 'offline';
type KycStatusType = 'pending' | 'scanning' | 'verified';

const GUEST_ID_FALLBACK = '';

export function useGuestAppLogic() {
  // --- State ---
  const [guestScreen, setGuestScreen] = useState<GuestScreenType>('map');
  const [stayMode, setStayMode] = useState<'flash' | 'corridor'>('flash');
  const [selectedHexId] = useState('883da815e3fffff');
  const [bidPrice, setBidPrice] = useState(2200);
  const [roomCount, setRoomCount] = useState(1);
  const [guestCount, setGuestCount] = useState(2);
  const [hotelsList, setHotelsList] = useState<HotelItem[]>([]);
  const [isSyncingPlaces, setIsSyncingPlaces] = useState(false);
  const [showHotelsList, setShowHotelsList] = useState(false);
  const [currentAuctionId, setCurrentAuctionId] = useState<string | null>(null);
  const [auctionActive, setAuctionActive] = useState(false);
  const [auctionTimeLeft, setAuctionTimeLeft] = useState(60);
  const [liveOffers, setLiveOffers] = useState<LiveOffer[]>([]);
  const [lockedDeal, setLockedDeal] = useState<{ id: string; hotel: HotelItem; price: number; storyTitle?: string; storyVideoDesc?: string } | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<ConfirmedBooking | null>(null);
  const [isCheckedIn, setIsCheckedIn] = useState(false);
  const [guestDistanceMeters, setGuestDistanceMeters] = useState(1400);
  const [kycStatus, setKycStatus] = useState<KycStatusType>('pending');
  const [voipCallActive, setVoipCallActive] = useState(false);
  const [voipMuted, setVoipMuted] = useState(false);
  const [wsStatus, setWsStatus] = useState<WsStatusType>('connecting');
  const [installPrompt, setInstallPrompt] = useState<Event | null>(null);
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const [paymentOrder, setPaymentOrder] = useState<PaymentOrder | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentTtlSeconds, setPaymentTtlSeconds] = useState(180);
  const [paymentQrDataUrl, setPaymentQrDataUrl] = useState('');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [copiedVpa, setCopiedVpa] = useState(false);
  const [guestPhone, setGuestPhone] = useState('');
  const [guestOtp, setGuestOtp] = useState('');
  const [isGuestLoggedIn, setIsGuestLoggedIn] = useState(() => !!sessionStorage.getItem('instay_guest_token'));
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpStep, setOtpStep] = useState<OtpStepType>('phone');
  const [guestToken, setGuestToken] = useState<string | null>(() => sessionStorage.getItem('instay_guest_token'));
  const [activeFilter, setActiveFilter] = useState('all');
  const [recounterOpenForId, setRecounterOpenForId] = useState<string | null>(null);
  const [recounterPrice, setRecounterPrice] = useState<number | null>(null);
  const [recounterSentMap, setRecounterSentMap] = useState<Record<string, number>>({});
  const [b2bGstEnabled, setB2bGstEnabled] = useState(false);
  const [b2bCompanyName, setB2bCompanyName] = useState('');
  const [b2bGstin, setB2bGstin] = useState('');
  const [isZoneActive, setIsZoneActive] = useState(true);
  const [zoneLockoutReason, setZoneLockoutReason] = useState('');
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);

  // --- Razorpay Checkout State ---
  const [razorpayOrderId, setRazorpayOrderId] = useState<string | null>(null);
  const [razorpayAmountPaise, setRazorpayAmountPaise] = useState<number | null>(null);
  const [useRazorpayCheckout, setUseRazorpayCheckout] = useState(false);
  const [isPaymentVerifying, setIsPaymentVerifying] = useState(false);

  const guestWsRef = useRef<WebSocket | null>(null);
  const selectedHex = ((H3_ZONES as HexZone[]).find(h => h.id === selectedHexId) || H3_ZONES[0]) as HexZone;
  const currentGuestId = decodeJwtSub(guestToken ?? '') || GUEST_ID_FALLBACK;

  // --- Auth ---
  const handleSendGuestOtp = async (e?: React.FormEvent) => {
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

  const handleVerifyGuestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/guest/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: guestPhone, otp: guestOtp })
      });
      const data = await res.json() as { access_token?: string; detail?: string };
      if (!res.ok) throw new Error(data.detail || 'Invalid OTP code');
      if (data.access_token) {
        sessionStorage.setItem('instay_guest_token', data.access_token);
      }
      setGuestToken(data.access_token ?? null);
      setIsGuestLoggedIn(true);
      setShowOtpModal(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'OTP verification failed';
      alert(message);
    }
  };

  // --- Recounter ---
  const handleSendRecounter = async (offer: LiveOffer) => {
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
      const message = err instanceof Error ? err.message : 'Error sending re-counter';
      alert(message);
    }
  };

  // --- Payment Window Countdown ---
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    if (paymentModalOpen && paymentTtlSeconds > 0) {
      timer = setInterval(() => {
        setPaymentTtlSeconds((prev) => {
          if (prev <= 1) {
            if (timer) clearInterval(timer);
            setPaymentModalOpen(false);
            setPaymentError('180s Payment window expired. Inventory soft-hold released.');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => { if (timer) clearInterval(timer); };
  }, [paymentModalOpen, paymentTtlSeconds]);

  // --- Zone Governance ---
  useEffect(() => {
    fetch(`${API_BASE}/api/v1/zones/status`)
      .then(res => res.json() as Promise<{ zones?: { zone_id?: string; is_active?: boolean; circuit_breaker_halted?: boolean }[] }>)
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
      if ((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || (window.navigator as { standalone?: boolean }).standalone) {
        // installed
      }
      const handleBeforeInstall = (e: Event) => {
        e.preventDefault();
        setInstallPrompt(e);
      };
      window.addEventListener('beforeinstallprompt', handleBeforeInstall);
      return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    }
  }, []);

  const handleTriggerInstall = async () => {
    if (installPrompt) {
      // @ts-expect-error — PWA BeforeInstallPromptEvent has custom API
      installPrompt.prompt();
      // @ts-expect-error — PWA BeforeInstallPromptEvent userChoice shape
      const { outcome } = await installPrompt.userChoice as { outcome: 'accepted' | 'dismissed' };
      if (outcome === 'accepted') setInstallPrompt(null);
    } else {
      setShowInstallHelp(true);
    }
  };

  // --- Hotel Fetch ---
  useEffect(() => {
    fetch(`${API_BASE}/api/v1/properties`)
      .then(res => res.json() as Promise<unknown[] | { hotels?: unknown[] }>)
      .then(data => {
        const list: unknown[] = Array.isArray(data) ? data : (data?.hotels || []);
        if (list.length > 0) {
          setHotelsList(list.map(h => {
            const raw = h as Record<string, unknown>;
            const lat = Number(raw.lat ?? raw.latitude ?? 28.3668);
            const lng = Number(raw.lng ?? raw.longitude ?? 79.4317);
            const km = haversineKm(selectedHex.lat || 28.3668, selectedHex.lng || 79.4317, lat, lng);
            return {
              id: String(raw.property_id ?? ''), name: String(raw.name ?? ''),
              stars: Math.round((raw.star_rating ?? 4.2) as number),
              rating: Number(raw.star_rating ?? 4.2),
              reviews: Number(raw.review_count ?? 450),
              latitude: lat, longitude: lng,
              address: raw.address as string, contact_phone: raw.contact_phone as string,
              distance: `${km.toFixed(1)} km`,
              eta: `${Math.max(3, Math.round(km * 3))} mins`,
              roomType: 'Deluxe Room',
              h3Index: String(raw.h3_res8 ?? '883da815e3fffff'),
              vacantRooms: 6,
              basePrice: (raw.base_floor_prices as Record<string, number>)?.deluxe ?? 2800,
              base_floor_prices: raw.base_floor_prices as Record<string, number>,
              storyTitle: `${raw.name} — Room Preview`,
              storyVideoDesc: `${raw.address} • Verified InStay Partner`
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
        const data = await res.json() as unknown[] | { hotels?: unknown[] };
        const list: unknown[] = Array.isArray(data) ? data : (data?.hotels || []);
        if (list.length > 0) {
          setHotelsList(list.map(h => {
            const raw = h as Record<string, unknown>;
            const lat = Number(raw.lat ?? raw.latitude ?? 28.3668);
            const lng = Number(raw.lng ?? raw.longitude ?? 79.4317);
            const km = haversineKm(selectedHex.lat || 28.3668, selectedHex.lng || 79.4317, lat, lng);
            return {
              id: String(raw.property_id ?? ''), name: String(raw.name ?? ''),
              stars: Math.round((raw.star_rating ?? 4.2) as number),
              rating: Number(raw.star_rating ?? 4.2),
              reviews: Number(raw.review_count ?? 450),
              latitude: lat, longitude: lng,
              address: raw.address as string, contact_phone: raw.contact_phone as string,
              distance: `${km.toFixed(1)} km`,
              eta: `${Math.max(3, Math.round(km * 3))} mins`,
              roomType: 'Deluxe Room',
              h3Index: String(raw.h3_res8 ?? '883da815e3fffff'),
              vacantRooms: 6,
              basePrice: (raw.base_floor_prices as Record<string, number>)?.deluxe ?? 2800,
              base_floor_prices: raw.base_floor_prices as Record<string, number>,
              storyTitle: `${raw.name} — Room Preview`,
              storyVideoDesc: `${raw.address} • Verified InStay Partner`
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

  // --- WebSocket message shape ---
  interface WsMsg {
    event?: string;
    type?: string;
    offer?: OfferData;
    data?: Record<string, unknown>;
    payload?: OfferData;
    booking?: ConfirmedBooking;
    offer_id?: string;
    property_id?: string;
    hold_id?: string;
    zone_id?: string;
    is_active?: boolean;
    reason?: string;
    [key: string]: unknown;
  }

  // --- WebSocket ---
  useEffect(() => {
    if (!guestToken || !currentGuestId) return;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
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
          },
          onError: () => {
            setWsStatus('disconnected');
            if (!unmounted) reconnectTimer = setTimeout(connect, 3000);
          },
          onMessage: (raw: Record<string, unknown>) => {
            const msg = raw as WsMsg;
            const event = msg.event || msg.type;
            const offerData = msg.offer || (msg.data as OfferData) || msg.payload;

            if ((event === 'COUNTER_OFFER_STREAMED' || event === 'NEW_AUCTION_OFFER' || event === 'HOTEL_OFFER_RECEIVED' || event === 'AUCTION_OFFER_RECEIVED') && (offerData || msg.offer || msg.payload)) {
              const od = offerData as OfferData;
              const matchingHotel = (hotelsList.find(h => h.id === od.property_id) || {
                id: od.property_id ?? '', name: od.property_name ?? '',
                stars: 4, rating: 4.8, reviews: 500,
                latitude: 0, longitude: 0,
                address: od.property_name ?? '', contact_phone: '',
                distance: `${od.distance_km || 1.2} km`,
                eta: `${Math.max(4, Math.round((od.distance_km || 1.2) * 3))} mins`,
                roomType: od.allocated_room_type ?? od.requested_room_type ?? 'Executive King',
                h3Index: od.h3_cell ?? '', vacantRooms: 5,
                basePrice: (od.offered_price || 2500) + 350
              }) as HotelItem;

              const newOffer: LiveOffer = {
                id: od.offer_id ?? `${Date.now()}`, hotel: matchingHotel,
                type: (od.action === 'accept' || od.resolution_type?.includes?.('ACCEPT')) ? 'instant' : 'counter',
                price: od.offered_price ?? 0,
                perk: od.perks && od.perks.length > 0 ? od.perks.join(' • ') : null,
                perks: od.perks ?? [],
                ttl: 55, maxTtl: 55, holdId: od.hold_id,
                is_complimentary_upgrade: !!od.is_complimentary_upgrade,
                allocated_room_type: od.allocated_room_type,
                requested_room_type: od.requested_room_type,
                pricing_metadata: od.pricing_metadata,
              };

              setLiveOffers(prev => [newOffer, ...prev.filter(o => o.id !== newOffer.id && o.hotel.id !== newOffer.hotel.id)]);
              triggerHaptic('medium');
            }

            if (event === 'HOLD_EXPIRED') {
              setLiveOffers(prev => prev.filter(o => o.holdId !== msg.hold_id));
              if (paymentOrder && paymentOrder.hold_id === msg.hold_id) {
                setPaymentModalOpen(false);
                setPaymentError('Payment window expired. Room soft-hold was released back to inventory.');
              }
            }

            if (event === 'PAYMENT_CAPTURED' || event === 'BOOKING_COMMITTED') {
              const booking = msg.booking || (msg.data as Record<string, unknown>)?.booking as ConfirmedBooking;
              if (booking) {
                setConfirmedBooking(booking as ConfirmedBooking);
                setPaymentModalOpen(false);
                setAuctionActive(false);
                setGuestDistanceMeters(1400);
                setGuestScreen('enroute');
                triggerHaptic('success');
              }
            }

            if (event === 'DEAL_CONFIRMED' && msg.data) {
              const d = msg.data as Record<string, unknown>;
              const winOffer = d.winning_offer as OfferData;
              const bookingData = d.booking as ConfirmedBooking;
              if (bookingData) setConfirmedBooking(bookingData);
              const matchingHotel = hotelsList.find(h => h.id === winOffer?.property_id) || {
                id: winOffer?.property_id ?? '', name: winOffer?.property_name ?? '',
                stars: 4, rating: 4.8, roomType: 'Executive King'
              };
              setLockedDeal({ id: winOffer?.offer_id ?? '', hotel: matchingHotel as HotelItem, price: winOffer?.offered_price ?? 0 });
              setAuctionActive(false);
              setGuestScreen('enroute');
              triggerHaptic('success');
            }

            if (event === 'CHECKIN_COMPLETE') {
              setIsCheckedIn(true);
              if (msg.data) {
                const d = msg.data as Record<string, unknown>;
                if (d.booking) setConfirmedBooking(d.booking as ConfirmedBooking);
                else if (d.assigned_room) {
                  setConfirmedBooking(prev => prev ? { ...prev, assigned_room: String(d.assigned_room), checked_in: true } : prev);
                }
              }
              triggerHaptic('success');
            }

            if (event === 'KYC_VERIFIED') {
              setKycStatus('verified');
              if (msg.data) setConfirmedBooking((msg.data as Record<string, unknown>).booking as ConfirmedBooking);
              triggerHaptic('success');
            }

            if (event === 'ZONE_STATUS_CHANGED') {
              if (msg.zone_id === 'bareilly_up' || !msg.zone_id) {
                setIsZoneActive(!!msg.is_active);
                if (!msg.is_active) {
                  setZoneLockoutReason(msg.reason || 'Bidding in Bareilly, UP is currently paused by Platform Operations.');
                  setAuctionActive(false);
                } else { setZoneLockoutReason(''); }
                triggerHaptic('heavy');
              }
            }

            if (event === 'EMERGENCY_CIRCUIT_BREAKER') {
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
  const getBidConfidence = (): BidConfidence => {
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
        await res.json().catch(() => {});
        setAuctionActive(false); setGuestScreen('map');
        triggerHaptic('error');
        if (res.status === 401) setShowOtpModal(true);
        else { setIsZoneActive(false); setZoneLockoutReason('Bidding paused in this location.'); }
        return;
      }
      if (!res.ok) {
        await res.json().catch(() => {});
        setAuctionActive(false); setGuestScreen('map');
        return;
      }
      const data = await res.json() as { auction_id?: string };
      setCurrentAuctionId(data.auction_id ?? null);
    } catch {
      setAuctionActive(false); setGuestScreen('map');
      alert('Network error reaching auction server.');
    }
  };

  // --- Payment ---
  const handleInitiatePayment = async (offer: LiveOffer) => {
    if (!guestToken) { setShowOtpModal(true); return; }
    triggerHaptic('medium');
    setIsProcessingPayment(true);
    setPaymentError(null);
    setLockedDeal({ id: offer.id, hotel: offer.hotel, price: offer.price });

    try {
      const res = await fetch(
        `${API_BASE}/api/v1/auctions/${encodeURIComponent(currentAuctionId ?? '')}/offers/${encodeURIComponent(offer.id)}/accept`,
        { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${guestToken}` } }
      );
      if (!res.ok) { const err = await res.json().catch<Record<string, unknown>>(() => ({})); throw new Error(err.detail || 'Failed to lock room & initialize UPI payment order'); }

      const orderData = await res.json() as PaymentOrder;
      const normalizedOrder: PaymentOrder = { ...orderData, order_id: orderData.payment_order_id, upi_intent_uri: orderData.upi_intent_url || orderData.upi_intent_uri };
      setPaymentOrder(normalizedOrder);
      setPaymentTtlSeconds(orderData.payment_ttl_seconds ?? 180);

      // Extract Razorpay-specific fields
      const rzpCheckout = orderData.use_razorpay_checkout === true;
      setUseRazorpayCheckout(rzpCheckout);
      if (rzpCheckout && orderData.payment_order_id) {
        setRazorpayOrderId(orderData.payment_order_id);
        setRazorpayAmountPaise(orderData.gross_amount_paise ?? orderData.amount_paise ?? null);
      }

      if (normalizedOrder.upi_intent_uri) {
        try {
          const qr = await QRCode.toDataURL(normalizedOrder.upi_intent_uri as string, { margin: 1, width: 200, color: { dark: '#000000', light: '#ffffff' } });
          setPaymentQrDataUrl(qr);
        } catch { /* ignore */ }
      }
      setPaymentModalOpen(true);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Room hold failed';
      setPaymentError(message);
      alert(message);
    } finally { setIsProcessingPayment(false); }
  };

  // --- Razorpay Payment Complete ---
  const handlePaymentComplete = async (verificationData: Record<string, unknown>) => {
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
      const expected = verificationData.expected_paise as number;
      const received = verificationData.received_paise as number;
      setPaymentError(`Amount mismatch: expected ₹${(expected / 100).toFixed(0)}, charged ₹${(received / 100).toFixed(0)}`);
    } else if (verificationData.status === 'ALREADY_CONFIRMED') {
      await handleCheckPaymentStatus(paymentOrder?.booking_id);
      setIsPaymentVerifying(false);
    } else {
      setIsPaymentVerifying(false);
      setPaymentError('Payment pending verification via bank webhook...');
    }
  };

  const handleCheckPaymentStatus = async (bookingId?: string) => {
    if (!bookingId || !guestToken) return;
    setIsProcessingPayment(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/bookings/${encodeURIComponent(bookingId)}/status`, {
        headers: { 'Authorization': `Bearer ${guestToken}` }
      });
      if (!res.ok) throw new Error('Unable to check booking payment status');
      const data = await res.json() as Record<string, unknown>;
      const status = data.status as string;
      if (status === 'CONFIRMED' || status === 'CHECKED_IN') {
        setPaymentModalOpen(false);
        setConfirmedBooking({ ...data, keycard_token: data.ed25519_keycard_token as string });
        setAuctionActive(false);
        setGuestDistanceMeters(1400);
        setGuestScreen('enroute');
        triggerHaptic('success');
      } else if (status === 'EXPIRED' || status === 'REFUND_PENDING') {
        setPaymentError('180s payment hold expired. Please select an offer again.');
      } else {
        setPaymentError('Awaiting UPI payment confirmation from bank webhook...');
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Network error checking payment status';
      setPaymentError(message);
    } finally { setIsProcessingPayment(false); }
  };

  // --- Telemetry ---
  const handleTelemetryChange = async (distance: number) => {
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
    selectedPropertyId, setSelectedPropertyId,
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
