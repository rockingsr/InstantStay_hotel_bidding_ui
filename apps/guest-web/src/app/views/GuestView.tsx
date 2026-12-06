import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Gavel,
  Ticket,
  LocateFixed,
  Search,
  ChevronRight,
  Copy,
  Check,
  ExternalLink,
  RefreshCw,
  LogOut,
  MapPin,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import {
  calculateV61Breakdown,
  formatPaiseToINR,
  MAX_BID_PAISE,
  MIN_BID_PAISE,
} from '@instay/shared-types/financials';
import { getOperationalBusinessDate } from '@instay/shared-types/business-date';
import {
  createRoleHttpClient,
  formatApiError,
  loadRoleSession,
  parseEpochMs,
  saveRoleSession,
  type GuestSession,
} from '../config';
import {
  acceptGuestOffer,
  broadcastGuestAuction,
  discoverNearbyHotels,
  fetchActiveGuestAuction,
  fetchGuestBookings,
  sendGuestOtp,
  triggerGuestArrival,
  V7WebSocketClient,
  verifyGuestOtp,
  type WsConnectionState,
} from '../api/v7-client';
import {
  CANONICAL_ROOM_TIERS,
  ROOM_TIER_LABELS,
  type AcceptOfferV7Response,
  type CanonicalRoomTier,
  type DiscoveryHotelItem,
  type GuestAuctionOffer,
  type GuestBookingItem,
  type NearbyDiscoveryResponse,
} from '../api/types';
import { CountdownBar } from '../components/CountdownBar';
import { QrCodeSvg } from '../components/QrCodeSvg';

type GuestTab = 'discover' | 'auction' | 'bookings';

interface GuestViewProps {
  apiBaseUrl: string;
}

