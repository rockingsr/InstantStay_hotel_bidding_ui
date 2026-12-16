// GuestMapScreen.tsx — Location-agnostic discovery map, radius/city switcher & reverse auction builder
import { useState } from 'react';
import {
  MapPin,
  RefreshCw,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Star,
  Bed,
  Users,
  Sparkles,
  Crosshair,
  Expand,
  AlertCircle,
} from 'lucide-react';
import InteractiveDiscoveryMap from '@/components/InteractiveDiscoveryMap';
import {
  CANONICAL_ROOM_TIERS,
  type BidConfidence,
  type CanonicalRoomTier,
  type DiscoveryLocation,
  type DiscoveryZone,
  type HotelItem,
} from './types';

interface GuestMapScreenProps {
  userCoords: { lat: number; lng: number; label: string; isRealGps: boolean };
  locatingGps: boolean;
  onLocateGps: () => void;
  availableZones: DiscoveryZone[];
  selectedZoneId: string;
  onSelectZone: (zoneId: string) => void;
  onSetCustomCoords: (lat: number, lng: number, label?: string) => void;
  radiusKm: number;
  setRadiusKm: (r: number) => void;
  onExpandRadius: () => void;
  roomTier: CanonicalRoomTier;
  setRoomTier: (t: CanonicalRoomTier) => void;
  marketActive: boolean;
  activeHotelsCount: number;
  businessDate: string;
  isDiscovering: boolean;
  onRefreshDiscovery: () => void;
  zoneLockoutReason: string | null;
  stayMode: string;
  setStayMode: (m: string) => void;
  selectedLocation: DiscoveryLocation;
  showHotelsList: boolean;
  setShowHotelsList: (v: boolean) => void;
  hotelsList: HotelItem[];
  onSelectHotelDetail?: (propertyId: string) => void;
  roomCount: number;
  setRoomCount: (c: number) => void;
  guestCount: number;
  setGuestCount: (c: number) => void;
  bidPrice: number;
  setBidPrice: (p: number) => void;
  confidence: BidConfidence;
  handleBroadcastBid: () => Promise<void>;
  triggerHaptic: (type: string) => void;
}

const RADIUS_OPTIONS = [15, 25, 50, 75];

const VERIFIED_RATING_CATEGORIES = [
  { id: 'all', label: 'All Verified', minStars: 1 },
  { id: '3star', label: '3★ Comfort', minStars: 3, maxStars: 3 },
  { id: '4star', label: '4★ Business', minStars: 4, maxStars: 4 },
  { id: '5star', label: '5★ Luxury', minStars: 5, maxStars: 5 },
] as const;

