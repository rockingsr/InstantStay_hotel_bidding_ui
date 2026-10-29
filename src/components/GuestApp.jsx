import React, { useState, useEffect, useRef } from 'react';
import {
  MapPin, Navigation, ShieldCheck, PhoneCall, Video, Sparkles, Clock,
  CheckCircle2, XCircle, Layers, Radio, Sliders, ChevronRight, Eye,
  Lock, Zap, Car, UserCheck, QrCode, Mic, MicOff, PhoneOff, ArrowUpRight,
  Flame, Gift, Compass, Wifi, Battery, SplitSquareVertical, ArrowLeft, RefreshCw,
  Download, Key, ShieldAlert, AlertTriangle, CreditCard, Check, Copy, ExternalLink, IndianRupee
} from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';
import QRCode from 'qrcode';
import BareillyInteractiveMap from './BareillyInteractiveMap';

const API_BASE = 'http://' + (window.location.hostname || 'localhost') + ':8000';
const WS_BASE = 'ws://' + (window.location.hostname || 'localhost') + ':8000';
const GUEST_ID = 'guest_traveler_1';


const H3_ZONES = [
  {
    id: '883da815e3fffff',
    name: 'Bareilly Civil Lines & Station Hub',
    lat: 28.3668,
    lng: 79.4317,
    hotelsCount: 10,
    marketAvg: 2800,
    recBid: 2200,
    floorRate: 1700,
    cx: 200,
    cy: 145,
    etaMins: 6,
    distanceKm: 1.2,
    corridorStep: 0,
  },
  {
    id: '883da814e7fffff',
    name: 'Bareilly Airport & Pilibhit Corridor',
    lat: 28.4112,
    lng: 79.4589,
    hotelsCount: 6,
    marketAvg: 4200,
    recBid: 3200,
    floorRate: 2600,
    cx: 300,
    cy: 85,
    etaMins: 18,
    distanceKm: 6.8,
    corridorStep: 30,
  },
  {
    id: '883da8151bfffff',
    name: 'NH-24 Rampur Bypass & ITBP Belt',
    lat: 28.3855,
    lng: 79.3982,
    hotelsCount: 5,
    marketAvg: 2700,
    recBid: 2100,
    floorRate: 1650,
    cx: 95,
    cy: 110,
    etaMins: 24,
    distanceKm: 9.4,
    corridorStep: 60,
  },
  {
    id: '883da81585fffff',
    name: 'Bareilly Cantt & Club Enclave',
    lat: 28.3675,
    lng: 79.4340,
    hotelsCount: 8,
    marketAvg: 2500,
    recBid: 1950,
    floorRate: 1550,
    cx: 205,
    cy: 225,
    etaMins: 14,
    distanceKm: 4.5,
    corridorStep: 120,
  },
  {
    id: '883da815d1fffff',
    name: 'Phoenix United Mall & Mahanagar',
    lat: 28.3980,
    lng: 79.4490,
    hotelsCount: 7,
    marketAvg: 2600,
    recBid: 2000,
    floorRate: 1600,
    cx: 260,
    cy: 110,
    etaMins: 15,
    distanceKm: 5.2,
    corridorStep: 45,
  },
  {
    id: '883da815e7fffff',
    name: 'Bareilly Junction & Chopula Corridor',
    lat: 28.3582,
    lng: 79.4215,
    hotelsCount: 9,
    marketAvg: 2400,
    recBid: 1850,
    floorRate: 1450,
    cx: 170,
    cy: 180,
    etaMins: 8,
    distanceKm: 2.1,
    corridorStep: 15,
  }
];

const INITIAL_HOTELS = [
  {
    id: 'gmap_y6yjvxp2_1',
    name: 'Hotel Diplomat Residency',
    stars: 4,
    rating: 4.4,
    reviews: 920,
    latitude: 28.3648,
    longitude: 79.4295,
    address: '127, Civil Lines, Station Road, Bareilly, UP',
    distance: '0.8 km',
    eta: '4 mins',
    roomType: 'Deluxe Room',
    h3Index: '883da815e3fffff',
    vacantRooms: 8,
    basePrice: 2900,
    storyTitle: 'Deluxe King #204 — Live Walkthrough',
    storyVideoDesc: 'Civil Lines premier business hotel with high-speed WiFi & buffet breakfast.',
  },
  {
    id: 'gmap_7n7u0gu7_0',
    name: 'Radisson Hotel Bareilly Airport',
    stars: 5,
    rating: 4.6,
    reviews: 1840,
    latitude: 28.4112,
    longitude: 79.4589,
    address: 'Pilibhit Bypass Road, near Airport, Bareilly, UP',
    distance: '6.2 km',
    eta: '14 mins',
    roomType: 'Executive Runway Suite',
    h3Index: '883da814e7fffff',
    vacantRooms: 6,
    basePrice: 4350,
    storyTitle: 'Executive Runway Suite — 360° Tour',
    storyVideoDesc: 'Pilibhit Bypass luxury 5-star with infinity pool and airport lounge access.',
  },
  {
    id: 'gmap__t8x8q1d_5',
    name: 'Hotel Swarn Towers',
    stars: 4,
    rating: 4.3,
    reviews: 1100,
    latitude: 28.3625,
    longitude: 79.4280,
    address: '112, Station Road, Civil Lines, Bareilly, UP',
    distance: '1.2 km',
    eta: '5 mins',
    roomType: 'Club Deluxe',
    h3Index: '883da815e3fffff',
    vacantRooms: 5,
    basePrice: 2850,
    storyTitle: 'Club Deluxe Tour — Station Road',
    storyVideoDesc: 'Central Station view, ergonomic workstation, multi-cuisine restaurant.',
  },
  {
    id: 'gmap_7x6p_1b3_3',
    name: 'Clarks Inn Bareilly',
    stars: 4,
    rating: 4.2,
    reviews: 610,
    latitude: 28.3582,
    longitude: 79.4215,
    address: 'Station Road, opposite Railway Station, Bareilly, UP',
    distance: '1.5 km',
    eta: '6 mins',
    roomType: 'Standard King',
    h3Index: '883da815e7fffff',
    vacantRooms: 7,
    basePrice: 2800,
    storyTitle: 'Standard King Room #108',
    storyVideoDesc: 'Opposite Railway Station, quick walk-in check-in with complimentary tea.',
  },
  {
    id: 'gmap_3b7y2m9f_7',
    name: 'The Manor Bareilly (Leisure Hotels)',
    stars: 4,
    rating: 4.4,
    reviews: 680,
    latitude: 28.3690,
    longitude: 79.4310,
    address: '115/1, Civil Lines, Bareilly, UP',
    distance: '1.8 km',
    eta: '7 mins',
    roomType: 'Heritage Deluxe',
    h3Index: '883da81585fffff',
    vacantRooms: 4,
    basePrice: 2900,
    storyTitle: 'Heritage Deluxe Room',
    storyVideoDesc: 'Boutique colonial charm in heart of Civil Lines, Bareilly Club view.',
  }
];