export function GuestView({ apiBaseUrl }: GuestViewProps) {
  const [activeTab, setActiveTab] = useState<GuestTab>('discover');
  const [session, setSession] = useState<GuestSession | null>(() =>
    loadRoleSession<GuestSession>('guest')
  );

  // Location-agnostic coordinates & discovery state (zero hardcoded city)
  const [latInput, setLatInput] = useState<string>('');
  const [lngInput, setLngInput] = useState<string>('');
  const [radiusKm, setRadiusKm] = useState<number>(15);
  const [filterTier, setFilterTier] = useState<CanonicalRoomTier | ''>('');
  const [locating, setLocating] = useState(false);
  const [discoverLoading, setDiscoverLoading] = useState(false);
  const [discovery, setDiscovery] = useState<NearbyDiscoveryResponse | null>(null);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  // OTP Auth state
  const [phoneInput, setPhoneInput] = useState(session?.phone ?? '');
  const [otpInput, setOtpInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  // 60s Reverse Auction state
  const [selectedTier, setSelectedTier] = useState<CanonicalRoomTier>('DELUXE');
  const [bidPaise, setBidPaise] = useState<number>(240_000);
  const [auctionBusy, setAuctionBusy] = useState(false);
  const [activeAuctionId, setActiveAuctionId] = useState<string | null>(null);
  const [activeAuctionExpiresMs, setActiveAuctionExpiresMs] = useState<number | null>(null);
  const [activeAuctionStatus, setActiveAuctionStatus] = useState<string | null>(null);
  const [offers, setOffers] = useState<GuestAuctionOffer[]>([]);
  const [escrowHold, setEscrowHold] = useState<AcceptOfferV7Response | null>(null);
  const [escrowExpiresMs, setEscrowExpiresMs] = useState<number | null>(null);

  // Bookings & Check-In Pass state
  const [bookings, setBookings] = useState<GuestBookingItem[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [selectedPassBookingId, setSelectedPassBookingId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Real-time WebSocket + feedback banners
  const [wsState, setWsState] = useState<WsConnectionState>('DISCONNECTED');
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const wsRef = useRef<V7WebSocketClient | null>(null);

  const client = useMemo(
    () => createRoleHttpClient(apiBaseUrl, () => session?.token ?? null),
    [apiBaseUrl, session?.token]
  );

  const breakdown = useMemo(() => calculateV61Breakdown(bidPaise, false), [bidPaise]);

  const parsedCoords = useMemo(() => {
    const lat = Number(latInput);
    const lng = Number(lngInput);
    if (
      latInput.trim() === '' ||
      lngInput.trim() === '' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return null;
    }
    return { lat, lng };
  }, [latInput, lngInput]);

  const runDiscovery = useCallback(
    async (coords: { lat: number; lng: number }, nextRadiusKm: number, tier: CanonicalRoomTier | '') => {
      setDiscoverLoading(true);
      setBannerError(null);
      try {
        const res = await discoverNearbyHotels(client, {
          lat: coords.lat,
          lng: coords.lng,
          radiusKm: nextRadiusKm,
          roomTier: tier,
        });
        setDiscovery(res);
      } catch (err) {
        setBannerError(formatApiError(err));
      } finally {
        setDiscoverLoading(false);
      }
    },
    [client]
  );

  const hydrateAuctionAndBookings = useCallback(async () => {
    if (!session) return;
    setBookingsLoading(true);
    try {
      const [activeRes, bookingsRes] = await Promise.allSettled([
        fetchActiveGuestAuction(client),
        fetchGuestBookings(client),
      ]);

      if (activeRes.status === 'fulfilled' && activeRes.value?.auction) {
        const a = activeRes.value.auction;
        setActiveAuctionId(a.auction_id);
        setActiveAuctionStatus(a.status ?? 'ACTIVE');
        const exp = parseEpochMs(a.expires_at_epoch_ms ?? a.expires_at);
        setActiveAuctionExpiresMs(exp);
        setOffers(activeRes.value.offers ?? []);
        const holdExp = parseEpochMs(a.payment_hold_expires_at_epoch_ms ?? a.payment_hold_expires_at);
        if (holdExp) {
          setEscrowExpiresMs(holdExp);
        }
      }

      if (bookingsRes.status === 'fulfilled') {
        const list = Array.isArray(bookingsRes.value)
          ? bookingsRes.value
          : (bookingsRes.value?.bookings ?? []);
        setBookings(list);
      }
    } finally {
      setBookingsLoading(false);
    }
  }, [client, session]);

  // Connect WS /ws/guest/{guestId}?token={JWT} when authenticated
  useEffect(() => {
    if (!session) {
      wsRef.current?.disconnect();
      wsRef.current = null;
      setWsState('DISCONNECTED');
      return;
    }

    void hydrateAuctionAndBookings();

    const socket = new V7WebSocketClient(
      apiBaseUrl,
      `/ws/guest/${encodeURIComponent(session.guestId)}`,
      session.token,
      (evt) => {
        if (evt.type === 'HOTEL_OFFER_RECEIVED' && evt.payload) {
          const incoming = evt.payload as unknown as GuestAuctionOffer;
          setOffers((prev) => {
            const filtered = prev.filter(
              (o) => !(o.property_id === incoming.property_id && o.room_tier_id === incoming.room_tier_id)
            );
            return [...filtered, incoming].sort(
              (a, b) =>
                (a.agreed_price_paise ?? a.price_paise ?? a.offer_gross_paise ?? 0) -
                (b.agreed_price_paise ?? b.price_paise ?? b.offer_gross_paise ?? 0)
            );
          });
          setBannerSuccess(`New live offer received from ${incoming.property_name ?? incoming.hotel_name ?? 'a partner hotel'}.`);
        } else if (evt.type === 'BOOKING_CONFIRMED') {
          setEscrowHold(null);
          setActiveAuctionStatus('CONFIRMED');
          setBannerSuccess('Payment confirmed. Your Ed25519 check-in pass is ready under My Bookings.');
          void hydrateAuctionAndBookings();
          setActiveTab('bookings');
        } else if (evt.type === 'BOOKING_RELOCATED') {
          setBannerSuccess('Your booking was proactively upgraded/relocated by Night Ops. Check My Bookings for updated pass.');
          void hydrateAuctionAndBookings();
        }
      },
      setWsState
    );

    wsRef.current = socket;
    socket.connect();

    return () => {
      socket.disconnect();
    };
  }, [apiBaseUrl, session, hydrateAuctionAndBookings]);

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      setLocationNotice('Browser GPS is unavailable. Enter latitude and longitude coordinates directly.');
      return;
    }
    setLocating(true);
    setLocationNotice(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLatInput(String(lat));
        setLngInput(String(lng));
        setLocating(false);
        void runDiscovery({ lat, lng }, radiusKm, filterTier);
      },
      (geoErr) => {
        setLocating(false);
        setLocationNotice(geoErr.message || 'Location access denied. Enter coordinates manually.');
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  };

  const handleExpandRadius = () => {
    const nextRadius = Math.min(50, radiusKm + 15);
    setRadiusKm(nextRadius);
    if (parsedCoords) {
      void runDiscovery(parsedCoords, nextRadius, filterTier);
    }
  };

  const handleSendOtp = async () => {
    if (!phoneInput.trim()) return;
    setAuthBusy(true);
    setBannerError(null);
    setBannerSuccess(null);
    try {
      const res = await sendGuestOtp(client, phoneInput.trim());
      setOtpSent(true);
      setBannerSuccess(res.detail ?? 'Verification code sent to your mobile number.');
    } catch (err) {
      setBannerError(formatApiError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!phoneInput.trim() || !otpInput.trim()) return;
    setAuthBusy(true);
    setBannerError(null);
    setBannerSuccess(null);
    try {
      const res = await verifyGuestOtp(client, phoneInput.trim(), otpInput.trim());
      const nextSession: GuestSession = {
        token: res.access_token || res.token || '',
        guestId: res.guest_id || res.user_id || '',
        phone: res.phone || phoneInput.trim(),
      };
      if (!nextSession.token || !nextSession.guestId) {
        throw new Error('Backend returned an incomplete guest session.');
      }
      saveRoleSession('guest', nextSession);
      setSession(nextSession);
      setOtpInput('');
      setOtpSent(false);
      setBannerSuccess('Signed in as Guest. Real-time auction socket connected.');
    } catch (err) {
      setBannerError(formatApiError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = () => {
    saveRoleSession('guest', null);
    setSession(null);
    setActiveAuctionId(null);
    setOffers([]);
    setBookings([]);
    setEscrowHold(null);
  };

  const handleBroadcastAuction = async () => {
    if (!session) {
      setBannerError('Sign in with your mobile OTP before broadcasting a live room bid.');
      return;
    }
    if (!parsedCoords) {
      setBannerError('Set your GPS location or coordinates in Discovery before broadcasting.');
      setActiveTab('discover');
      return;
    }
    setAuctionBusy(true);
    setBannerError(null);
    setBannerSuccess(null);
    try {
      const res = await broadcastGuestAuction(client, {
        lat: parsedCoords.lat,
        lng: parsedCoords.lng,
        bid_amount_paise: bidPaise,
        room_tier: selectedTier,
        radius_km: radiusKm,
      });
      setActiveAuctionId(res.auction_id);
      setActiveAuctionStatus(res.status ?? 'BROADCASTING');
      const expMs = parseEpochMs(res.expires_at_epoch_ms ?? res.expires_at) ?? Date.now() + 60_000;
      setActiveAuctionExpiresMs(expMs);
      setOffers([]);
      setEscrowHold(null);
      const count = res.notified_hotels_count ?? res.candidate_hotels_notified;
      setBannerSuccess(
        typeof count === 'number'
          ? `Bid broadcast to ${count} nearby partner hotel${count === 1 ? '' : 's'}. Listening for 60s offers.`
          : 'Reverse auction broadcast live. Listening for hotel responses.'
      );
    } catch (err) {
      setBannerError(formatApiError(err));
    } finally {
      setAuctionBusy(false);
    }
  };

  const handleLockOffer = async (offer: GuestAuctionOffer) => {
    const targetAuctionId = offer.auction_id ?? activeAuctionId;
    if (!targetAuctionId) return;
    const agreedPaise = offer.agreed_price_paise ?? offer.price_paise ?? offer.offer_gross_paise ?? bidPaise;
    setAuctionBusy(true);
    setBannerError(null);
    try {
      const res = await acceptGuestOffer(client, targetAuctionId, {
        property_id: offer.property_id,
        room_tier_id: offer.room_tier_id,
        agreed_price_paise: agreedPaise,
      });
      setEscrowHold(res);
      const holdExp =
        parseEpochMs(res.hold_expires_at_epoch_ms ?? res.hold_expires_at) ??
        Date.now() + (res.hold_seconds ?? 180) * 1000;
      setEscrowExpiresMs(holdExp);
      setActiveAuctionStatus('PAYMENT_PENDING');
      setBannerSuccess('Room locked for 180 seconds. Complete UPI escrow payment to issue your check-in pass.');
    } catch (err) {
      setBannerError(formatApiError(err));
    } finally {
      setAuctionBusy(false);
    }
  };

  const handleArriveBooking = async (bookingId: string) => {
    const dispatchArrival = async (coords: { lat: number; lng: number }) => {
      setBannerError(null);
      try {
        const res = await triggerGuestArrival(client, bookingId, coords);
        setBannerSuccess(
          res.detail ??
            (res.within_100m === false
              ? `Location recorded (${res.distance_m ?? '?'}m from front desk). Move closer to unlock express arrival.`
              : 'Arrival signal confirmed with the hotel front desk.')
        );
        void hydrateAuctionAndBookings();
      } catch (err) {
        setBannerError(formatApiError(err));
      }
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          void dispatchArrival({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
        },
        () => {
          if (parsedCoords) {
            void dispatchArrival(parsedCoords);
          } else {
            setBannerError('Enable GPS or set your coordinates in Discovery to send an arrival signal.');
          }
        },
        { enableHighAccuracy: true, timeout: 8_000 }
      );
    } else if (parsedCoords) {
      void dispatchArrival(parsedCoords);
    } else {
      setBannerError('Set coordinates in Discovery to report arrival.');
    }
  };

  const copyValue = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const discoveredHotels: DiscoveryHotelItem[] = discovery?.hotels ?? discovery?.properties ?? [];

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6 lg:pb-12">
      {/* Editorial Header */}
      <section className="flex flex-col gap-4 border-b border-[#E4D9C9] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5">
          <p className="text-xs font-medium tracking-wide text-[#78716C]">
            Tonight&apos;s Stay · Operational Date{' '}
            <span className="font-mono-tabular text-[#1C1917]">{getOperationalBusinessDate()}</span>
            {session ? (
              <>
                {' '}
                · Socket <span className="font-mono-tabular text-[#1C1917]">{wsState}</span>
              </>
            ) : null}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-[#1C1917] sm:text-4xl">
            Name your rate for tonight, anywhere in the world
          </h1>
          <p className="max-w-2xl text-sm text-[#57534E]">
            Discover live partner hotels around any coordinates, broadcast a 60-second reverse
            auction, and check in with an offline Ed25519 digital keycard.
          </p>
        </div>

        {/* Desktop Role Sub-Navigation */}
        <div className="hidden items-center gap-1 rounded-xl border border-[#E4D9C9] bg-[#F3EDE3] p-1 lg:flex">
          {(
            [
              { id: 'discover', label: 'Discover' },
              { id: 'auction', label: 'Live Auction' },
              { id: 'bookings', label: `My Bookings (${bookings.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[40px] rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Banners */}
      {bannerError && (
        <div className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-[#B91C1C]/30 bg-[#B91C1C]/5 px-4 py-3 text-sm text-[#991B1B]">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{bannerError}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerError(null)}
            className="text-xs font-medium underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {bannerSuccess && (
        <div className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-[#15803D]/30 bg-[#15803D]/5 px-4 py-3 text-sm text-[#14532D]">
          <span>{bannerSuccess}</span>
          <button
            type="button"
            onClick={() => setBannerSuccess(null)}
            className="text-xs font-medium underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Content Grid */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Primary Column */}
        <div className="space-y-6 lg:col-span-8">
          {/* DISCOVER TAB */}
          {activeTab === 'discover' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-[#E4D9C9] bg-white p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-semibold text-[#1C1917]">Location-Agnostic Discovery</h2>
                    <p className="text-xs text-[#78716C]">
                      Use live GPS or enter any city coordinates to query active partner hotels.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDetectGps}
                    disabled={locating}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#B85032] px-4 py-2 text-sm font-medium text-white hover:bg-[#9A3F24] disabled:opacity-60 whitespace-nowrap"
                  >
                    <LocateFixed className={`h-4 w-4 ${locating ? 'animate-spin' : ''}`} />
                    {locating ? 'Locating…' : 'Use Current GPS'}
                  </button>
                </div>

                {locationNotice && (
                  <p className="text-xs text-[#B45309]">{locationNotice}</p>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#57534E]">Latitude</label>
                    <input
                      type="number"
                      step="any"
                      value={latInput}
                      onChange={(e) => setLatInput(e.target.value)}
                      placeholder="e.g. 28.6139"
                      className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2.5 font-mono-tabular text-sm focus:border-[#B85032] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#57534E]">Longitude</label>
                    <input
                      type="number"
                      step="any"
                      value={lngInput}
                      onChange={(e) => setLngInput(e.target.value)}
                      placeholder="e.g. 77.2090"
                      className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2.5 font-mono-tabular text-sm focus:border-[#B85032] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#57534E]">
                      Search Radius: <span className="font-mono-tabular text-[#1C1917]">{radiusKm} km</span>
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={50}
                      value={radiusKm}
                      onChange={(e) => setRadiusKm(Number(e.target.value))}
                      className="instay-slider mt-2.5 w-full"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#F3EDE3] p-1">
                    <button
                      type="button"
                      onClick={() => setFilterTier('')}
                      className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                        filterTier === '' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
                      }`}
                    >
                      All Tiers
                    </button>
                    {CANONICAL_ROOM_TIERS.map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setFilterTier(tier)}
                        className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                          filterTier === tier ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
                        }`}
                      >
                        {ROOM_TIER_LABELS[tier]}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={!parsedCoords || discoverLoading}
                    onClick={() => parsedCoords && void runDiscovery(parsedCoords, radiusKm, filterTier)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#1C1917] bg-[#1C1917] px-5 py-2 text-sm font-medium text-white hover:bg-[#292524] disabled:opacity-50 whitespace-nowrap"
                  >
                    <Search className="h-4 w-4" />
                    {discoverLoading ? 'Checking Market…' : 'Search Nearby'}
                  </button>
                </div>
              </div>

              {/* Discovery Results */}
              {discovery && discovery.market_active && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E4D9C9] pb-3">
                    <div>
                      <h3 className="font-editorial text-xl font-semibold text-[#1C1917]">
                        {discovery.active_hotels_count} Live Partner{' '}
                        {discovery.active_hotels_count === 1 ? 'Hotel' : 'Hotels'} Available
                      </h3>
                      <p className="text-xs text-[#78716C]">
                        Within {discovery.radius_km} km
                        {discovery.city ? ` · ${discovery.city}` : ''}
                        {typeof discovery.starting_floor_paise === 'number'
                          ? ` · Starting from ${formatPaiseToINR(discovery.starting_floor_paise)}`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('auction')}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#B85032] px-4 py-2 text-sm font-medium text-white hover:bg-[#9A3F24] whitespace-nowrap"
                    >
                      Start 60s Bid
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>

                  {discoveredHotels.length > 0 ? (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {discoveredHotels.map((hotel) => {
                        const tiers = hotel.room_tiers ?? [];
                        return (
                          <article
                            key={hotel.property_id}
                            className="flex flex-col justify-between rounded-2xl border border-[#E4D9C9] bg-white p-5 space-y-4"
                          >
                            <div className="space-y-1.5">
                              <h4 className="text-base font-semibold text-[#1C1917]">{hotel.name}</h4>
                              <p className="text-xs text-[#78716C]">
                                {hotel.distance_km.toFixed(1)} km away
                                {hotel.city ? ` · ${hotel.city}` : ''}
                                {typeof hotel.google_rating === 'number'
                                  ? ` · ${hotel.google_rating.toFixed(1)} ★`
                                  : typeof hotel.star_rating === 'number'
                                    ? ` · ${hotel.star_rating}-Star`
                                    : ''}
                              </p>
                              {hotel.address && (
                                <p className="text-xs text-[#57534E] line-clamp-2">{hotel.address}</p>
                              )}
                            </div>

                            <div className="space-y-2 border-t border-[#F3EDE3] pt-3">
                              {typeof hotel.starting_floor_paise === 'number' && (
                                <div className="flex items-baseline justify-between text-xs">
                                  <span className="text-[#78716C]">Starting Floor</span>
                                  <span className="font-mono-tabular text-sm font-semibold text-[#1C1917]">
                                    {formatPaiseToINR(hotel.starting_floor_paise)}
                                  </span>
                                </div>
                              )}
                              {tiers.length > 0 && (
                                <div className="space-y-1 text-xs text-[#57534E]">
                                  {tiers.map((t) => {
                                    const floor = t.starting_floor_paise ?? t.floor_price_paise;
                                    return (
                                      <div key={t.room_tier_id ?? t.room_tier} className="flex justify-between">
                                        <span>{t.room_tier}</span>
                                        <span className="font-mono-tabular">
                                          {typeof floor === 'number' ? formatPaiseToINR(floor) : 'Available'}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-[#E4D9C9] bg-white p-5 text-sm text-[#57534E]">
                      Market is active with {discovery.active_hotels_count} partner hotel(s).
                      {discovery.available_room_tiers && discovery.available_room_tiers.length > 0
                        ? ` Available tiers: ${discovery.available_room_tiers.join(' · ')}.`
                        : ''}
                    </div>
                  )}
                </div>
              )}

              {discovery && !discovery.market_active && (
                <div className="rounded-2xl border border-[#E4D9C9] bg-white p-8 text-center space-y-3">
                  <MapPin className="mx-auto h-7 w-7 text-[#B85032]" />
                  <h3 className="font-editorial text-xl font-semibold text-[#1C1917]">
                    No live partner hotels within this radius yet
                  </h3>
                  <p className="mx-auto max-w-md text-sm text-[#57534E]">
                    {discovery.message ??
                      `We checked ${radiusKm} km around (${latInput}, ${lngInput}). Expand your search radius to discover live hotels further out.`}
                  </p>
                  {radiusKm < 50 && (
                    <button
                      type="button"
                      onClick={handleExpandRadius}
                      className="mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#B85032] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#9A3F24]"
                    >
                      Expand Search Radius to {Math.min(50, radiusKm + 15)} km
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* AUCTION TAB */}
          {activeTab === 'auction' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-[#E4D9C9] bg-white p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-semibold text-[#1C1917]">60-Second Reverse Auction</h2>
                    <p className="text-xs text-[#78716C]">
                      All-inclusive tariff (5% room GST included). Hotels compete in real time.
                    </p>
                  </div>
                  <span className="font-mono-tabular text-2xl font-semibold text-[#B85032]">
                    {formatPaiseToINR(bidPaise)}
                  </span>
                </div>

                {/* Room Tier Segmented Control */}
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[#57534E]">Room Tier</label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {CANONICAL_ROOM_TIERS.map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setSelectedTier(tier)}
                        className={`min-h-[44px] rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                          selectedTier === tier
                            ? 'border-[#B85032] bg-[#F8EAE4] text-[#9A3F24]'
                            : 'border-[#E4D9C9] bg-[#FAF7F2] text-[#57534E] hover:text-[#1C1917]'
                        }`}
                      >
                        {ROOM_TIER_LABELS[tier]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Bid Slider & Direct Input */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-[#78716C]">
                    <span className="font-mono-tabular">{formatPaiseToINR(MIN_BID_PAISE)}</span>
                    <span>All-Inclusive Tonight Bid</span>
                    <span className="font-mono-tabular">{formatPaiseToINR(MAX_BID_PAISE)}</span>
                  </div>
                  <input
                    type="range"
                    min={MIN_BID_PAISE}
                    max={MAX_BID_PAISE}
                    step={10_000}
                    value={bidPaise}
                    onChange={(e) => setBidPaise(Number(e.target.value))}
                    className="instay-slider w-full"
                  />
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#F3EDE3] p-3 text-xs">
                    <div>
                      <span className="block text-[#78716C]">Base Tariff</span>
                      <span className="font-mono-tabular font-medium text-[#1C1917]">
                        {formatPaiseToINR(breakdown.baseTariffPaise)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#78716C]">Room GST (5%)</span>
                      <span className="font-mono-tabular font-medium text-[#1C1917]">
                        {formatPaiseToINR(breakdown.roomGstPaise)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#78716C]">Radius</span>
                      <span className="font-mono-tabular font-medium text-[#1C1917]">
                        {radiusKm} km
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-xs text-[#78716C]">
                    {parsedCoords
                      ? `Coords: ${parsedCoords.lat.toFixed(4)}, ${parsedCoords.lng.toFixed(4)}`
                      : 'Set coordinates in Discover first'}
                  </span>
                  <button
                    type="button"
                    disabled={auctionBusy || !parsedCoords}
                    onClick={handleBroadcastAuction}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#B85032] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#9A3F24] disabled:opacity-50 whitespace-nowrap"
                  >
                    <Gavel className="h-4 w-4" />
                    {auctionBusy ? 'Broadcasting…' : 'Broadcast 60s Bid'}
                  </button>
                </div>
              </div>

              {/* Active Auction Countdown & Offers */}
              {activeAuctionId && (
                <div className="rounded-2xl border border-[#E4D9C9] bg-white p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-editorial text-lg font-semibold text-[#1C1917]">
                        Live Auction <span className="font-mono-tabular text-sm">{activeAuctionId}</span>
                      </h3>
                      <p className="text-xs text-[#78716C]">
                        Status: {activeAuctionStatus ?? 'ACTIVE'} · {offers.length} offer
                        {offers.length === 1 ? '' : 's'} received
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void hydrateAuctionAndBookings()}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E4D9C9] px-3 py-1.5 text-xs font-medium text-[#57534E] hover:bg-[#F3EDE3]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Sync
                    </button>
                  </div>

                  {activeAuctionExpiresMs && !escrowHold && (
                    <CountdownBar
                      expiresAtEpochMs={activeAuctionExpiresMs}
                      totalWindowMs={60_000}
                      label="Auction Window"
                    />
                  )}

                  {/* Escrow Hold Checkout */}
                  {escrowHold && escrowExpiresMs && (
                    <div className="rounded-xl border border-[#B85032]/30 bg-[#FAF7F2] p-5 space-y-4">
                      <CountdownBar
                        expiresAtEpochMs={escrowExpiresMs}
                        totalWindowMs={180_000}
                        label="180s UPI Payment Hold"
                      />
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-1.5">
                          <p className="text-xs font-medium text-[#78716C]">
                            Booking Hold · <span className="font-mono-tabular">{escrowHold.booking_id}</span>
                          </p>
                          <p className="font-mono-tabular text-2xl font-semibold text-[#1C1917]">
                            {formatPaiseToINR(
                              escrowHold.agreed_price_paise ?? escrowHold.gross_amount_paise ?? bidPaise
                            )}
                          </p>
                          {escrowHold.upi_intent_url && (
                            <div className="flex flex-wrap gap-2 pt-2">
                              <a
                                href={escrowHold.upi_intent_url}
                                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#B85032] px-4 py-2 text-sm font-medium text-white hover:bg-[#9A3F24]"
                              >
                                Pay via UPI App
                                <ExternalLink className="h-4 w-4" />
                              </a>
                              <button
                                type="button"
                                onClick={() => void copyValue('upi', escrowHold.upi_intent_url ?? '')}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E4D9C9] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#F3EDE3]"
                              >
                                {copiedKey === 'upi' ? <Check className="h-3.5 w-3.5 text-[#15803D]" /> : <Copy className="h-3.5 w-3.5" />}
                                Copy UPI Link
                              </button>
                            </div>
                          )}
                        </div>
                        {escrowHold.upi_intent_url && (
                          <QrCodeSvg value={escrowHold.upi_intent_url} size={156} label="UPI Payment QR" />
                        )}
                      </div>
                    </div>
                  )}

                  {/* Incoming Hotel Offers */}
                  {offers.length === 0 ? (
                    <p className="rounded-xl bg-[#FAF7F2] p-4 text-sm text-[#57534E]">
                      Waiting for nearby front desks and Auto-Pilot engines to respond…
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {offers.map((offer, idx) => {
                        const offerPaise =
                          offer.agreed_price_paise ?? offer.price_paise ?? offer.offer_gross_paise ?? bidPaise;
                        const distText =
                          typeof offer.distance_km === 'number'
                            ? `${offer.distance_km.toFixed(1)} km`
                            : typeof offer.distance_m === 'number'
                              ? `${(offer.distance_m / 1000).toFixed(1)} km`
                              : null;

                        return (
                          <div
                            key={`${offer.property_id}-${offer.room_tier_id}-${idx}`}
                            className="flex flex-col justify-between gap-4 rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] p-4 sm:flex-row sm:items-center"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="font-semibold text-[#1C1917]">
                                  {offer.property_name ?? offer.hotel_name ?? offer.property_id}
                                </h4>
                                {offer.auto_upgraded && (
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D]">
                                    <Sparkles className="h-3.5 w-3.5" />
                                    Complimentary Auto-Upgrade
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#78716C]">
                                {offer.offer_type === 'COUNTER' ? 'Counter Offer' : 'Bid Accepted'} ·{' '}
                                {offer.room_tier}
                                {distText ? ` · ${distText}` : ''}
                                {offer.perk_text ? ` · ${offer.perk_text}` : ''}
                                {offer.perks && offer.perks.length > 0 ? ` · ${offer.perks.join(', ')}` : ''}
                              </p>
                            </div>
                            <div className="flex items-center justify-between gap-4 sm:justify-end">
                              <span className="font-mono-tabular text-lg font-semibold text-[#1C1917]">
                                {formatPaiseToINR(offerPaise)}
                              </span>
                              <button
                                type="button"
                                disabled={auctionBusy}
                                onClick={() => void handleLockOffer(offer)}
                                className="min-h-[44px] rounded-xl bg-[#1C1917] px-4 py-2 text-sm font-medium text-white hover:bg-[#B85032] transition-colors whitespace-nowrap"
                              >
                                Lock Room
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* BOOKINGS & PASS TAB */}
          {activeTab === 'bookings' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold text-[#1C1917]">My Bookings & Check-In Passes</h2>
                <button
                  type="button"
                  disabled={!session || bookingsLoading}
                  onClick={() => void hydrateAuctionAndBookings()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E4D9C9] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#F3EDE3] disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${bookingsLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              {bookings.length === 0 ? (
                <div className="rounded-2xl border border-[#E4D9C9] bg-white p-8 text-center space-y-2">
                  <Ticket className="mx-auto h-7 w-7 text-[#78716C]" />
                  <p className="text-sm font-medium text-[#1C1917]">No bookings loaded yet</p>
                  <p className="text-xs text-[#78716C]">
                    Sign in with OTP and complete a reverse auction to view your confirmed Ed25519
                    check-in pass.
                  </p>
                </div>
              ) : (
                bookings.map((b) => {
                  const passToken = b.pass_token ?? b.ed25519_keycard_token;
                  const amount = b.agreed_price_paise ?? b.gross_paise;
                  const isExpanded = selectedPassBookingId === b.booking_id;

                  return (
                    <article
                      key={b.booking_id}
                      className="rounded-2xl border border-[#E4D9C9] bg-white p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <h3 className="text-base font-semibold text-[#1C1917]">
                            {b.property_name ?? b.hotel_name ?? b.property_id}
                          </h3>
                          <p className="text-xs text-[#78716C]">
                            <span className="font-mono-tabular">{b.booking_id}</span> · {b.room_tier} ·{' '}
                            <span className="font-medium text-[#1C1917]">{b.status}</span>
                            {b.checkout_time_ist ? ` · Checkout ${b.checkout_time_ist}` : ''}
                          </p>
                          {b.relocated_to_property_name && (
                            <p className="text-xs font-medium text-[#B85032]">
                              Relocated to {b.relocated_to_property_name}
                            </p>
                          )}
                        </div>
                        {typeof amount === 'number' && (
                          <span className="font-mono-tabular text-lg font-semibold text-[#1C1917]">
                            {formatPaiseToINR(amount)}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleArriveBooking(b.booking_id)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-4 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#F3EDE3]"
                        >
                          <LocateFixed className="h-3.5 w-3.5 text-[#B85032]" />
                          I&apos;ve Arrived (GPS)
                        </button>
                        {passToken && (
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedPassBookingId(isExpanded ? null : b.booking_id)
                            }
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#1C1917] px-4 py-2 text-xs font-medium text-white hover:bg-[#B85032]"
                          >
                            {isExpanded ? 'Hide Check-In Pass' : 'Show Offline Ed25519 Pass'}
                          </button>
                        )}
                      </div>

                      {passToken && isExpanded && (
                        <div className="flex flex-col gap-4 rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] p-4 sm:flex-row sm:items-center">
                          <QrCodeSvg value={passToken} size={168} label="Ed25519 Offline Check-In Pass" />
                          <div className="flex-1 space-y-2 min-w-0">
                            <p className="text-xs font-semibold text-[#1C1917]">
                              Offline Ed25519 Check-In Pass
                            </p>
                            {b.checkout_time_ist && (
                              <p className="text-xs text-[#57534E]">
                                Valid until checkout:{' '}
                                <span className="font-mono-tabular font-medium text-[#1C1917]">
                                  {b.checkout_time_ist}
                                </span>
                              </p>
                            )}
                            <p className="break-all rounded-lg border border-[#E4D9C9] bg-white p-2 font-mono-tabular text-[11px] text-[#57534E]">
                              {passToken}
                            </p>
                            <button
                              type="button"
                              onClick={() => void copyValue(b.booking_id, passToken)}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E4D9C9] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#F3EDE3]"
                            >
                              {copiedKey === b.booking_id ? (
                                <Check className="h-3.5 w-3.5 text-[#15803D]" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              Copy Pass Token
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Right Column: Guest OTP Account Card */}
        <aside className="space-y-6 lg:col-span-4">
          <div className="rounded-2xl border border-[#E4D9C9] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#1C1917]">Guest Account</h2>
              {session && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#78716C] hover:text-[#B91C1C]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              )}
            </div>

            {session ? (
              <div className="space-y-2 text-sm">
                <p className="text-[#57534E]">
                  Signed in as <span className="font-mono-tabular font-medium text-[#1C1917]">{session.phone}</span>
                </p>
                <p className="text-xs text-[#78716C]">
                  Guest ID: <span className="font-mono-tabular">{session.guestId}</span>
                </p>
                <p className="text-xs text-[#78716C]">
                  Real-time channel:{' '}
                  <span className="font-mono-tabular text-[#1C1917]">/ws/guest/{session.guestId}</span>
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-[#78716C]">
                  Authenticate via SMS/WhatsApp OTP to broadcast reverse auctions and store offline
                  passes.
                </p>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#57534E]">Mobile Number</label>
                  <input
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="+919876543210"
                    className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3.5 py-2.5 font-mono-tabular text-sm focus:border-[#B85032] focus:bg-white focus:outline-none"
                  />
                </div>
                {!otpSent ? (
                  <button
                    type="button"
                    disabled={authBusy || !phoneInput.trim()}
                    onClick={() => void handleSendOtp()}
                    className="w-full min-h-[44px] rounded-xl bg-[#1C1917] px-4 py-2 text-sm font-medium text-white hover:bg-[#B85032] disabled:opacity-50"
                  >
                    {authBusy ? 'Sending OTP…' : 'Send OTP'}
                  </button>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#57534E]">
                        Verification Code
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value)}
                        placeholder="Enter OTP"
                        className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3.5 py-2.5 font-mono-tabular text-sm focus:border-[#B85032] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={authBusy || !otpInput.trim()}
                        onClick={() => void handleVerifyOtp()}
                        className="flex-1 min-h-[44px] rounded-xl bg-[#B85032] px-4 py-2 text-sm font-medium text-white hover:bg-[#9A3F24] disabled:opacity-50"
                      >
                        {authBusy ? 'Verifying…' : 'Verify & Sign In'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSendOtp()}
                        disabled={authBusy}
                        className="min-h-[44px] rounded-xl border border-[#E4D9C9] px-3 py-2 text-xs font-medium text-[#57534E] hover:bg-[#F3EDE3]"
                      >
                        Resend
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Mobile Fixed Bottom Thumb Navigation (<= 15% mobile viewport cap) */}
      <nav
        aria-label="Guest navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-3 items-center border-t border-[#E4D9C9] bg-[#FAF7F2]/95 backdrop-blur-md lg:hidden"
      >
        {(
          [
            { id: 'discover', label: 'Discover', icon: Compass },
            { id: 'auction', label: 'Live Bid', icon: Gavel },
            { id: 'bookings', label: 'Bookings', icon: Ticket },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                active ? 'text-[#B85032]' : 'text-[#78716C]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