export default function GuestMapScreen({
  userCoords,
  locatingGps,
  onLocateGps,
  availableZones,
  selectedZoneId,
  onSelectZone,
  onSetCustomCoords,
  radiusKm,
  setRadiusKm,
  onExpandRadius,
  roomTier,
  setRoomTier,
  marketActive,
  activeHotelsCount,
  businessDate,
  isDiscovering,
  onRefreshDiscovery,
  zoneLockoutReason,
  stayMode,
  setStayMode,
  selectedLocation,
  showHotelsList,
  setShowHotelsList,
  hotelsList,
  onSelectHotelDetail,
  roomCount,
  setRoomCount,
  guestCount,
  setGuestCount,
  bidPrice,
  setBidPrice,
  confidence,
  handleBroadcastBid,
  triggerHaptic,
}: GuestMapScreenProps) {
  const [showCoordInput, setShowCoordInput] = useState(false);
  const [latInput, setLatInput] = useState(String(userCoords.lat));
  const [lngInput, setLngInput] = useState(String(userCoords.lng));
  const [ratingCategory, setRatingCategory] = useState<string>('all');
  const [targetHotelId, setTargetHotelId] = useState<string | null>(null);

  const filteredHotels = hotelsList.filter((h) => {
    const cat = VERIFIED_RATING_CATEGORIES.find((c) => c.id === ratingCategory);
    if (!cat || cat.id === 'all') return true;
    const stars = Math.round(h.stars || h.rating || 4);
    if ('maxStars' in cat && cat.maxStars) {
      return stars === cat.minStars;
    }
    return stars >= cat.minStars;
  });

  const displayHotels = filteredHotels.length > 0 ? filteredHotels : hotelsList;
  const targetedHotel = targetHotelId
    ? displayHotels.find((h) => h.id === targetHotelId) || null
    : null;

  const lowestFloor =
    displayHotels.length > 0
      ? Math.min(...displayHotels.map((h) => h.basePrice || 1200))
      : null;

  const handleApplyCoords = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedLat = Number(latInput);
    const parsedLng = Number(lngInput);
    if (
      Number.isFinite(parsedLat) &&
      Number.isFinite(parsedLng) &&
      parsedLat >= -90 &&
      parsedLat <= 90 &&
      parsedLng >= -180 &&
      parsedLng <= 180
    ) {
      onSetCustomCoords(parsedLat, parsedLng);
      setShowCoordInput(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#FAF7F2]">
      {/* Location & Radius Bar */}
      <div className="px-3.5 py-2.5 bg-white border-b border-[#E7E0D5] space-y-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onLocateGps}
            disabled={locatingGps}
            className="h-10 px-2.5 rounded-xl bg-[#FAF7F2] hover:bg-[#F3EDE2] border border-[#E7E0D5] text-[#C25E3A] text-xs font-semibold flex items-center gap-1.5 shrink-0 transition cursor-pointer"
            title="Detect GPS location"
          >
            <Crosshair className={`w-3.5 h-3.5 ${locatingGps ? 'animate-spin' : ''}`} />
            <span>GPS</span>
          </button>

          {availableZones.length > 0 ? (
            <select
              value={selectedZoneId}
              onChange={(e) => {
                if (e.target.value === '__coords__') {
                  setShowCoordInput(true);
                } else if (e.target.value) {
                  onSelectZone(e.target.value);
                }
              }}
              aria-label="Select destination city"
              className="flex-1 h-10 bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 text-xs font-semibold text-[#1C1917] outline-none focus:border-[#C25E3A] min-w-0"
            >
              {!selectedZoneId && (
                <option value="">
                  {userCoords.isRealGps ? 'Current GPS Location' : userCoords.label}
                </option>
              )}
              {availableZones.map((z) => {
                const activeCount = Number(
                  (z as unknown as Record<string, unknown>).active_hotels ??
                    z.active_hotels_count ??
                    0,
                );
                return (
                  <option key={z.zone_id} value={z.zone_id}>
                    {z.city_name}
                    {z.state_code ? `, ${z.state_code}` : ''}
                    {activeCount > 0 ? ` (${activeCount} live)` : ''}
                  </option>
                );
              })}
              <option value="__coords__">Enter custom coordinates…</option>
            </select>
          ) : (
            <button
              type="button"
              onClick={() => setShowCoordInput((v) => !v)}
              className="flex-1 h-10 bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 text-left text-xs font-semibold text-[#1C1917] flex items-center gap-1.5 truncate"
            >
              <MapPin className="w-3.5 h-3.5 text-[#C25E3A] shrink-0" />
              <span className="truncate">{userCoords.label}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRefreshDiscovery}
            disabled={isDiscovering}
            title="Refresh nearby partner hotels"
            className="w-10 h-10 rounded-xl bg-[#FAF7F2] hover:bg-[#F3EDE2] border border-[#E7E0D5] text-[#57534E] hover:text-[#1C1917] flex items-center justify-center shrink-0 transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isDiscovering ? 'animate-spin text-[#C25E3A]' : ''}`} />
          </button>
        </div>

        {/* Optional Custom Coordinates Entry */}
        {showCoordInput && (
          <form onSubmit={handleApplyCoords} className="flex items-center gap-2 pt-1">
            <input
              type="number"
              step="any"
              value={latInput}
              onChange={(e) => setLatInput(e.target.value)}
              placeholder="Latitude"
              className="flex-1 h-9 bg-[#FAF7F2] border border-[#E7E0D5] rounded-lg px-2.5 text-xs font-mono text-[#1C1917] outline-none focus:border-[#C25E3A]"
              required
            />
            <input
              type="number"
              step="any"
              value={lngInput}
              onChange={(e) => setLngInput(e.target.value)}
              placeholder="Longitude"
              className="flex-1 h-9 bg-[#FAF7F2] border border-[#E7E0D5] rounded-lg px-2.5 text-xs font-mono text-[#1C1917] outline-none focus:border-[#C25E3A]"
              required
            />
            <button
              type="submit"
              className="h-9 px-3 rounded-lg bg-[#C25E3A] text-white text-xs font-semibold hover:bg-[#A64B2A]"
            >
              Go
            </button>
          </form>
        )}

        {/* Radius Selector + Stay Mode */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {RADIUS_OPTIONS.map((km) => (
              <button
                key={km}
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setRadiusKm(km);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono tabular-nums font-semibold transition cursor-pointer ${
                  radiusKm === km
                    ? 'bg-[#1C1917] text-white'
                    : 'bg-[#FAF7F2] text-[#57534E] border border-[#E7E0D5] hover:text-[#1C1917]'
                }`}
              >
                {km} km
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-[#FAF7F2] border border-[#E7E0D5] p-0.5 rounded-lg">
            {[
              { id: 'tonight', label: 'Tonight' },
              { id: 'dayuse', label: 'Day Use' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setStayMode(m.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                  stayMode === m.id
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Map Viewport */}
      <div className="relative h-52 sm:h-60 border-b border-[#E7E0D5]">
        <InteractiveDiscoveryMap
          center={userCoords}
          radiusKm={radiusKm}
          hotels={hotelsList}
          bidPrice={bidPrice}
          selectedRoomTier={roomTier}
          marketActive={marketActive}
          activeHotelsCount={activeHotelsCount}
          locatingGps={locatingGps}
          onLocateGps={onLocateGps}
          onSelectHotel={(hotel) => onSelectHotelDetail?.(hotel.id)}
          onMapPickCoords={(lat, lng) => onSetCustomCoords(lat, lng)}
        />
      </div>

      {/* Operational Pause Banner */}
      {zoneLockoutReason && (
        <div className="mx-3.5 mt-3 p-3 rounded-xl bg-[#B45309]/10 border border-[#B45309]/30 text-[#92400E] text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{zoneLockoutReason}</span>
        </div>
      )}

      {/* Main Content Card */}
      <div className="flex-1 p-3.5 space-y-3.5">
        {/* Physical Verification Rating & Room Category Selector */}
        <div className="bg-white border border-[#E7E0D5] rounded-2xl p-3.5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E] block">
                1. Physical Audit Rating &amp; Room Category
              </span>
              <span className="text-[10px] text-[#1F6F54] font-medium">
                42-Point On-Ground Audited · 0% Hotel Commission
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs text-[#57534E]">
              <span className="inline-flex items-center gap-1.5">
                <Bed className="w-3.5 h-3.5 text-[#C25E3A]" />
                <button
                  type="button"
                  onClick={() => setRoomCount(Math.max(1, roomCount - 1))}
                  className="w-6 h-6 rounded-md bg-[#FAF7F2] border border-[#E7E0D5] text-[#1C1917] font-bold"
                >
                  -
                </button>
                <span className="font-mono tabular-nums font-bold text-[#1C1917] w-3 text-center">
                  {roomCount}
                </span>
                <button
                  type="button"
                  onClick={() => setRoomCount(Math.min(5, roomCount + 1))}
                  className="w-6 h-6 rounded-md bg-[#FAF7F2] border border-[#E7E0D5] text-[#1C1917] font-bold"
                >
                  +
                </button>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#C25E3A]" />
                <button
                  type="button"
                  onClick={() => setGuestCount(Math.max(1, guestCount - 1))}
                  className="w-6 h-6 rounded-md bg-[#FAF7F2] border border-[#E7E0D5] text-[#1C1917] font-bold"
                >
                  -
                </button>
                <span className="font-mono tabular-nums font-bold text-[#1C1917] w-3 text-center">
                  {guestCount}
                </span>
                <button
                  type="button"
                  onClick={() => setGuestCount(Math.min(10, guestCount + 1))}
                  className="w-6 h-6 rounded-md bg-[#FAF7F2] border border-[#E7E0D5] text-[#1C1917] font-bold"
                >
                  +
                </button>
              </span>
            </div>
          </div>

          {/* Physical Verification Star Rating Category */}
          <div className="grid grid-cols-4 gap-1.5">
            {VERIFIED_RATING_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setRatingCategory(cat.id);
                  setTargetHotelId(null);
                }}
                className={`min-h-[34px] px-2 py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
                  ratingCategory === cat.id
                    ? 'bg-[#1F6F54] text-white shadow-xs'
                    : 'bg-[#FAF7F2] text-[#57534E] border border-[#E7E0D5] hover:text-[#1C1917]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Canonical Room Tier */}
          <div className="grid grid-cols-4 gap-1.5">
            {CANONICAL_ROOM_TIERS.map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setRoomTier(tier);
                }}
                className={`min-h-[38px] px-2 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  roomTier === tier
                    ? 'bg-[#1C1917] text-white shadow-xs'
                    : 'bg-[#FAF7F2] text-[#57534E] border border-[#E7E0D5] hover:text-[#1C1917]'
                }`}
              >
                {tier}
              </button>
            ))}
          </div>
        </div>

        {!marketActive && !isDiscovering ? (
          /* Calm Warm Luxury Hospitality Empty State */
          <div className="bg-white border border-[#E7E0D5] rounded-2xl p-5 text-center space-y-3.5 shadow-xs">
            <div className="w-11 h-11 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D5] flex items-center justify-center text-[#C25E3A] mx-auto">
              <MapPin className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="font-serif-display text-xl font-bold text-[#1C1917]">
                No live {roomTier} rooms within {radiusKm} km yet
              </h3>
              <p className="text-xs text-[#57534E] leading-relaxed max-w-xs mx-auto">
                Select another room tier above (such as Deluxe), expand your search radius, or switch to an active city.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              {roomTier !== 'Deluxe' && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setRoomTier('Deluxe');
                  }}
                  className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1F6F54] hover:bg-[#175742] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-[0.99] cursor-pointer"
                >
                  <Bed className="w-3.5 h-3.5" />
                  <span>Switch to Deluxe Tier</span>
                </button>
              )}
              <button
                type="button"
                onClick={onExpandRadius}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-[0.99] cursor-pointer"
              >
                <Expand className="w-3.5 h-3.5" />
                <span>
                  {radiusKm < 25
                    ? 'Expand to 25 km'
                    : radiusKm < 50
                    ? 'Expand to 50 km'
                    : radiusKm < 75
                    ? 'Expand to 75 km'
                    : 'Reset to 25 km'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setShowCoordInput(true)}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FAF7F2] hover:bg-[#F3EDE2] border border-[#E7E0D5] text-[#1C1917] text-xs font-semibold transition cursor-pointer"
              >
                Change Coordinates
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Live Nearby Supply Summary + Select Hotel to Bid Drawer */}
            <div className="bg-white border border-[#E7E0D5] rounded-2xl overflow-hidden shadow-xs">
              <button
                type="button"
                onClick={() => setShowHotelsList(!showHotelsList)}
                className="w-full px-3.5 py-3 flex items-center justify-between text-left hover:bg-[#FAF7F2]/60 transition cursor-pointer"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#1F6F54] font-mono tabular-nums">
                      {displayHotels.length} PHYSICALLY VERIFIED{' '}
                      {displayHotels.length === 1 ? 'HOTEL' : 'HOTELS'}
                    </span>
                    {businessDate && (
                      <span className="text-[11px] text-[#57534E] font-mono">· {businessDate}</span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#57534E] mt-0.5 tabular-nums">
                    {targetedHotel
                      ? `Bidding on: ${targetedHotel.name} (From ₹${targetedHotel.basePrice.toLocaleString('en-IN')})`
                      : lowestFloor
                      ? `2. Select a hotel or bid all · Empty-inventory floors from ₹${lowestFloor.toLocaleString('en-IN')}`
                      : `Within ${radiusKm} km of ${selectedLocation.name}`}
                  </p>
                </div>
                <div className="flex items-center gap-1 text-xs font-semibold text-[#C25E3A]">
                  <span>{showHotelsList ? 'Hide' : 'Select Hotel'}</span>
                  {showHotelsList ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </div>
              </button>

              {showHotelsList && displayHotels.length > 0 && (
                <div className="border-t border-[#E7E0D5] divide-y divide-[#E7E0D5] max-h-60 overflow-y-auto">
                  {targetHotelId && (
                    <div className="px-3.5 py-2 bg-[#FAF7F2] flex items-center justify-between text-xs">
                      <span className="text-[#57534E]">
                        Targeting <strong className="text-[#1C1917]">{targetedHotel?.name}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setTargetHotelId(null)}
                        className="text-[#C25E3A] font-semibold hover:underline cursor-pointer"
                      >
                        Broadcast to All ({displayHotels.length})
                      </button>
                    </div>
                  )}
                  {displayHotels.map((hotel) => {
                    const isSelectedForBid = targetHotelId === hotel.id;
                    return (
                      <div
                        key={hotel.id}
                        className={`px-3.5 py-2.5 flex items-center justify-between gap-2 transition ${
                          isSelectedForBid ? 'bg-[#1F6F54]/8' : 'hover:bg-[#FAF7F2]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            setTargetHotelId(isSelectedForBid ? null : hotel.id);
                            setBidPrice(
                              Math.min(7800, Math.max(1200, hotel.basePrice || 2200)),
                            );
                          }}
                          className="flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-[#1C1917] truncate">
                              {hotel.name}
                            </span>
                            <span className="text-[10px] font-semibold text-[#1F6F54]">
                              · Verified {Math.round(hotel.stars || 4)}★
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-[#57534E] mt-0.5">
                            <span className="inline-flex items-center gap-0.5 text-[#B45309] font-semibold">
                              <Star className="w-3 h-3 fill-[#B45309]" /> {hotel.rating.toFixed(1)}
                            </span>
                            <span>·</span>
                            <span className="font-mono tabular-nums">{hotel.distance}</span>
                            <span>·</span>
                            <span className="text-[#1F6F54] font-medium">
                              {hotel.vacantRooms || 3} empty rooms
                            </span>
                          </div>
                        </button>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right">
                            <div className="text-xs font-mono font-bold tabular-nums text-[#1C1917]">
                              ₹{hotel.basePrice.toLocaleString('en-IN')}
                            </div>
                            <div className="text-[10px] text-[#57534E]">nominal floor</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              setTargetHotelId(isSelectedForBid ? null : hotel.id);
                              setBidPrice(
                                Math.min(7800, Math.max(1200, hotel.basePrice || 2200)),
                              );
                            }}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                              isSelectedForBid
                                ? 'bg-[#1F6F54] text-white'
                                : 'bg-[#FAF7F2] border border-[#E7E0D5] text-[#1C1917] hover:border-[#C25E3A]'
                            }`}
                          >
                            {isSelectedForBid ? 'Selected' : 'Select'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectHotelDetail?.(hotel.id)}
                            className="px-2 py-1.5 rounded-lg text-[11px] text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                            title="View hotel audit details"
                          >
                            Details
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 60-Second Reverse Auction Bid Builder (₹1,200 – ₹7,800) */}
            <div className="bg-white border border-[#E7E0D5] rounded-2xl p-4 space-y-3.5 shadow-xs">
              <div className="flex items-end justify-between">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E] block">
                    3. Your Live Negotiation Bid
                  </span>
                  <div className="text-3xl font-bold font-mono tabular-nums text-[#1C1917] tracking-tight mt-0.5">
                    ₹{bidPrice.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="text-right">
                  <span className={`text-xs font-semibold ${confidence.color}`}>
                    {confidence.label}
                  </span>
                  <span className="text-[11px] text-[#57534E] block font-mono tabular-nums">
                    0% OTA Markup · {roomTier}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <input
                  type="range"
                  min={1200}
                  max={7800}
                  step={100}
                  value={bidPrice}
                  onChange={(e) => {
                    triggerHaptic('light');
                    setBidPrice(Number(e.target.value));
                  }}
                  aria-label="Bid price in INR"
                  className="w-full accent-[#C25E3A] cursor-pointer h-2 bg-[#F3EDE2] rounded-lg"
                />
                <div className="flex justify-between text-[11px] font-mono tabular-nums text-[#57534E]">
                  <span>₹1,200</span>
                  <span>
                    Nominal Empty-Inventory Floor ₹
                    {(targetedHotel?.basePrice || selectedLocation.recBid).toLocaleString('en-IN')}
                  </span>
                  <span>₹7,800</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleBroadcastBid}
                disabled={Boolean(zoneLockoutReason)}
                className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-[#C25E3A] hover:bg-[#A64B2A] disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {targetedHotel
                    ? `Broadcast ₹${bidPrice.toLocaleString('en-IN')} Bid to ${targetedHotel.name}`
                    : `Broadcast ₹${bidPrice.toLocaleString('en-IN')} to ${displayHotels.length} Verified ${
                        displayHotels.length === 1 ? 'Hotel' : 'Hotels'
                      }`}
                </span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