const getHexPoints = (cx, cy, r = 46) => {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    pts.push(`${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`);
  }
  return pts.join(' ');
};

export default function GuestApp({ onBackToHub = null }) {
  const [guestScreen, setGuestScreen] = useState('map'); // 'map' | 'auction' | 'enroute'
  const [stayMode, setStayMode] = useState('flash');
  const [corridorMinutes, setCorridorMinutes] = useState(30);
  const [selectedHexId, setSelectedHexId] = useState('883da815e3fffff');
  const [bidPrice, setBidPrice] = useState(2200);
  const [roomCount, setRoomCount] = useState(1);
  const [guestCount, setGuestCount] = useState(2);
  const [hotelsList, setHotelsList] = useState(INITIAL_HOTELS);
  const [isSyncingPlaces, setIsSyncingPlaces] = useState(false);
  const [showHotelsList, setShowHotelsList] = useState(false);
  const [userLocationLabel, setUserLocationLabel] = useState('Civil Lines, Bareilly, UP');

  const [currentAuctionId, setCurrentAuctionId] = useState(null);
  const [auctionActive, setAuctionActive] = useState(false);
  const [auctionTimeLeft, setAuctionTimeLeft] = useState(60);
  const [liveOffers, setLiveOffers] = useState([]);
  const [activeStoryModal, setActiveStoryModal] = useState(null);
  const [lockedDeal, setLockedDeal] = useState(null);
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [isCheckedIn, setIsCheckedIn] = useState(false);
  const [keycardQrUrl, setKeycardQrUrl] = useState('');

  const [guestDistanceMeters, setGuestDistanceMeters] = useState(1400);
  const [kycStatus, setKycStatus] = useState('pending');
  const [voipCallActive, setVoipCallActive] = useState(false);
  const [voipMuted, setVoipMuted] = useState(false);
  const [wsStatus, setWsStatus] = useState('connecting');
  const [installPrompt, setInstallPrompt] = useState(null);
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  // YouPI-PG 0% Fee UPI Payment State Machine
  const [paymentOrder, setPaymentOrder] = useState(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentTtlSeconds, setPaymentTtlSeconds] = useState(180);
  const [paymentQrDataUrl, setPaymentQrDataUrl] = useState('');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState(null);
  const [copiedVpa, setCopiedVpa] = useState(false);

  // 180s Payment Window Countdown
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

  // Live Admin Control Plane Zone Governance
  const [isZoneActive, setIsZoneActive] = useState(true);
  const [zoneLockoutReason, setZoneLockoutReason] = useState('');

  // Hydrate operating zone status from backend
  useEffect(() => {
    fetch(`${API_BASE}/api/v3/admin/zones`, {
      headers: { 'Authorization': 'Bearer admin_super_secret_token_val' }
    })
      .then(res => res.json())
      .then(data => {
        if (data && data.zones) {
          const bareilly = data.zones.find(z => z.zone_id === 'bareilly_up');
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

  useEffect(() => {
    const token = confirmedBooking?.keycard_token || 'Aegis-KEY-PROD-9988';
    QRCode.toDataURL(`TOKEN:${token}|ROOM:${confirmedBooking?.assigned_room || 'Room #402'}`, {
      margin: 1,
      width: 180,
      color: { dark: '#000000', light: '#ffffff' }
    })
      .then(url => setKeycardQrUrl(url))
      .catch(e => console.warn(e));
  }, [confirmedBooking]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if ((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone) {
        setIsInstalled(true);
      }
      const handleBeforeInstall = (e) => {
        e.preventDefault();
        setInstallPrompt(e);
      };
      window.addEventListener('beforeinstallprompt', handleBeforeInstall);
      return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    }
  }, []);

  const handleTriggerInstall = async () => {
    if (installPrompt) {
      installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        setInstallPrompt(null);
      }
    } else {
      setShowInstallHelp(true);
    }
  };

  const guestWsRef = useRef(null);
  const selectedHex = H3_ZONES.find(h => h.id === selectedHexId) || H3_ZONES[0];

  // Fetch real Bareilly hotels from backend on mount
  useEffect(() => {
    fetch(`${API_BASE}/api/v3/spatial/bareilly-hotels`)
      .then(res => res.json())
      .then(data => {
        if (data && data.hotels && data.hotels.length > 0) {
          const mapped = data.hotels.map(h => ({
            id: h.property_id,
            name: h.name,
            stars: Math.round(h.star_rating || 4.2),
            rating: h.star_rating || 4.2,
            reviews: h.review_count || 450,
            latitude: h.latitude,
            longitude: h.longitude,
            address: h.address,
            contact_phone: h.contact_phone,
            distance: `${(Math.random() * 2 + 0.6).toFixed(1)} km`,
            eta: `${Math.round(Math.random() * 8 + 3)} mins`,
            roomType: 'Deluxe Room',
            h3Index: h.h3_res8 || '883da815e3fffff',
            vacantRooms: 6,
            basePrice: h.base_floor_prices?.deluxe || 2800,
            base_floor_prices: h.base_floor_prices,
            storyTitle: `${h.name} — Room Preview`,
            storyVideoDesc: `${h.address} • Verified InStay Partner`
          }));
          setHotelsList(mapped);
        }
      })
      .catch(e => console.warn('Bareilly hotels fetch note:', e));
  }, []);

  const handleSyncGooglePlaces = async () => {
    setIsSyncingPlaces(true);
    triggerHaptic('medium');
    try {
      const res = await fetch(`${API_BASE}/api/v3/spatial/seed-from-google-maps`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lat: 28.3668,
          lng: 79.4317,
          radius_meters: 6000.0,
          max_results: 20,
          enable_sandbox_autopilot: true
        })
      });
      if (res.ok) {
        const res2 = await fetch(`${API_BASE}/api/v3/spatial/bareilly-hotels`);
        const data2 = await res2.json();
        if (data2.hotels && data2.hotels.length > 0) {
          setHotelsList(data2.hotels.map(h => ({
            id: h.property_id,
            name: h.name,
            stars: Math.round(h.star_rating || 4.2),
            rating: h.star_rating || 4.2,
            reviews: h.review_count || 450,
            latitude: h.latitude,
            longitude: h.longitude,
            address: h.address,
            contact_phone: h.contact_phone,
            distance: `${(Math.random() * 2 + 0.6).toFixed(1)} km`,
            eta: `${Math.round(Math.random() * 8 + 3)} mins`,
            roomType: 'Deluxe Room',
            h3Index: h.h3_res8 || '883da815e3fffff',
            vacantRooms: 6,
            basePrice: h.base_floor_prices?.deluxe || 2800,
            base_floor_prices: h.base_floor_prices,
            storyTitle: `${h.name} — Room Preview`,
            storyVideoDesc: `${h.address} • Google Places Live Seed`
          })));
        }
      }
    } catch (e) {
      console.warn('Google Places sync error:', e);
    } finally {
      setIsSyncingPlaces(false);
    }
  };

  // WebSocket Connection to Backend
  useEffect(() => {
    let ws;
    const connect = () => {
      try {
        ws = new WebSocket(`${WS_BASE}/ws/guest/${GUEST_ID}`);
        ws.onopen = () => setWsStatus('connected');
        ws.onclose = () => {
          setWsStatus('disconnected');
          setTimeout(connect, 3000);
        };
        ws.onerror = () => ws.close();
        ws.onmessage = (evt) => {
          try {
            const msg = JSON.parse(evt.data);
            if ((msg.event === 'COUNTER_OFFER_STREAMED' || msg.event === 'NEW_AUCTION_OFFER') && (msg.data || msg.offer)) {
              const offerData = msg.offer || msg.data;
              const matchingHotel = INITIAL_HOTELS.find(h => h.id === offerData.property_id) || {
                id: offerData.property_id,
                name: offerData.property_name,
                stars: 4,
                rating: 4.8,
                reviews: 500,
                distance: `${offerData.distance_km || 1.2} km`,
                eta: `${Math.max(4, Math.round((offerData.distance_km || 1.2) * 3))} mins`,
                roomType: offerData.allocated_room_type || offerData.requested_room_type || 'Executive King',
                h3Index: offerData.h3_cell,
                vacantRooms: 5,
                basePrice: (offerData.offered_price || 2500) + 350
              };

              const newOffer = {
                id: offerData.offer_id,
                hotel: matchingHotel,
                type: (offerData.action === 'accept' || offerData.resolution_type?.includes('ACCEPT')) ? 'instant' : 'counter',
                price: offerData.offered_price,
                perk: offerData.perks && offerData.perks.length > 0 ? offerData.perks.join(' • ') : null,
                perks: offerData.perks || [],
                ttl: 55,
                maxTtl: 55,
                holdId: offerData.hold_id,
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
              if (bookingData) {
                setConfirmedBooking(bookingData);
              }
              const matchingHotel = INITIAL_HOTELS.find(h => h.id === winOffer.property_id) || {
                id: winOffer.property_id,
                name: winOffer.property_name,
                stars: 4,
                rating: 4.8,
                roomType: 'Executive King'
              };
              setLockedDeal({
                id: winOffer.offer_id,
                hotel: matchingHotel,
                price: winOffer.offered_price
              });
              setAuctionActive(false);
              setGuestScreen('enroute');
              triggerHaptic('success');
            }

            if (msg.event === 'CHECKIN_COMPLETE') {
              setIsCheckedIn(true);
              if (msg.data?.booking) {
                setConfirmedBooking(msg.data.booking);
              } else if (msg.data?.assigned_room) {
                setConfirmedBooking(prev => prev ? { ...prev, assigned_room: msg.data.assigned_room, checked_in: true } : prev);
              }
              triggerHaptic('success');
            }

            if (msg.event === 'KYC_VERIFIED') {
              setKycStatus('verified');
              if (msg.data?.booking) {
                setConfirmedBooking(msg.data.booking);
              }
              triggerHaptic('success');
            }

            if (msg.event === 'ZONE_STATUS_CHANGED') {
              if (msg.zone_id === 'bareilly_up' || !msg.zone_id) {
                setIsZoneActive(!!msg.is_active);
                if (!msg.is_active) {
                  setZoneLockoutReason(msg.reason || 'Bidding in Bareilly, UP is currently paused by Platform Operations.');
                  setAuctionActive(false);
                } else {
                  setZoneLockoutReason('');
                }
                triggerHaptic('heavy');
              }
            }

            if (msg.event === 'EMERGENCY_CIRCUIT_BREAKER') {
              setIsZoneActive(false);
              setZoneLockoutReason(`🚨 EMERGENCY HALT: ${msg.reason || 'Platform Circuit Breaker Triggered'}`);
              setAuctionActive(false);
              setLiveOffers([]);
              triggerHaptic('heavy');
            }
          } catch (e) {
            console.error('Guest WS message error:', e);
          }
        };
        guestWsRef.current = ws;
      } catch (e) {
        setWsStatus('offline');
      }
    };

    connect();
    return () => {
      if (ws) ws.close();
    };
  }, []);

  // Timer countdown
  useEffect(() => {
    if (!auctionActive) return;
    const timer = setInterval(() => {
      setAuctionTimeLeft((prev) => {
        if (prev <= 1) {
          setAuctionActive(false);
          return 0;
        }
        return prev - 1;
      });

      setLiveOffers((prevOffers) =>
        prevOffers
          .map((o) => ({ ...o, ttl: Math.max(0, o.ttl - 1) }))
          .filter((o) => o.ttl > 0)
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [auctionActive]);

  const handleSelectHex = (hexOrId) => {
    const hexId = typeof hexOrId === 'string' ? hexOrId : hexOrId.id;
    const found = H3_ZONES.find(h => h.id === hexId);
    setSelectedHexId(hexId);
    if (found) {
      setBidPrice(found.recBid);
    }
    triggerHaptic('light');
  };

  const handleSelectHotelForBid = (hotel) => {
    if (hotel.basePrice) {
      setBidPrice(hotel.basePrice);
    }
    const hex = hotel.h3Index || hotel.h3_res8;
    if (hex) {
      setSelectedHexId(hex);
    }
    triggerHaptic('medium');
  };

  const handleCorridorChange = (mins) => {
    setCorridorMinutes(mins);
    const matchingHex = H3_ZONES.reduce((prev, curr) =>
      Math.abs(curr.corridorStep - mins) < Math.abs(prev.corridorStep - mins) ? curr : prev
    );
    handleSelectHex(matchingHex);
    triggerHaptic('light');
  };

  const getBidConfidence = () => {
    const ratio = bidPrice / selectedHex.recBid;
    if (ratio < 0.82) {
      return {
        label: 'Low Match Probability',
        color: 'text-rose-400',
        bg: 'bg-rose-500',
        border: 'border-rose-500/40',
        badgeBg: 'bg-rose-950/80',
        percent: 28,
        desc: 'Below 40% historical floor in this H3 cell. Expect rejections.'
      };
    }
    if (ratio < 0.98) {
      return {
        label: 'Negotiation Zone',
        color: 'text-amber-400',
        bg: 'bg-amber-400',
        border: 'border-amber-500/40',
        badgeBg: 'bg-amber-950/80',
        percent: 64,
        desc: 'Likely to trigger counter-offers or perk negotiations.'
      };
    }
    return {
      label: 'Instant Lock Zone',
      color: 'text-[#a3e635]',
      bg: 'bg-[#a3e635]',
      border: 'border-[#a3e635]/50',
      badgeBg: 'bg-lime-950/80',
      percent: 94,
      desc: 'Matches Auto-Accept floor rules of 6+ hotels in this hex.'
    };
  };

  const confidence = getBidConfidence();

  // BROADCAST BID
  const handleBroadcastBid = async () => {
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

    let auctionId = 'auc_' + Date.now();
    try {
      const res = await fetch(`${API_BASE}/api/v1/auctions/broadcast`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guest_id: GUEST_ID,
          latitude: selectedHex.lat || 28.3668,
          longitude: selectedHex.lng || 79.4317,
          room_type: 'deluxe',
          guest_offer_price: bidPrice,
          currency: 'INR',
          check_in_date: '2026-10-25',
          nights: 1,
          pre_auth_token: 'tok_preauth_upi_9988',
          k_ring_radius: 3,
          auction_ttl_seconds: 60
        })
      });

      if (res.status === 403) {
        const errData = await res.json().catch(() => ({}));
        setIsZoneActive(false);
        setZoneLockoutReason(errData.detail || 'Bidding paused in this location.');
        setAuctionActive(false);
        setGuestScreen('map');
        triggerHaptic('error');
        alert(`Bidding Rejected: ${errData.detail || 'Zone is not open for bidding'}`);
        return;
      }

      if (res.ok) {
        const data = await res.json();
        auctionId = data.auction_id;
        setCurrentAuctionId(auctionId);
      }
    } catch (e) {
      setCurrentAuctionId(auctionId);
    }
  };

  // LOCK OFFER & INITIATE YOUPI-PG PAYMENT
  const handleInitiatePayment = async (offer) => {
    triggerHaptic('medium');
    setIsProcessingPayment(true);
    setPaymentError(null);
    setLockedDeal(offer);

    try {
      const propertyId = offer.hotel?.id || offer.property_id || 'htl_1';
      const payload = {
        auction_id: currentAuctionId || `auc_${Date.now()}`,
        property_id: propertyId,
        guest_id: GUEST_ID,
        amount: offer.price,
        room_type: offer.allocated_room_type || offer.requested_room_type || offer.roomType || 'Deluxe',
        hold_id: offer.holdId || null
      };

      const res = await fetch(`${API_BASE}/api/v1/payments/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Failed to initialize YouPI payment order');
      }

      const orderData = await res.json();
      setPaymentOrder(orderData);
      setPaymentTtlSeconds(180);

      try {
        const qr = await QRCode.toDataURL(orderData.upi_intent_uri, {
          margin: 1,
          width: 200,
          color: { dark: '#000000', light: '#ffffff' }
        });
        setPaymentQrDataUrl(qr);
      } catch (qrErr) {
        console.warn('QR render note:', qrErr);
      }

      setPaymentModalOpen(true);
    } catch (e) {
      console.warn('Payment initiation note, falling back to direct accept:', e);
      handleLockOffer(offer);
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handleSimulateUpiSuccess = async (orderId) => {
    setIsProcessingPayment(true);
    triggerHaptic('success');
    try {
      const res = await fetch(`${API_BASE}/api/v1/payments/${orderId}/simulate-success`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      if (res.ok) {
        const data = await res.json();
        setPaymentModalOpen(false);
        if (data.booking) {
          setConfirmedBooking(data.booking);
        }
        setAuctionActive(false);
        setGuestDistanceMeters(1400);
        setGuestScreen('enroute');
      } else {
        const err = await res.json().catch(() => ({}));
        setPaymentError(err.detail || 'Simulation verification failed');
      }
    } catch (e) {
      setPaymentError('Network error connecting to payment gateway');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  // Direct Lock Offer Fallback
  const handleLockOffer = async (offer) => {
    triggerHaptic('success');
    setLockedDeal(offer);
    setAuctionActive(false);
    setGuestDistanceMeters(1400);
    setGuestScreen('enroute');

    if (currentAuctionId) {
      try {
        const res = await fetch(`${API_BASE}/api/v1/auctions/${currentAuctionId}/accept`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            offer_id: offer.id,
            guest_id: GUEST_ID
          })
        });
        if (res.ok) {
          const booking = await res.json();
          setConfirmedBooking(booking);
        }
      } catch (e) {
        console.warn('Accept call failed:', e);
      }
    }
  };

  const handleTelemetryChange = async (distance) => {
    setGuestDistanceMeters(distance);
    if (confirmedBooking?.booking_id) {
      try {
        await fetch(`${API_BASE}/api/v1/bookings/${confirmedBooking.booking_id}/telemetry`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ distance_meters: distance })
        });
      } catch (e) {
        // ignore
      }
    }
  };

  const handleRunEdgeKyc = async () => {
    setKycStatus('scanning');
    setTimeout(async () => {
      setKycStatus('verified');
      if (confirmedBooking?.booking_id) {
        try {
          const res = await fetch(`${API_BASE}/api/v1/bookings/${confirmedBooking.booking_id}/verify-kyc`, {
            method: 'POST'
          });
          if (res.ok) {
            const data = await res.json();
            setConfirmedBooking(data);
          }
        } catch (e) {
          console.warn('KYC call failed:', e);
        }
      }
    }, 2000);
  };

  return (
    <div className="min-h-screen bg-[#07090e] text-zinc-100 flex flex-col max-w-md mx-auto shadow-2xl relative">
      {/* Top Mobile Bar */}
      <header className="sticky top-0 z-40 bg-[#0d1017]/95 backdrop-blur-md border-b border-zinc-800 px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {onBackToHub && (
            <button
              onClick={onBackToHub}
              className="p-1 rounded-lg bg-zinc-800 text-zinc-300 hover:text-white mr-1"
              title="Back to Hub"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="w-7 h-7 rounded-lg bg-[#a3e635] flex items-center justify-center text-black font-black text-sm">
            in
          </div>
          <span className="font-bold text-white text-sm">InStay Mobile</span>
        </div>

        <div className="flex items-center gap-2 text-[10px] font-mono">
          <button
            id="install-app-btn"
            onClick={handleTriggerInstall}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#a3e635]/15 border border-[#a3e635]/40 text-[#a3e635] text-[10px] font-bold hover:bg-[#a3e635]/25 active:scale-95 transition cursor-pointer"
            title="Install InStay Mobile App"
          >
            <Download className="w-3 h-3" />
            <span>Install App</span>
          </button>

          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${
            wsStatus === 'connected'
              ? 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300'
              : 'bg-zinc-900 border-zinc-700 text-zinc-400'
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${wsStatus === 'connected' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
            <span>{wsStatus === 'connected' ? 'LIVE SYNC' : 'OFFLINE'}</span>
          </span>
        </div>
      </header>

      {/* Screen Switcher */}
      <div className="p-2 bg-[#0a0d14] border-b border-zinc-800/80 flex gap-1">
        <button
          onClick={() => setGuestScreen('map')}
          className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition ${
            guestScreen === 'map'
              ? 'bg-zinc-800 text-[#a3e635] border border-[#a3e635]/40 shadow'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          <span>1. Map & Bid</span>
        </button>
        <button
          onClick={() => setGuestScreen('auction')}
          className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition ${
            guestScreen === 'auction'
              ? 'bg-zinc-800 text-[#a3e635] border border-[#a3e635]/40 shadow'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Radio className="w-3.5 h-3.5" />
          <span>2. Live Auction</span>
          {liveOffers.length > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-[#a3e635] text-black text-[9px] font-black">
              {liveOffers.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setGuestScreen('enroute')}
          className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition ${
            guestScreen === 'enroute'
              ? 'bg-zinc-800 text-[#a3e635] border border-[#a3e635]/40 shadow'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          <Navigation className="w-3.5 h-3.5" />
          <span>3. En-Route</span>
        </button>
      </div>

      {/* Floating VoIP Overlay */}
      {voipCallActive && (
        <div className="mx-3 mt-2 p-2.5 rounded-2xl bg-emerald-950/95 border border-emerald-400/50 shadow-xl flex items-center justify-between z-30">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-400 flex items-center justify-center animate-pulse">
              <PhoneCall className="w-4 h-4 text-emerald-300" />
            </div>
            <div>
              <span className="text-xs font-bold text-white block">Front Desk • VoIP</span>
              <span className="text-[10px] font-mono text-emerald-300">WebRTC Encrypted</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setVoipMuted(!voipMuted)}
              className={`p-2 rounded-full ${voipMuted ? 'bg-amber-500 text-black' : 'bg-zinc-900 text-zinc-200'}`}
            >
              {voipMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => setVoipCallActive(false)}
              className="p-2 rounded-full bg-rose-600 text-white"
            >
              <PhoneOff className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* SCREEN 1: MAP & BID */}
      {guestScreen === 'map' && (
        <div className="flex-1 flex flex-col justify-between overflow-y-auto">
          {/* Bareilly Auto-Detected Location Pill & Google Maps Sync */}
          <div className="px-3 pt-2.5 pb-2 bg-[#090c13] flex items-center justify-between border-b border-zinc-800/80">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#a3e635] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#a3e635]"></span>
              </span>
              <span className="text-[11px] font-bold text-white truncate flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#a3e635] shrink-0" />
                <span>{userLocationLabel}</span>
              </span>
            </div>
            <button
              onClick={handleSyncGooglePlaces}
              disabled={isSyncingPlaces}
              className="px-2 py-0.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[#a3e635] border border-[#a3e635]/30 text-[10px] font-mono font-bold flex items-center gap-1 transition active:scale-95 shrink-0"
              title="Query Google Places API (New) for Bareilly hotels"
            >
              <RefreshCw className={`w-3 h-3 ${isSyncingPlaces ? 'animate-spin' : ''}`} />
              <span>{isSyncingPlaces ? 'Syncing...' : 'Google Maps Sync'}</span>
            </button>
          </div>

          {!isZoneActive && (
            <div className="mx-3 mt-2.5 p-3 rounded-2xl bg-red-950/90 border border-red-700/80 text-red-200 text-xs font-semibold flex items-center gap-2.5 shadow-lg animate-pulse">
              <ShieldAlert className="w-5 h-5 text-red-400 shrink-0" />
              <div className="flex-1">
                <div className="font-bold text-white text-[11px] uppercase tracking-wide">Market Paused by Admin</div>
                <div className="text-[11px] text-red-300 mt-0.5">{zoneLockoutReason || 'Bidding is currently disabled by Admin'}</div>
              </div>
            </div>
          )}

          <div className="p-3 bg-[#0f131c] border-b border-zinc-800/80">
            <div className="grid grid-cols-2 gap-1.5 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
              <button
                onClick={() => setStayMode('flash')}
                className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                  stayMode === 'flash' ? 'bg-[#a3e635] text-black shadow' : 'text-zinc-400'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Flash Stay (Walk-In)</span>
              </button>
              <button
                onClick={() => setStayMode('corridor')}
                className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                  stayMode === 'corridor' ? 'bg-[#a3e635] text-black shadow' : 'text-zinc-400'
                }`}
              >
                <Car className="w-3.5 h-3.5" />
                <span>En-Route Highway</span>
              </button>
            </div>
          </div>

          <BareillyInteractiveMap
            selectedHexId={selectedHexId}
            onSelectHex={handleSelectHex}
            hotelsList={hotelsList}
            stayMode={stayMode}
            corridorMinutes={corridorMinutes}
            onCorridorChange={handleCorridorChange}
            onSyncGooglePlaces={handleSyncGooglePlaces}
            isSyncingPlaces={isSyncingPlaces}
            onSelectHotelForBid={handleSelectHotelForBid}
            h3Zones={H3_ZONES}
          />


          {/* Bottom Sheet */}
          <div className="bg-[#11151f] border-t border-zinc-800 p-4 rounded-t-3xl space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#a3e635]" />
                  <span>{selectedHex.name}</span>
                </h3>
                <div className="flex items-center gap-2 mt-0.5">
                  <p className="text-[11px] text-zinc-400">
                    <strong className="text-white">{selectedHex.hotelsCount} Verified Hotels</strong> in cell
                  </p>
                  <button
                    onClick={() => setShowHotelsList(!showHotelsList)}
                    className="text-[10px] font-mono text-[#a3e635] hover:underline"
                  >
                    {showHotelsList ? 'Hide Hotels' : 'View Hotels'}
                  </button>
                </div>
              </div>
              <div className="text-right font-mono">
                <span className="text-[10px] text-zinc-400 block">REC. BID</span>
                <span className="text-sm font-bold text-[#a3e635]">₹{selectedHex.recBid}</span>
              </div>
            </div>

            {/* Expandable Verified Bareilly Hotels Drawer */}
            {showHotelsList && (
              <div className="max-h-40 overflow-y-auto space-y-1.5 p-2 rounded-xl bg-black/50 border border-zinc-800">
                {hotelsList.slice(0, 6).map((h) => (
                  <div key={h.id} className="flex items-center justify-between text-xs py-1 px-1.5 rounded-lg bg-zinc-900/60 border border-zinc-800/80">
                    <div className="min-w-0 pr-2">
                      <span className="font-bold text-white block truncate text-[11px]">{h.name}</span>
                      <span className="text-[10px] text-zinc-400">⭐ {h.rating} • {h.distance} ({h.eta})</span>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-[#a3e635] shrink-0">
                      ₹{h.basePrice}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div className="bg-zinc-900/90 border border-zinc-800 rounded-xl px-3 py-1.5 flex items-center justify-between text-xs">
                <span className="text-zinc-400">Rooms</span>
                <div className="flex items-center gap-2 font-mono">
                  <button onClick={() => setRoomCount(Math.max(1, roomCount - 1))} className="w-5 h-5 rounded bg-zinc-800">-</button>
                  <span className="font-bold">{roomCount}</span>
                  <button onClick={() => setRoomCount(roomCount + 1)} className="w-5 h-5 rounded bg-zinc-800">+</button>
                </div>
              </div>
              <div className="bg-zinc-900/90 border border-zinc-800 rounded-xl px-3 py-1.5 flex items-center justify-between text-xs">
                <span className="text-zinc-400">Guests</span>
                <div className="flex items-center gap-2 font-mono">
                  <button onClick={() => setGuestCount(Math.max(1, guestCount - 1))} className="w-5 h-5 rounded bg-zinc-800">-</button>
                  <span className="font-bold">{guestCount}</span>
                  <button onClick={() => setGuestCount(guestCount + 1)} className="w-5 h-5 rounded bg-zinc-800">+</button>
                </div>
              </div>
            </div>

            {/* Stepper */}
            <div className={`p-3 rounded-2xl border ${confidence.border} bg-zinc-900/70`}>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-mono uppercase text-zinc-400">Your Offer</span>
                <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${confidence.badgeBg} ${confidence.color}`}>
                  {confidence.label} ({confidence.percent}%)
                </span>
              </div>

              <div className="flex items-center justify-between my-1">
                <button
                  onClick={() => {
                    setBidPrice(Math.max(1000, bidPrice - 100));
                    triggerHaptic('light');
                  }}
                  className="w-10 h-10 rounded-xl bg-zinc-800 text-white font-bold text-lg active:scale-95"
                >
                  -
                </button>
                <span className="text-3xl font-black font-mono text-white">₹{bidPrice.toLocaleString()}</span>
                <button
                  onClick={() => {
                    setBidPrice(bidPrice + 100);
                    triggerHaptic('light');
                  }}
                  className="w-10 h-10 rounded-xl bg-zinc-800 text-white font-bold text-lg active:scale-95"
                >
                  +
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5 mt-2">
                {[-200, -100, +100, +250].map((delta) => (
                  <button
                    key={delta}
                    onClick={() => {
                      setBidPrice(Math.max(1000, bidPrice + delta));
                      triggerHaptic('light');
                    }}
                    className="py-1 rounded-lg bg-zinc-800 text-[11px] font-mono font-semibold text-zinc-200 border border-zinc-700"
                  >
                    {delta > 0 ? `+₹${delta}` : `-₹${Math.abs(delta)}`}
                  </button>
                ))}
              </div>

              <div className="mt-2">
                <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
                  <div className={`h-full ${confidence.bg} transition-all duration-300`} style={{ width: `${confidence.percent}%` }} />
                </div>
              </div>
            </div>

            <button
              onClick={handleBroadcastBid}
              disabled={!isZoneActive}
              className={`w-full py-3.5 rounded-2xl font-black text-sm tracking-wide flex items-center justify-center gap-2 transition ${
                isZoneActive
                  ? 'bg-[#a3e635] text-black shadow-[0_0_20px_rgba(163,230,53,0.3)] active:scale-95'
                  : 'bg-zinc-800 text-zinc-500 cursor-not-allowed border border-zinc-700'
              }`}
            >
              <Radio className={`w-4 h-4 ${isZoneActive ? 'animate-pulse' : ''}`} />
              <span>{isZoneActive ? 'BROADCAST BID (60s)' : 'BIDDING PAUSED BY ADMIN'}</span>
            </button>
          </div>
        </div>
      )}

      {/* SCREEN 2: AUCTION */}
      {guestScreen === 'auction' && (
        <div className="flex-1 flex flex-col justify-between p-3 space-y-3 overflow-y-auto">
          <div className="p-3 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-white block">Broadcasting ₹{bidPrice.toLocaleString()}</span>
              <span className="text-[10px] text-zinc-400 font-mono">Zone: {selectedHex.name}</span>
            </div>
            <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-zinc-800 text-[#a3e635]">
              00:{String(auctionTimeLeft).padStart(2, '0')}
            </span>
          </div>

          <div className="flex-1 space-y-2.5">
            {liveOffers.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-center p-6 border border-dashed border-zinc-800 rounded-2xl">
                <Radio className="w-8 h-8 text-[#a3e635] mb-2 animate-pulse" />
                <h4 className="text-sm font-bold text-white">Pinging {selectedHex.hotelsCount} Hotels in H3 Zone...</h4>
                <p className="text-xs text-zinc-400 mt-1">Waiting for hotel desks to accept or counter your offer.</p>
              </div>
            ) : (
              liveOffers.map((offer) => {
                const isInstant = offer.type === 'instant';
                const ttlPercent = Math.round((offer.ttl / offer.maxTtl) * 100);
                return (
                  <div
                    key={offer.id}
                    className={`p-3.5 rounded-2xl border transition-all ${
                      isInstant ? 'bg-gradient-to-b from-lime-950/40 to-zinc-900 border-[#a3e635]' : 'bg-zinc-900 border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className={`text-[10px] font-mono uppercase font-bold px-2 py-0.5 rounded ${
                        isInstant ? 'bg-[#a3e635] text-black' : 'bg-sky-500/20 text-sky-300'
                      }`}>
                        {isInstant ? '⚡ INSTANT MATCH' : '💬 HOTEL COUNTER'}
                      </span>
                      <span className="text-[10px] font-mono text-zinc-400">TTL: {offer.ttl}s</span>
                    </div>

                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-white">{offer.hotel.name}</h4>
                        <p className="text-[11px] text-zinc-400">⭐ {offer.hotel.rating} • {offer.hotel.distance} ({offer.hotel.eta})</p>
                        <span className="text-[10px] font-mono text-zinc-300 bg-zinc-800 px-1.5 py-0.5 rounded mt-1 inline-block">
                          {offer.hotel.roomType}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-xl font-black font-mono text-white">₹{offer.price.toLocaleString()}</span>
                        <span className="block text-[10px] text-zinc-500 line-through">₹{offer.hotel.basePrice}</span>
                      </div>
                    </div>

                    {/* Complimentary Tier Upgrade Badge */}
                    {offer.is_complimentary_upgrade && (
                      <div className="mt-2.5 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-emerald-950/80 via-amber-950/40 to-emerald-950/80 border border-emerald-500/50 text-emerald-300 text-[11px] font-semibold flex items-center gap-1.5 shadow-sm">
                        <span className="text-amber-400">🚀</span>
                        <span>
                          <strong className="text-emerald-200">FREE UPGRADE:</strong> Allocated {offer.allocated_room_type || 'Executive'} Room at {offer.requested_room_type || 'Deluxe'} Price
                        </span>
                      </div>
                    )}

                    {offer.perk && (
                      <div className="mt-2 px-2 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        <span>{offer.perk}</span>
                      </div>
                    )}

                    <div className="mt-2 h-1 w-full bg-zinc-800 rounded-full overflow-hidden">
                      <div className={`h-full ${offer.ttl < 15 ? 'bg-rose-500' : 'bg-[#a3e635]'}`} style={{ width: `${ttlPercent}%` }} />
                    </div>

                    <button
                      onClick={() => handleInitiatePayment(offer)}
                      disabled={isProcessingPayment}
                      className="mt-3 w-full py-2.5 rounded-xl bg-gradient-to-r from-[#a3e635] to-emerald-400 hover:opacity-95 text-black font-black text-xs flex items-center justify-center gap-1.5 shadow-lg active:scale-95 cursor-pointer transition disabled:opacity-50"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>LOCK & PAY ₹{offer.price} (UPI)</span>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* SCREEN 3: ENROUTE */}
      {guestScreen === 'enroute' && (
        <div className="flex-1 flex flex-col justify-between p-3.5 space-y-3 overflow-y-auto">
          <div className="p-3 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-mono uppercase text-emerald-400 font-bold block">✓ ESCROW LOCKED</span>
              <h3 className="text-sm font-bold text-white">{confirmedBooking?.property_name || lockedDeal?.hotel?.name || 'Lemon Tree Premier'}</h3>
              <p className="text-[11px] text-zinc-300">Rate: <strong className="text-[#a3e635]">₹{confirmedBooking?.agreed_price || lockedDeal?.price || bidPrice}</strong></p>
            </div>
            <button
              onClick={() => setVoipCallActive(!voipCallActive)}
              className="px-3 py-2 rounded-xl bg-emerald-500 text-black font-bold text-xs flex items-center gap-1.5 cursor-pointer hover:bg-emerald-400"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>VoIP</span>
            </button>
          </div>

          <div className="p-3.5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-white flex items-center gap-1">
                <Navigation className="w-3.5 h-3.5 text-sky-400" />
                <span>Geofence Simulator</span>
              </span>
              <span className="font-mono text-[#a3e635] font-bold">
                {guestDistanceMeters <= 150 ? 'INSIDE 150m GEOFENCE!' : `${guestDistanceMeters}m to Lobby`}
              </span>
            </div>
            <input
              type="range"
              min="20"
              max="1500"
              step="20"
              value={guestDistanceMeters}
              onChange={(e) => {
                const dist = Number(e.target.value);
                setGuestDistanceMeters(dist);
                handleTelemetryChange(dist);
              }}
              className="w-full accent-[#a3e635] cursor-pointer h-1.5 bg-zinc-800 rounded-lg"
            />
          </div>

          <div className="p-3.5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-2">
            <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-[#a3e635]" />
              <span>Zero-Wait Edge KYC</span>
            </h4>
            {kycStatus === 'pending' && (
              <button
                onClick={handleRunEdgeKyc}
                className="w-full py-2.5 rounded-xl bg-zinc-800 border border-[#a3e635]/40 text-[#a3e635] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer hover:bg-zinc-700 transition"
              >
                <Eye className="w-4 h-4" />
                <span>Run Edge Face Liveness (2s)</span>
              </button>
            )}
            {kycStatus === 'scanning' && (
              <div className="p-3 rounded-xl bg-black/60 border border-[#a3e635]/40 text-center text-xs font-mono text-[#a3e635] flex items-center justify-center gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Scanning face landmarks & attestation...</span>
              </div>
            )}
            {kycStatus === 'verified' && (
              <div className="p-2.5 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-xs text-emerald-300 font-semibold flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Biometric KYC Attested & Signed</span>
                </div>
                <span className="text-[10px] font-mono text-emerald-400/80 bg-emerald-900/40 px-1.5 py-0.5 rounded">SHA256: 7F29...E91</span>
              </div>
            )}
          </div>

          <div className={`p-4 rounded-2xl border text-center transition-all ${
            isCheckedIn
              ? 'bg-gradient-to-b from-emerald-950/60 to-black border-emerald-400 shadow-[0_0_25px_rgba(16,185,129,0.3)]'
              : guestDistanceMeters <= 150 || kycStatus === 'verified'
              ? 'bg-lime-950/30 border-[#a3e635]'
              : 'bg-zinc-900 border-zinc-800'
          }`}>
            <div className="flex items-center justify-center gap-2 mb-2">
              <QrCode className={`w-6 h-6 ${isCheckedIn ? 'text-emerald-400 animate-bounce' : 'text-[#a3e635]'}`} />
              <span className="text-sm font-bold text-white">
                {isCheckedIn ? '🎉 Digital Room Key Unlocked!' : 'Digital Lobby Keycard Pass'}
              </span>
            </div>

            {isCheckedIn ? (
              <div className="space-y-3">
                <div className="p-3 bg-black/80 rounded-xl border border-emerald-500/50 inline-block shadow-inner">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(confirmedBooking?.room_access_key || 'INSTAY_ROOM_ACCESS_' + (confirmedBooking?.assigned_room || '304'))}&color=10-185-129&bgcolor=000`}
                    alt="Digital Room Key QR"
                    className="w-28 h-28 mx-auto rounded-lg shadow"
                  />
                </div>
                <div className="flex items-center justify-center gap-3 text-xs font-mono">
                  <span className="text-zinc-400">Assigned Room:</span>
                  <span className="text-xl font-black text-emerald-400 bg-emerald-950/80 px-3 py-0.5 rounded-lg border border-emerald-500/40">
                    {confirmedBooking?.assigned_room ? (confirmedBooking.assigned_room.startsWith('Room') ? confirmedBooking.assigned_room : `Room ${confirmedBooking.assigned_room}`) : 'Room #304'}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-300">
                  Tap your phone or scan at door scanner. WiFi, AC & power automatically enabled.
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="inline-block px-3 py-1 rounded bg-black/60 border border-zinc-700 font-mono text-xs text-[#a3e635]">
                  TOKEN: {confirmedBooking?.booking_id || 'Aegis-H3-99481A'}
                </div>
                <p className="text-[11px] text-zinc-400">
                  {guestDistanceMeters <= 150
                    ? 'Front desk alerted of your arrival. Awaiting 1-click key release.'
                    : 'Approach within 150m to trigger autonomous priority check-in.'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PWA / Mobile Install Instructions Modal */}
      {showInstallHelp && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => setShowInstallHelp(false)}
        >
          <div
            className="bg-[#111722] border border-zinc-700 rounded-3xl p-6 max-w-xs w-full space-y-4 shadow-2xl text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#a3e635]/20 border border-[#a3e635]/40 flex items-center justify-center text-[#a3e635]">
                <Download className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-white text-sm">Install InStay App</h4>
                <p className="text-[11px] text-zinc-400">Add to your Phone Home Screen</p>
              </div>
            </div>

            <div className="space-y-3 text-xs text-zinc-300">
              <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1">
                <span className="font-bold text-[#a3e635] text-[11px] block">🍎 For Apple iPhone (iOS Safari):</span>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  1. Tap the <strong>Share</strong> icon (square with arrow) at the bottom.<br />
                  2. Scroll down and tap <strong>"Add to Home Screen"</strong>.<br />
                  3. Tap <strong>Add</strong> in the top right.
                </p>
              </div>

              <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1">
                <span className="font-bold text-[#a3e635] text-[11px] block">🤖 For Android (Chrome):</span>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  1. Tap the <strong>three dots (⋮)</strong> menu in Chrome.<br />
                  2. Tap <strong>"Install app"</strong> or <strong>"Add to Home screen"</strong>.
                </p>
              </div>
            </div>

            <button
              onClick={() => setShowInstallHelp(false)}
              className="w-full py-2.5 rounded-xl bg-[#a3e635] text-black font-bold text-xs shadow hover:bg-[#bef264] active:scale-95 transition"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* YOUPI-PG ESCROW PAYMENT SHEET MODAL */}
      {paymentModalOpen && paymentOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 animate-in fade-in"
          onClick={() => setPaymentModalOpen(false)}
        >
          <div
            className="bg-[#0b0e14] border border-emerald-500/40 rounded-3xl p-5 max-w-sm w-full space-y-4 shadow-[0_0_50px_rgba(16,185,129,0.2)] text-left relative"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/50 flex items-center justify-center text-emerald-400">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-black text-white text-sm flex items-center gap-1.5">
                    <span>YouPI-PG Escrow</span>
                    <span className="text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-700/60 px-1.5 py-0.2 rounded-full font-mono">
                      0% FEE
                    </span>
                  </h4>
                  <p className="text-[10px] text-zinc-400">Instant Peer-to-Peer UPI Settlement</p>
                </div>
              </div>
              {/* 180s Countdown Badge */}
              <div className={`px-2.5 py-1 rounded-xl border flex items-center gap-1.5 font-mono text-xs font-bold ${
                paymentTtlSeconds < 30
                  ? 'bg-rose-950/80 border-rose-600 text-rose-300 animate-pulse'
                  : 'bg-zinc-900 border-zinc-700 text-emerald-400'
              }`}>
                <Clock className="w-3.5 h-3.5" />
                <span>{Math.floor(paymentTtlSeconds / 60)}:{String(paymentTtlSeconds % 60).padStart(2, '0')}</span>
              </div>
            </div>

            {/* Hotel & Tier Summary */}
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-3 flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-mono text-zinc-400 block">Selected Property</span>
                <span className="font-bold text-white text-xs block">{lockedDeal?.hotel?.name || 'Bareilly Partner Hotel'}</span>
                <span className="text-[11px] text-emerald-400 font-semibold">{lockedDeal?.allocated_room_type || lockedDeal?.roomType || 'Deluxe Room'}</span>
              </div>
              <div className="text-right">
                <span className="text-[10px] uppercase font-mono text-zinc-400 block">Total Due</span>
                <span className="font-black font-mono text-lg text-[#a3e635]">
                  ₹{paymentOrder.taxes_and_splits?.total_amount_payable || paymentOrder.amount}
                </span>
              </div>
            </div>

            {/* QR Code and VPA */}
            <div className="text-center bg-black/40 border border-zinc-800/80 rounded-2xl p-3.5 space-y-2.5">
              <div className="inline-block p-2 bg-white rounded-xl shadow-lg">
                {paymentQrDataUrl ? (
                  <img src={paymentQrDataUrl} alt="UPI QR Code" className="w-36 h-36 mx-auto" />
                ) : (
                  <div className="w-36 h-36 flex items-center justify-center text-zinc-400 text-xs">Generating QR...</div>
                )}
              </div>
              <div className="flex items-center justify-center gap-2">
                <span className="text-[11px] font-mono text-zinc-300 bg-zinc-900 px-2 py-1 rounded-lg border border-zinc-800">
                  instay.escrow@icici
                </span>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText('instay.escrow@icici');
                    setCopiedVpa(true);
                    setTimeout(() => setCopiedVpa(false), 2000);
                  }}
                  className="p-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
                  title="Copy VPA"
                >
                  {copiedVpa ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-[10px] text-zinc-400">Scan using any UPI App (GPay, PhonePe, Paytm, CRED)</p>
            </div>

            {/* Tax & Slab Breakdown */}
            <div className="bg-zinc-950/80 border border-zinc-800 rounded-xl p-2.5 space-y-1 text-[11px] font-mono">
              <div className="flex justify-between text-zinc-400">
                <span>Room Tariff (Net Bid):</span>
                <span>₹{paymentOrder.taxes_and_splits?.room_tariff || paymentOrder.amount}</span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>Statutory GST ({paymentOrder.taxes_and_splits?.gst_rate}% slab):</span>
                <span>+ ₹{paymentOrder.taxes_and_splits?.gst_amount}</span>
              </div>
              <div className="flex justify-between text-emerald-400 font-bold border-t border-zinc-800 pt-1">
                <span>YouPI Gateway Surcharge:</span>
                <span>₹0 (0% Surcharge)</span>
              </div>
            </div>

            {/* Error Message */}
            {paymentError && (
              <div className="p-2 rounded-xl bg-red-950/80 border border-red-700 text-red-200 text-[11px] font-mono">
                {paymentError}
              </div>
            )}

            {/* Actions */}
            <div className="space-y-2">
              <a
                href={paymentOrder.upi_intent_uri}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-[#a3e635] hover:opacity-95 text-black font-black text-xs flex items-center justify-center gap-2 shadow-lg cursor-pointer transition active:scale-95"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open in UPI App (GPay / PhonePe / Paytm)</span>
              </a>

              <button
                onClick={() => handleSimulateUpiSuccess(paymentOrder.order_id)}
                disabled={isProcessingPayment}
                className="w-full py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-emerald-500/40 text-emerald-300 font-mono text-xs flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
              >
                {isProcessingPayment ? (
                  <RefreshCw className="w-3 h-3 animate-spin" />
                ) : (
                  <Zap className="w-3 h-3 text-emerald-400" />
                )}
                <span>Simulate Instant UPI Capture (Sandbox)</span>
              </button>

              <button
                onClick={() => setPaymentModalOpen(false)}
                className="w-full py-1 text-center text-[11px] font-mono text-zinc-500 hover:text-zinc-300 cursor-pointer"
              >
                Cancel & return to bids
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
