// useGuestAppLogic.ts — Location-agnostic Guest Discovery & Reverse Auction v7.1
import { useState, useEffect, useCallback, useRef } from 'react';
import QRCode from 'qrcode';
import { triggerHaptic } from '@/utils/haptics';
import {
  API_BASE,
  buildApiHeaders,
  createAuthenticatedSocket,
  decodeJwtSub,
  haversineKm,
  isJwtExpired,
  parseApiError,
} from '@/config/api';
import { useAuth } from '@/hooks/useAuth';
import type {
  BidConfidence,
  CanonicalRoomTier,
  ConfirmedBooking,
  DiscoveryLocation,
  DiscoveryZone,
  GuestScreenType,
  HotelItem,
  LiveOffer,
} from './types';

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
  amount?: string | number;
  hold_id?: string;
  razorpay_key_id?: string;
  gateway_key_id?: string;
  use_razorpay_checkout?: boolean;
  [key: string]: unknown;
}

const DEFAULT_FALLBACK_COORDS = {
  lat: 20.5937,
  lng: 78.9629,
  label: 'Select a city or enable GPS',
  isRealGps: false,
};

export function useGuestAppLogic() {
  const { guestToken: authGuestToken, loginGuest } = useAuth();

  // --- Screen & Discovery State ---
  const [guestScreen, setGuestScreen] = useState<GuestScreenType>('map');
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);
  const [stayMode, setStayMode] = useState<string>('tonight');
  const [roomTier, setRoomTier] = useState<CanonicalRoomTier>('Deluxe');
  const [radiusKm, setRadiusKm] = useState<number>(15);
  const [bidPrice, setBidPrice] = useState<number>(2400);
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [roomCount, setRoomCount] = useState<number>(1);
  const [guestCount, setGuestCount] = useState<number>(2);
  const [showHotelsList, setShowHotelsList] = useState<boolean>(false);

  // Location & Global Markets
  const [userCoords, setUserCoords] = useState<{
    lat: number;
    lng: number;
    label: string;
    isRealGps: boolean;
  }>(DEFAULT_FALLBACK_COORDS);
  const [locatingGps, setLocatingGps] = useState<boolean>(false);
  const [availableZones, setAvailableZones] = useState<DiscoveryZone[]>([]);
  const [selectedZoneId, setSelectedZoneId] = useState<string>('');
  const [marketActive, setMarketActive] = useState<boolean>(false);
  const [activeHotelsCount, setActiveHotelsCount] = useState<number>(0);
  const [businessDate, setBusinessDate] = useState<string>('');
  const [isDiscovering, setIsDiscovering] = useState<boolean>(false);
  const [hotelsList, setHotelsList] = useState<HotelItem[]>([]);

  // Auction & Offers State
  const [auctionTimeLeft, setAuctionTimeLeft] = useState<number>(60);
  const [liveOffers, setLiveOffers] = useState<LiveOffer[]>([]);
  const [lockedDeal, setLockedDeal] = useState<LiveOffer | null>(null);
  const [kycStatus, setKycStatus] = useState<'pending' | 'scanning' | 'verified'>('pending');
  const [guestDistanceMeters, setGuestDistanceMeters] = useState<number>(650);
  const [isCheckedIn, setIsCheckedIn] = useState<boolean>(false);
  const [voipCallActive, setVoipCallActive] = useState<boolean>(false);
  const [voipMuted, setVoipMuted] = useState<boolean>(false);

  // Guest Recounter State
  const [recounterOpenForId, setRecounterOpenForId] = useState<string | null>(null);
  const [recounterPrice, setRecounterPrice] = useState<string>('');
  const [recounterSentMap, setRecounterSentMap] = useState<Record<string, number>>({});

  // Backend Session & Status State
  const [guestToken, setGuestToken] = useState<string>(() => {
    const raw = authGuestToken || sessionStorage.getItem('instay_guest_token') || '';
    if (raw && isJwtExpired(raw)) {
      sessionStorage.removeItem('instay_guest_token');
      return '';
    }
    return raw;
  });
  const [guestPhone, setGuestPhone] = useState<string>(
    () => sessionStorage.getItem('instay_guest_phone') || '',
  );
  const [isGuestLoggedIn, setIsGuestLoggedIn] = useState<boolean>(() => {
    const raw = authGuestToken || sessionStorage.getItem('instay_guest_token') || '';
    return Boolean(raw && !isJwtExpired(raw));
  });
  const [showOtpModal, setShowOtpModal] = useState<boolean>(false);
  const [otpStep, setOtpStep] = useState<'phone' | 'otp'>('phone');
  const [guestOtp, setGuestOtp] = useState<string>('');
  const [otpModalError, setOtpModalError] = useState<string | null>(null);
  const [otpModalLoading, setOtpModalLoading] = useState<boolean>(false);
  const [activeAuctionId, setActiveAuctionId] = useState<string | null>(null);
  const [wsStatus, setWsStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'offline'>('offline');
  const [confirmedBooking, setConfirmedBooking] = useState<ConfirmedBooking | null>(null);
  const [zoneLockoutReason, setZoneLockoutReason] = useState<string | null>(null);
  const [uiNotice, setUiNotice] = useState<{ message: string; tone: 'info' | 'error' | 'success' } | null>(null);

  // Payment / Escrow / Razorpay Checkout State
  const [paymentModalOpen, setPaymentModalOpen] = useState<boolean>(false);
  const [paymentOrder, setPaymentOrder] = useState<PaymentOrder | null>(null);
  const [paymentTtlSeconds, setPaymentTtlSeconds] = useState<number>(180);
  const [paymentQrDataUrl, setPaymentQrDataUrl] = useState<string>('');
  const [isProcessingPayment, setIsProcessingPayment] = useState<boolean>(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [copiedVpa, setCopiedVpa] = useState<boolean>(false);
  const [b2bGstEnabled, setB2bGstEnabled] = useState<boolean>(false);
  const [b2bCompanyName, setB2bCompanyName] = useState<string>('');
  const [b2bGstin, setB2bGstin] = useState<string>('');
  const [razorpayOrderId, setRazorpayOrderId] = useState<string | null>(null);
  const [razorpayAmountPaise, setRazorpayAmountPaise] = useState<number | null>(null);
  const [useRazorpayCheckout, setUseRazorpayCheckout] = useState<boolean>(false);

  // PWA Install Prompt
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<{
    prompt: () => void;
    userChoice: Promise<{ outcome: string }>;
  } | null>(null);
  const [showInstallHelp, setShowInstallHelp] = useState<boolean>(false);

  const hotelsListRef = useRef<HotelItem[]>([]);
  hotelsListRef.current = hotelsList;

  const notify = useCallback((message: string, tone: 'info' | 'error' | 'success' = 'info') => {
    setUiNotice({ message, tone });
    setTimeout(() => {
      setUiNotice((curr) => (curr?.message === message ? null : curr));
    }, 5000);
  }, []);

  // Sync token changes from useAuth
  useEffect(() => {
    if (authGuestToken && !isJwtExpired(authGuestToken)) {
      if (authGuestToken !== guestToken) {
        setGuestToken(authGuestToken);
        setIsGuestLoggedIn(true);
      }
    } else if (!authGuestToken && guestToken && isJwtExpired(guestToken)) {
      setGuestToken('');
      setIsGuestLoggedIn(false);
    }
  }, [authGuestToken, guestToken]);

  // Derived location summary object
  const recommendedBid = hotelsList.length > 0
    ? Math.max(
        1200,
        Math.min(
          7800,
          Math.round(
            hotelsList.reduce((acc, h) => acc + (h.basePrice || 2200), 0) / hotelsList.length / 50,
          ) * 50,
        ),
      )
    : 2200;

  const selectedLocation: DiscoveryLocation = {
    id: selectedZoneId || 'gps_current',
    name: userCoords.label,
    lat: userCoords.lat,
    lng: userCoords.lng,
    radiusKm,
    hotelsCount: activeHotelsCount,
    recBid: recommendedBid,
    isRealGps: userCoords.isRealGps,
  };

  // --- Helpers ---
  const getConfidence = useCallback(
    (price: number): BidConfidence => {
      const ratio = price / Math.max(recommendedBid, 1200);
      if (ratio >= 1.05) {
        return {
          label: 'High Match Likelihood',
          color: 'text-[#1F6F54]',
          bg: 'bg-[#1F6F54]/10',
          border: 'border-[#1F6F54]/30',
          badgeBg: 'bg-[#1F6F54]',
          percent: 88,
        };
      }
      if (ratio >= 0.85) {
        return {
          label: 'Competitive Bid',
          color: 'text-[#B45309]',
          bg: 'bg-[#B45309]/10',
          border: 'border-[#B45309]/30',
          badgeBg: 'bg-[#B45309]',
          percent: 62,
        };
      }
      return {
        label: 'Below Area Median',
        color: 'text-[#C25E3A]',
        bg: 'bg-[#C25E3A]/10',
        border: 'border-[#C25E3A]/30',
        badgeBg: 'bg-[#C25E3A]',
        percent: 34,
      };
    },
    [recommendedBid],
  );

  const confidence = getConfidence(bidPrice);

  const resolveOfferHotel = useCallback((raw: Record<string, unknown>): HotelItem => {
    const propertyId = String(raw.property_id || raw.id || '');
    const existing = hotelsListRef.current.find((h) => h.id === propertyId);
    if (existing) return existing;

    const distanceNum = typeof raw.distance_km === 'number' ? raw.distance_km : undefined;
    return {
      id: propertyId || `prop_${Date.now()}`,
      name: String(raw.property_name || raw.name || 'Verified Partner Hotel'),
      stars: Number(raw.star_rating || raw.stars || 4),
      rating: Number(raw.rating || raw.star_rating || 4.5),
      reviews: Number(raw.review_count || 0),
      latitude: Number(raw.latitude || userCoords.lat),
      longitude: Number(raw.longitude || userCoords.lng),
      address: String(raw.address || raw.city || 'Verified Partner Property'),
      city: raw.city ? String(raw.city) : undefined,
      contact_phone: String(raw.contact_phone || ''),
      distance: distanceNum !== undefined ? `${distanceNum.toFixed(1)} km` : 'Nearby',
      distance_km: distanceNum,
      eta: distanceNum !== undefined ? `${Math.max(4, Math.round(distanceNum * 2.5))} min` : '10 min',
      roomType: String(raw.allocated_room_type || raw.room_type || roomTier),
      vacantRooms: Number(raw.available_rooms || 2),
      basePrice: Number(raw.offered_price || (raw.offered_price_paise ? Number(raw.offered_price_paise) / 100 : bidPrice)),
    };
  }, [bidPrice, roomTier, userCoords.lat, userCoords.lng]);

  // --- 1. Fetch Location-Agnostic Nearby Discovery ---
  const fetchNearbyDiscovery = useCallback(
    async (lat: number, lng: number, radius: number, tier?: CanonicalRoomTier | '') => {
      setIsDiscovering(true);
      try {
        const qs = new URLSearchParams({
          lat: String(lat),
          lng: String(lng),
          radius_km: String(radius),
        });
        if (tier) {
          qs.set('room_tier', tier);
        }
        const res = await fetch(`${API_BASE}/api/v1/discovery/nearby?${qs.toString()}`, {
          headers: buildApiHeaders(guestToken || undefined),
        });
        if (!res.ok) {
          if (res.status === 429) {
            notify(await parseApiError(res, 'Too many discovery requests. Please retry shortly.'), 'error');
          }
          setMarketActive(false);
          setActiveHotelsCount(0);
          setHotelsList([]);
          return;
        }
        const data = (await res.json()) as {
          market_active?: boolean;
          active_hotels_count?: number;
          radius_km?: number;
          business_date?: string;
          hotels?: Record<string, unknown>[];
        };

        const rawHotels = Array.isArray(data.hotels) ? data.hotels : [];
        const mapped: HotelItem[] = rawHotels.map((h) => {
          const hLat = Number(h.latitude ?? h.lat ?? lat);
          const hLng = Number(h.longitude ?? h.lng ?? lng);
          const dist =
            typeof h.distance_km === 'number'
              ? Number(h.distance_km)
              : haversineKm(lat, lng, hLat, hLng);

          const startPaise = Number(
            h.starting_price_paise ?? h.min_floor_paise ?? h.base_floor_paise ?? 0,
          );
          const basePrice =
            startPaise > 0
              ? Math.round(startPaise / 100)
              : Number(h.starting_price || h.base_price || 2200);

          const tiersRaw = h.available_tiers || h.room_tiers;
          const availableTiers = Array.isArray(tiersRaw)
            ? tiersRaw.map((t) => (typeof t === 'string' ? t : String((t as Record<string, unknown>).tier_name || '')))
                .filter(Boolean)
            : [];

          return {
            id: String(h.property_id || h.id),
            name: String(h.name || h.property_name || 'Partner Hotel'),
            stars: Math.min(5, Math.max(1, Math.round(Number(h.star_rating || h.rating || 4)))),
            rating: Number(h.star_rating || h.rating || 4.4),
            reviews: Number(h.review_count || h.reviews || 0),
            latitude: hLat,
            longitude: hLng,
            address: String(h.address || h.city || ''),
            city: h.city ? String(h.city) : undefined,
            state: h.state ? String(h.state) : undefined,
            contact_phone: String(h.contact_phone || ''),
            distance: `${dist.toFixed(1)} km`,
            distance_km: dist,
            eta: `${Math.max(4, Math.round(dist * 2.5))} min`,
            roomType: availableTiers[0] || (tier || 'Deluxe'),
            availableTiers,
            vacantRooms: Number(h.available_rooms ?? h.vacant_rooms ?? 3),
            basePrice,
            startingPricePaise: startPaise || basePrice * 100,
          };
        });

        const count = typeof data.active_hotels_count === 'number' ? data.active_hotels_count : mapped.length;
        const isLive = Boolean(data.market_active) || count >= 1;

        setHotelsList(mapped);
        setActiveHotelsCount(count);
        setMarketActive(isLive);
        setBusinessDate(data.business_date || '');
        if (isLive) {
          setZoneLockoutReason(null);
        }
      } catch {
        setMarketActive(false);
        setActiveHotelsCount(0);
        setHotelsList([]);
      } finally {
        setIsDiscovering(false);
      }
    },
    [guestToken, notify],
  );

  // --- 2. Detect Guest GPS or Fallback to Active Global Zones ---
  const locateViaGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      notify('Geolocation is unavailable in this browser. Choose a city from the selector.', 'info');
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingGps(false);
        setSelectedZoneId('');
        setUserCoords({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          label: 'Current GPS Location',
          isRealGps: true,
        });
      },
      () => {
        setLocatingGps(false);
        notify('Location access declined. Select any active city below.', 'info');
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 60000 },
    );
  }, [notify]);

  // Initial load: fetch active zones + attempt GPS
  useEffect(() => {
    let cancelled = false;

    const deduplicateZones = (rawZones: DiscoveryZone[]): DiscoveryZone[] => {
      const byCity = new Map<string, DiscoveryZone>();
      for (const z of rawZones) {
        const key = (z.city_name || z.zone_id || '').trim().toLowerCase();
        if (!key) continue;
        const existing = byCity.get(key);
        if (!existing) {
          byCity.set(key, z);
          continue;
        }
        const existingActive = Number(
          (existing as unknown as Record<string, unknown>).active_hotels ??
            existing.active_hotels_count ??
            0,
        );
        const nextActive = Number(
          (z as unknown as Record<string, unknown>).active_hotels ??
            z.active_hotels_count ??
            0,
        );
        const existingTotal = Number(
          (existing as unknown as Record<string, unknown>).total_hotels ?? 0,
        );
        const nextTotal = Number(
          (z as unknown as Record<string, unknown>).total_hotels ?? 0,
        );
        if (
          nextActive > existingActive ||
          (nextActive === existingActive && nextTotal > existingTotal) ||
          (nextActive === existingActive && !existing.is_active && z.is_active)
        ) {
          byCity.set(key, z);
        }
      }
      return Array.from(byCity.values());
    };

    const pickPreferredZone = (zones: DiscoveryZone[]): DiscoveryZone | undefined => {
      return (
        zones.find((z) => {
          const activeCount = Number(
            (z as unknown as Record<string, unknown>).active_hotels ??
              z.active_hotels_count ??
              0,
          );
          return activeCount > 0 && z.is_active !== false && !z.circuit_breaker_halted;
        }) ||
        zones.find((z) => z.is_active !== false && !z.circuit_breaker_halted) ||
        zones[0]
      );
    };

    const loadZonesAndGps = async () => {
      let zones: DiscoveryZone[] = [];
      try {
        const res = await fetch(`${API_BASE}/api/v1/zones/status`, {
          headers: buildApiHeaders(guestToken || undefined),
        });
        if (res.ok) {
          const data = (await res.json()) as { zones?: DiscoveryZone[] };
          const rawZones = Array.isArray(data.zones) ? data.zones : [];
          zones = deduplicateZones(rawZones);
          if (!cancelled) {
            setAvailableZones(zones);
          }
        }
      } catch {
        // Ignore if zones endpoint unreachable
      }

      if (typeof navigator !== 'undefined' && navigator.geolocation) {
        setLocatingGps(true);
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            if (cancelled) return;
            setLocatingGps(false);
            setUserCoords({
              lat: Number(pos.coords.latitude.toFixed(5)),
              lng: Number(pos.coords.longitude.toFixed(5)),
              label: 'Current GPS Location',
              isRealGps: true,
            });
          },
          () => {
            if (cancelled) return;
            setLocatingGps(false);
            const firstActive = pickPreferredZone(zones);
            if (firstActive) {
              setSelectedZoneId(firstActive.zone_id);
              setUserCoords({
                lat: firstActive.center_lat,
                lng: firstActive.center_lng,
                label: firstActive.state_code
                  ? `${firstActive.city_name}, ${firstActive.state_code}`
                  : firstActive.city_name,
                isRealGps: false,
              });
              if (firstActive.radius_km) {
                setRadiusKm(firstActive.radius_km);
              }
            }
          },
          { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 },
        );
      } else {
        const firstActive = pickPreferredZone(zones);
        if (!cancelled && firstActive) {
          setSelectedZoneId(firstActive.zone_id);
          setUserCoords({
            lat: firstActive.center_lat,
            lng: firstActive.center_lng,
            label: firstActive.state_code
              ? `${firstActive.city_name}, ${firstActive.state_code}`
              : firstActive.city_name,
            isRealGps: false,
          });
        }
      }
    };

    loadZonesAndGps();
    return () => {
      cancelled = true;
    };
  }, [guestToken]);

  // Re-run nearby discovery whenever coordinates, radius, or roomTier change
  useEffect(() => {
    fetchNearbyDiscovery(userCoords.lat, userCoords.lng, radiusKm, roomTier);
  }, [userCoords.lat, userCoords.lng, radiusKm, roomTier, fetchNearbyDiscovery]);

  const handleSelectZone = (zoneId: string) => {
    const z = availableZones.find((item) => item.zone_id === zoneId);
    if (!z) return;
    setSelectedZoneId(z.zone_id);
    setUserCoords({
      lat: z.center_lat,
      lng: z.center_lng,
      label: z.state_code ? `${z.city_name}, ${z.state_code}` : z.city_name,
      isRealGps: false,
    });
    if (z.circuit_breaker_halted) {
      setZoneLockoutReason(`Live bidding in ${z.city_name} is temporarily paused by Operations.`);
    } else if (z.is_active === false) {
      setZoneLockoutReason(`Bidding in ${z.city_name} is currently paused.`);
    } else {
      setZoneLockoutReason(null);
    }
  };

  const handleSetCustomCoords = (lat: number, lng: number, label?: string) => {
    setSelectedZoneId('');
    setUserCoords({
      lat,
      lng,
      label: label || `Pinned (${lat.toFixed(3)}, ${lng.toFixed(3)})`,
      isRealGps: false,
    });
    setZoneLockoutReason(null);
  };

  const handleExpandRadius = () => {
    const next = radiusKm < 25 ? 25 : radiusKm < 50 ? 50 : radiusKm < 75 ? 75 : 25;
    setRadiusKm(next);
    triggerHaptic('light');
  };

  // --- 3. Hydrate Active Auction on Refresh (GET /api/v1/auctions/active) ---
  useEffect(() => {
    if (!guestToken) return;
    let cancelled = false;

    const hydrateActiveAuction = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/v1/auctions/active`, {
          headers: buildApiHeaders(guestToken),
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          auction?: Record<string, unknown>;
          auction_id?: string;
          expires_in_seconds?: number;
          offers?: Record<string, unknown>[];
        };
        const auctionId = String(data.auction_id || data.auction?.auction_id || '');
        if (!auctionId) return;

        setActiveAuctionId(auctionId);
        if (typeof data.expires_in_seconds === 'number' && data.expires_in_seconds > 0) {
          setAuctionTimeLeft(data.expires_in_seconds);
        }
        if (Array.isArray(data.offers) && data.offers.length > 0) {
          const hydratedOffers: LiveOffer[] = data.offers.map((raw) => {
            const perks = Array.isArray(raw.perks)
              ? raw.perks.map(String)
              : raw.perks
              ? [String(raw.perks)]
              : [];
            return {
              id: String(raw.offer_id || `${raw.property_id}_${Date.now()}`),
              hotel: resolveOfferHotel(raw),
              type: String(raw.action || raw.offer_type || 'ACCEPT').toUpperCase() === 'COUNTER' ? 'counter' : 'instant',
              price: Number(
                raw.offered_price ??
                  (raw.offered_price_paise ? Math.round(Number(raw.offered_price_paise) / 100) : bidPrice),
              ),
              perk: perks[0] || null,
              perks,
              ttl: Number(raw.ttl_seconds || 45),
              maxTtl: 45,
              holdId: raw.hold_id ? String(raw.hold_id) : undefined,
              room_tier_id: raw.room_tier_id ? String(raw.room_tier_id) : undefined,
              auto_upgraded: Boolean(raw.auto_upgraded || raw.is_complimentary_upgrade),
              is_complimentary_upgrade: Boolean(raw.is_complimentary_upgrade || raw.auto_upgraded),
              allocated_room_type: raw.allocated_room_type ? String(raw.allocated_room_type) : undefined,
              requested_room_type: raw.requested_room_type ? String(raw.requested_room_type) : undefined,
              distance_km: typeof raw.distance_km === 'number' ? raw.distance_km : undefined,
            };
          });
          setLiveOffers(hydratedOffers);
        }
      } catch {
        // Ignore if no active auction
      }
    };

    hydrateActiveAuction();
    return () => {
      cancelled = true;
    };
  }, [guestToken, bidPrice, resolveOfferHotel]);

  // --- 4. PWA Install Listener ---
  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(
        e as unknown as { prompt: () => void; userChoice: Promise<{ outcome: string }> },
      );
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  // --- 5. UPI QR Code Generation ---
  useEffect(() => {
    const uri = paymentOrder?.upi_intent_uri || paymentOrder?.upi_intent_url;
    if (paymentModalOpen && uri) {
      QRCode.toDataURL(uri, {
        width: 240,
        margin: 2,
        color: { dark: '#1C1917', light: '#FFFFFF' },
      })
        .then(setPaymentQrDataUrl)
        .catch(() => setPaymentQrDataUrl(''));
    }
  }, [paymentModalOpen, paymentOrder]);

  // --- 6. Payment Escrow Countdown (180s) ---
  useEffect(() => {
    if (!paymentModalOpen || paymentTtlSeconds <= 0) return;
    const timer = setInterval(() => {
      setPaymentTtlSeconds((prev) => {
        if (prev <= 1) {
          setPaymentError('180-second room hold expired. Please select another live offer.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [paymentModalOpen, paymentTtlSeconds]);

  // --- 7. Live Auction 60s Countdown & Offer TTL Ticker ---
  useEffect(() => {
    if (guestScreen !== 'auction') return;
    const timer = setInterval(() => {
      setAuctionTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
      setLiveOffers((prev) =>
        prev
          .map((o) => ({ ...o, ttl: Math.max(0, o.ttl - 1) }))
          .filter((o) => o.ttl > 0),
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [guestScreen]);

  const wsContextRef = useRef({
    bidPrice,
    paymentOrder,
    selectedZoneId,
    userCoords,
    radiusKm,
    roomTier,
    resolveOfferHotel,
    fetchNearbyDiscovery,
    notify,
  });
  useEffect(() => {
    wsContextRef.current = {
      bidPrice,
      paymentOrder,
      selectedZoneId,
      userCoords,
      radiusKm,
      roomTier,
      resolveOfferHotel,
      fetchNearbyDiscovery,
      notify,
    };
  }, [
    bidPrice,
    paymentOrder,
    selectedZoneId,
    userCoords,
    radiusKm,
    roomTier,
    resolveOfferHotel,
    fetchNearbyDiscovery,
    notify,
  ]);

  // --- 8. Authenticated WebSocket on WS /ws (`instay-v61`) ---
  useEffect(() => {
    if (!guestToken) {
      setWsStatus('offline');
      return;
    }

    const guestId = decodeJwtSub(guestToken);
    if (!guestId) {
      setWsStatus('offline');
      return;
    }

    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    let reconnectAttempts = 0;
    let unmounted = false;

    const connectWs = () => {
      if (unmounted) return;
      setWsStatus('connecting');
      try {
        ws = createAuthenticatedSocket({
          token: guestToken,
          channel: `guest:${guestId}`,
          onOpen: () => {
            reconnectAttempts = 0;
            setWsStatus('connected');
          },
          onClose: () => {
            setWsStatus('disconnected');
            if (!unmounted) {
              const delay = Math.min(15000, 3000 * Math.pow(1.5, reconnectAttempts));
              reconnectAttempts += 1;
              reconnectTimer = setTimeout(connectWs, delay);
            }
          },
          onError: () => setWsStatus('disconnected'),
          onMessage: (rawMsg: Record<string, unknown>) => {
            const ctx = wsContextRef.current;
            const eventType = String(rawMsg.event || rawMsg.type || '');
            const data = ((rawMsg.data || rawMsg.payload || rawMsg) as Record<string, unknown>);

            if (eventType === 'HOTEL_OFFER_RECEIVED' || eventType === 'OFFER_RECEIVED') {
              const hotel = ctx.resolveOfferHotel(data);
              const offerPrice = Number(
                data.offered_price ??
                  (data.offered_price_paise
                    ? Math.round(Number(data.offered_price_paise) / 100)
                    : ctx.bidPrice),
              );
              const perksArray = Array.isArray(data.perks)
                ? data.perks.map(String)
                : data.perks
                ? [String(data.perks)]
                : [];
              const autoUpgraded = Boolean(data.auto_upgraded || data.is_complimentary_upgrade);

              const newOffer: LiveOffer = {
                id: String(data.offer_id || `${hotel.id}_${Date.now()}`),
                hotel,
                type:
                  String(data.action || data.offer_type || 'ACCEPT').toUpperCase() === 'COUNTER'
                    ? 'counter'
                    : 'instant',
                price: offerPrice,
                perk: perksArray[0] || null,
                perks: perksArray,
                ttl: Number(data.ttl_seconds || 45),
                maxTtl: 45,
                holdId: data.hold_id ? String(data.hold_id) : undefined,
                room_tier_id: data.room_tier_id ? String(data.room_tier_id) : undefined,
                auto_upgraded: autoUpgraded,
                is_complimentary_upgrade: autoUpgraded,
                allocated_room_type: data.allocated_room_type
                  ? String(data.allocated_room_type)
                  : undefined,
                requested_room_type: data.requested_room_type
                  ? String(data.requested_room_type)
                  : undefined,
                distance_km:
                  typeof data.distance_km === 'number' ? data.distance_km : hotel.distance_km,
                pricing_metadata: data.pricing_metadata,
              };

              setLiveOffers((prev) => {
                if (
                  prev.some((o) => o.hotel.id === newOffer.hotel.id && o.price === newOffer.price)
                ) {
                  return prev;
                }
                return [newOffer, ...prev];
              });
              triggerHaptic('medium');
            } else if (eventType === 'PAYMENT_CONFIRMED' || eventType === 'BOOKING_CONFIRMED') {
              triggerHaptic('success');
              setConfirmedBooking((prev) => ({
                ...(prev || {}),
                ...data,
                property_name: String(
                  data.property_name ||
                    ctx.paymentOrder?.hotelName ||
                    prev?.property_name ||
                    'Verified Partner Hotel',
                ),
                agreed_price: Number(
                  data.agreed_price ??
                    (data.agreed_price_paise
                      ? Math.round(Number(data.agreed_price_paise) / 100)
                      : ctx.bidPrice),
                ),
                booking_id: String(
                  data.booking_id || ctx.paymentOrder?.booking_id || prev?.booking_id || '',
                ),
              }));
              setPaymentModalOpen(false);
              setIsProcessingPayment(false);
              setGuestScreen('enroute');
            } else if (eventType === 'BOOKING_RELOCATED') {
              triggerHaptic('medium');
              setConfirmedBooking((prev) => ({
                ...(prev || {}),
                ...data,
                property_name: String(
                  data.new_property_name ||
                    data.property_name ||
                    prev?.property_name ||
                    'Relocated Partner Hotel',
                ),
                relocated_from: prev?.property_name,
              }));
              ctx.notify(
                `Your stay was upgraded & relocated to ${String(
                  data.new_property_name || 'a partner hotel',
                )} at no extra cost.`,
                'info',
              );
            } else if (eventType === 'CHECKIN_RELEASED') {
              triggerHaptic('success');
              setConfirmedBooking((prev) => ({ ...(prev || {}), ...data }));
              setIsCheckedIn(true);
            } else if (
              eventType === 'ZONE_STATUS_CHANGED' ||
              eventType === 'EMERGENCY_CIRCUIT_BREAKER'
            ) {
              const affectedZone = String(data.zone_id || data.target_id || '');
              const isActive =
                eventType === 'EMERGENCY_CIRCUIT_BREAKER' ? false : Boolean(data.is_active);
              if (!affectedZone || affectedZone === ctx.selectedZoneId) {
                if (!isActive) {
                  setMarketActive(false);
                  setZoneLockoutReason(
                    String(
                      data.reason ||
                        'Live bidding in this market is temporarily paused by Operations.',
                    ),
                  );
                } else {
                  setZoneLockoutReason(null);
                  ctx.fetchNearbyDiscovery(
                    ctx.userCoords.lat,
                    ctx.userCoords.lng,
                    ctx.radiusKm,
                    ctx.roomTier,
                  );
                }
              }
            }
          },
        });
      } catch {
        setWsStatus('offline');
      }
    };

    connectWs();
    return () => {
      unmounted = true;
      if (ws) ws.close();
      if (reconnectTimer) clearTimeout(reconnectTimer);
    };
  }, [guestToken]);

  // --- Handlers ---
  const handleTriggerInstall = async () => {
    triggerHaptic('light');
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const choiceResult = await deferredInstallPrompt.userChoice;
      if (choiceResult.outcome === 'accepted') {
        setDeferredInstallPrompt(null);
      }
    } else {
      setShowInstallHelp(true);
    }
  };

  const handleSendGuestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanPhone = guestPhone.replace(/\D/g, '').slice(-10);
    if (cleanPhone.length !== 10) {
      setOtpModalError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    setOtpModalLoading(true);
    setOtpModalError(null);
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/guest/send-otp`, {
        method: 'POST',
        headers: buildApiHeaders(),
        body: JSON.stringify({ phone: cleanPhone }),
      });
      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Failed to send OTP'));
      }
      setGuestPhone(cleanPhone);
      setOtpStep('otp');
      notify('Verification OTP dispatched to your phone.', 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to send OTP';
      setOtpModalError(message);
      notify(message, 'error');
    } finally {
      setOtpModalLoading(false);
    }
  };

  const handleVerifyGuestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanPhone = guestPhone.replace(/\D/g, '').slice(-10);
    const cleanOtp = guestOtp.replace(/\D/g, '').slice(0, 6);
    if (cleanOtp.length !== 6) {
      setOtpModalError('Enter the 6-digit OTP.');
      return;
    }
    setOtpModalLoading(true);
    setOtpModalError(null);
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/guest/verify-otp`, {
        method: 'POST',
        headers: buildApiHeaders(),
        body: JSON.stringify({ phone: cleanPhone, otp: cleanOtp }),
      });
      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Invalid OTP'));
      }
      const data = (await res.json()) as { access_token?: string; token?: string };
      const token = data.access_token || data.token;
      if (!token) throw new Error('Token missing in server response');
      sessionStorage.setItem('instay_guest_phone', cleanPhone);
      loginGuest(token);
      setGuestToken(token);
      setGuestPhone(cleanPhone);
      setIsGuestLoggedIn(true);
      setShowOtpModal(false);
      setOtpStep('phone');
      setGuestOtp('');
      setOtpModalError(null);
      triggerHaptic('success');
      notify('Signed in successfully.', 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'OTP verification failed';
      setOtpModalError(message);
      notify(message, 'error');
    } finally {
      setOtpModalLoading(false);
    }
  };

  const handleInstantDemoGuestLogin = async () => {
    const demoPhone = '9999900001';
    const demoOtp = '123456';
    setGuestPhone(demoPhone);
    setGuestOtp(demoOtp);
    setOtpModalLoading(true);
    setOtpModalError(null);
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/guest/verify-otp`, {
        method: 'POST',
        headers: buildApiHeaders(),
        body: JSON.stringify({ phone: demoPhone, otp: demoOtp }),
      });
      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Demo OTP login failed'));
      }
      const data = (await res.json()) as { access_token?: string; token?: string; guest_id?: string };
      const token = data.access_token || data.token;
      if (!token) throw new Error('Token missing in server response');
      if (data.guest_id) {
        sessionStorage.setItem('instay_guest_id', String(data.guest_id));
      }
      sessionStorage.setItem('instay_guest_phone', demoPhone);
      loginGuest(token);
      setGuestToken(token);
      setGuestPhone(demoPhone);
      setIsGuestLoggedIn(true);
      setShowOtpModal(false);
      setOtpStep('phone');
      setGuestOtp('');
      setOtpModalError(null);
      triggerHaptic('success');
      notify('Signed in with Demo Guest account (+91 9999900001).', 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Demo login failed';
      setOtpModalError(message);
      notify(message, 'error');
    } finally {
      setOtpModalLoading(false);
    }
  };

  const handleBroadcastBid = async () => {
    if (!isGuestLoggedIn || !guestToken || isJwtExpired(guestToken)) {
      if (guestToken && isJwtExpired(guestToken)) {
        sessionStorage.removeItem('instay_guest_token');
        setGuestToken('');
        setIsGuestLoggedIn(false);
        setOtpModalError('Your session expired. Please verify OTP to broadcast your bid.');
      }
      setShowOtpModal(true);
      return;
    }

    if (!marketActive) {
      notify('No live partner hotels in this radius yet. Expand your search radius or switch city.', 'info');
      return;
    }

    triggerHaptic('heavy');
    setAuctionTimeLeft(60);
    setLiveOffers([]);
    setRecounterSentMap({});
    setGuestScreen('auction');

    try {
      const bidPaise = Math.round(bidPrice * 100);
      const res = await fetch(`${API_BASE}/api/v1/auctions/broadcast`, {
        method: 'POST',
        headers: buildApiHeaders(guestToken),
        body: JSON.stringify({
          lat: userCoords.lat,
          lng: userCoords.lng,
          radius_km: radiusKm,
          room_tier: roomTier,
          bid_amount_paise: bidPaise,
          // Compatibility fields for v6.1/v7.0 handlers
          guest_offer_price: bidPrice,
          room_type: roomTier,
          room_count: roomCount,
          guest_count: guestCount,
          stay_mode: stayMode,
        }),
      });

      if (!res.ok) {
        const msg = await parseApiError(res, 'Broadcast rejected');
        if (res.status === 401) {
          sessionStorage.removeItem('instay_guest_token');
          setGuestToken('');
          setIsGuestLoggedIn(false);
          setGuestScreen('map');
          setOtpModalError('Your session expired. Please sign in with OTP to broadcast your bid.');
          setShowOtpModal(true);
          throw new Error('Your session expired. Please sign in again.');
        }
        if (res.status === 403 || res.status === 503) {
          setZoneLockoutReason(msg);
          setGuestScreen('map');
        }
        throw new Error(msg);
      }

      const data = (await res.json()) as {
        auction_id?: string;
        expires_in_seconds?: number;
        immediate_offers?: Record<string, unknown>[];
      };
      if (data.auction_id) {
        setActiveAuctionId(data.auction_id);
      }
      if (typeof data.expires_in_seconds === 'number') {
        setAuctionTimeLeft(data.expires_in_seconds);
      }
      if (Array.isArray(data.immediate_offers) && data.immediate_offers.length > 0) {
        const offers: LiveOffer[] = data.immediate_offers.map((raw) => {
          const perks = Array.isArray(raw.perks)
            ? raw.perks.map(String)
            : raw.perks
            ? [String(raw.perks)]
            : [];
          const autoUp = Boolean(raw.auto_upgraded || raw.is_complimentary_upgrade);
          return {
            id: String(raw.offer_id || `${raw.property_id}_${Date.now()}`),
            hotel: resolveOfferHotel(raw),
            type: String(raw.action || 'ACCEPT').toUpperCase() === 'COUNTER' ? 'counter' : 'instant',
            price: Number(
              raw.offered_price ??
                (raw.offered_price_paise ? Math.round(Number(raw.offered_price_paise) / 100) : bidPrice),
            ),
            perk: perks[0] || null,
            perks,
            ttl: 45,
            maxTtl: 45,
            holdId: raw.hold_id ? String(raw.hold_id) : undefined,
            room_tier_id: raw.room_tier_id ? String(raw.room_tier_id) : undefined,
            auto_upgraded: autoUp,
            is_complimentary_upgrade: autoUp,
            allocated_room_type: raw.allocated_room_type ? String(raw.allocated_room_type) : undefined,
            requested_room_type: raw.requested_room_type ? String(raw.requested_room_type) : undefined,
          };
        });
        setLiveOffers(offers);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to broadcast bid right now.', 'error');
    }
  };

  const handleSendRecounter = async (offer: LiveOffer) => {
    const parsedPrice = parseInt(recounterPrice, 10);
    if (!parsedPrice || parsedPrice <= 0) {
      notify('Enter a valid INR tariff amount.', 'error');
      return;
    }
    triggerHaptic('medium');
    try {
      const targetAuction = activeAuctionId || `auc_${Date.now()}`;
      const res = await fetch(`${API_BASE}/api/v1/auctions/${targetAuction}/recounter`, {
        method: 'POST',
        headers: buildApiHeaders(guestToken),
        body: JSON.stringify({
          property_id: offer.hotel.id,
          recounter_price: parsedPrice,
          recounter_price_paise: parsedPrice * 100,
          room_type: offer.allocated_room_type || roomTier,
        }),
      });
      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Recounter failed'));
      }
      setRecounterSentMap((prev) => ({ ...prev, [offer.hotel.id]: parsedPrice }));
      setRecounterOpenForId(null);
      setRecounterPrice('');
      triggerHaptic('success');
      notify(`Counter offer ₹${parsedPrice.toLocaleString('en-IN')} sent to ${offer.hotel.name}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to send recounter', 'error');
    }
  };

  // --- Preserve Razorpay Checkout SDK Dual Payment Path ---
  const handleInitiatePayment = async (offer: LiveOffer) => {
    triggerHaptic('heavy');
    setIsProcessingPayment(true);
    setPaymentError(null);
    setLockedDeal(offer);

    try {
      if (!guestToken || !activeAuctionId) {
        throw new Error('Active auction session required to lock this room.');
      }

      const agreedPricePaise = Math.round(offer.price * 100);
      const res = await fetch(`${API_BASE}/api/v1/auctions/${activeAuctionId}/accept-offer`, {
        method: 'POST',
        headers: buildApiHeaders(guestToken),
        body: JSON.stringify({
          property_id: offer.hotel.id,
          room_tier_id: offer.room_tier_id || `tier_${roomTier.toLowerCase()}_${offer.hotel.id}`,
          agreed_price_paise: agreedPricePaise,
          agreed_price: offer.price,
          room_type: offer.allocated_room_type || roomTier,
          hold_id: offer.holdId || undefined,
          b2b_gstin: b2bGstEnabled && b2bGstin.trim() ? b2bGstin.trim().toUpperCase() : undefined,
          b2b_company_name: b2bGstEnabled && b2bCompanyName.trim() ? b2bCompanyName.trim() : undefined,
        }),
      });

      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Could not lock room offer'));
      }

      const orderData = (await res.json()) as PaymentOrder;
      const orderWithMeta: PaymentOrder = {
        ...orderData,
        hotelName: offer.hotel.name,
        roomType: offer.allocated_room_type || offer.hotel.roomType || roomTier,
      };

      setPaymentOrder(orderWithMeta);
      setPaymentTtlSeconds(Number(orderData.payment_ttl_seconds || 180));

      const shouldUseRazorpay = Boolean(
        orderData.use_razorpay_checkout && (orderData.payment_order_id || orderData.order_id),
      );
      setUseRazorpayCheckout(shouldUseRazorpay);
      setRazorpayOrderId(
        shouldUseRazorpay ? String(orderData.payment_order_id || orderData.order_id || '') : null,
      );
      setRazorpayAmountPaise(
        shouldUseRazorpay
          ? Number(orderData.gross_amount_paise ?? orderData.amount_paise ?? agreedPricePaise)
          : null,
      );

      setPaymentModalOpen(true);
      triggerHaptic('success');
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : 'Unable to create escrow hold');
      notify(err instanceof Error ? err.message : 'Unable to lock room offer', 'error');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handlePaymentComplete = async (data: Record<string, unknown>) => {
    triggerHaptic('success');
    setConfirmedBooking({
      ...data,
      property_name: String(
        data.property_name || lockedDeal?.hotel.name || paymentOrder?.hotelName || 'Partner Hotel',
      ),
      agreed_price: Number(
        data.agreed_price ?? lockedDeal?.price ?? Math.round((razorpayAmountPaise || 0) / 100),
      ),
      booking_id: String(data.booking_id || paymentOrder?.booking_id || ''),
    });
    setPaymentModalOpen(false);
    setIsProcessingPayment(false);
    setGuestScreen('enroute');
  };

  const handleCheckPaymentStatus = async (bookingId?: string) => {
    const idToPoll = bookingId || paymentOrder?.booking_id;
    if (!idToPoll) return;

    setIsProcessingPayment(true);
    setPaymentError(null);
    try {
      // 1. When RAZORPAY_CHECKOUT_ENABLED=false (pilot local/test escrow mode), confirm via /api/v1/payments/verify first
      if (!useRazorpayCheckout) {
        const orderId = String(
          paymentOrder?.payment_order_id || paymentOrder?.order_id || `order_pilot_${idToPoll}`,
        );
        const amountPaise = Number(
          paymentOrder?.gross_amount_paise ??
            paymentOrder?.amount_paise ??
            Math.round((lockedDeal?.price || bidPrice) * 100),
        );
        try {
          const verifyRes = await fetch(`${API_BASE}/api/v1/payments/verify`, {
            method: 'POST',
            headers: buildApiHeaders(guestToken),
            body: JSON.stringify({
              booking_id: idToPoll,
              razorpay_order_id: orderId,
              razorpay_payment_id: `pay_pilot_${Date.now()}`,
              razorpay_signature: 'pilot_local_escrow_signature',
              amount_paise: amountPaise,
            }),
          });
          if (verifyRes.ok) {
            const verifyData = (await verifyRes.json()) as Record<string, unknown>;
            const verifyStatus = String(verifyData.status || '').toUpperCase();
            if (
              verifyStatus === 'CONFIRMED' ||
              verifyStatus === 'ALREADY_CONFIRMED' ||
              verifyStatus === 'PAYMENT_CONFIRMED' ||
              verifyStatus === 'COMMITTED' ||
              Boolean(verifyData.booking_id)
            ) {
              await handlePaymentComplete({ ...verifyData, booking_id: verifyData.booking_id || idToPoll });
              return;
            }
          }
        } catch {
          // Fall through to booking status check
        }
      }

      // 2. Check booking status directly
      const res = await fetch(`${API_BASE}/api/v1/bookings/${encodeURIComponent(idToPoll)}/status`, {
        headers: buildApiHeaders(guestToken),
      });
      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Could not verify payment status'));
      }
      const data = (await res.json()) as Record<string, unknown>;
      const status = String(data.status || '');
      if (status === 'COMMITTED' || status === 'PAYMENT_CONFIRMED' || status === 'CONFIRMED') {
        await handlePaymentComplete(data);
      } else {
        setPaymentError('Payment is still awaiting bank confirmation. Please retry in a few seconds.');
      }
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handleTelemetryChange = async (dist: number) => {
    setGuestDistanceMeters(dist);
    if (dist <= 150 && confirmedBooking?.booking_id && guestToken) {
      try {
        await fetch(
          `${API_BASE}/api/v1/bookings/${encodeURIComponent(confirmedBooking.booking_id)}/telemetry`,
          {
            method: 'POST',
            headers: buildApiHeaders(guestToken),
            body: JSON.stringify({
              lat: userCoords.lat,
              lng: userCoords.lng,
              distance_meters: dist,
            }),
          },
        );
      } catch {
        // Non-blocking telemetry
      }
    }
  };

  const handleRunEdgeKyc = async () => {
    triggerHaptic('medium');
    setKycStatus('scanning');
    setTimeout(() => {
      setKycStatus('verified');
      triggerHaptic('success');
    }, 1800);
  };

  const handleRefreshDiscovery = () => {
    fetchNearbyDiscovery(userCoords.lat, userCoords.lng, radiusKm, roomTier);
  };

  return {
    // Navigation & Discovery
    guestScreen,
    setGuestScreen,
    selectedPropertyId,
    setSelectedPropertyId,
    stayMode,
    setStayMode,
    roomTier,
    setRoomTier,
    radiusKm,
    setRadiusKm,
    handleExpandRadius,
    userCoords,
    locatingGps,
    locateViaGps,
    availableZones,
    selectedZoneId,
    handleSelectZone,
    handleSetCustomCoords,
    marketActive,
    activeHotelsCount,
    businessDate,
    isDiscovering,
    handleRefreshDiscovery,
    selectedLocation,
    selectedHex: selectedLocation,
    bidPrice,
    setBidPrice,
    activeFilter,
    setActiveFilter,
    roomCount,
    setRoomCount,
    guestCount,
    setGuestCount,
    showHotelsList,
    setShowHotelsList,
    hotelsList,
    confidence,
    zoneLockoutReason,
    uiNotice,
    setUiNotice,

    // Auction & Offers
    auctionTimeLeft,
    liveOffers,
    lockedDeal,
    recounterOpenForId,
    setRecounterOpenForId,
    recounterPrice,
    setRecounterPrice,
    recounterSentMap,
    handleBroadcastBid,
    handleSendRecounter,

    // En-route & Check-in
    kycStatus,
    guestDistanceMeters,
    isCheckedIn,
    voipCallActive,
    setVoipCallActive,
    voipMuted,
    setVoipMuted,
    confirmedBooking,
    handleTelemetryChange,
    handleRunEdgeKyc,

    // Auth & WS
    guestToken,
    guestPhone,
    setGuestPhone,
    isGuestLoggedIn,
    showOtpModal,
    setShowOtpModal,
    otpStep,
    setOtpStep,
    guestOtp,
    setGuestOtp,
    otpModalError,
    setOtpModalError,
    otpModalLoading,
    wsStatus,
    handleSendGuestOtp,
    handleVerifyGuestOtp,
    handleInstantDemoGuestLogin,

    // Payment / Razorpay Checkout SDK Dual Path
    paymentModalOpen,
    setPaymentModalOpen,
    paymentOrder,
    paymentTtlSeconds,
    effectiveQrUrl: paymentQrDataUrl,
    isProcessingPayment,
    setIsProcessingPayment,
    paymentError,
    setPaymentError,
    copiedVpa,
    setCopiedVpa,
    b2bGstEnabled,
    setB2bGstEnabled,
    b2bCompanyName,
    setB2bCompanyName,
    b2bGstin,
    setB2bGstin,
    razorpayOrderId,
    razorpayAmountPaise,
    useRazorpayCheckout,
    handleInitiatePayment,
    handlePaymentComplete,
    handleCheckPaymentStatus,

    // PWA Install
    handleTriggerInstall,
    showInstallHelp,
    setShowInstallHelp,
  };
}
