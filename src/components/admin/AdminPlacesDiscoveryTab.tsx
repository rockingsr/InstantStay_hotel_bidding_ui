// AdminPlacesDiscoveryTab.tsx — Global Google Places hotel search + 1-click onboarding drawer
import React, { useState } from 'react';
import {
  Search,
  MapPin,
  Star,
  Sparkles,
  CheckCircle2,
  X,
  Copy,
  KeyRound,
  Building2,
  Plus,
  Trash2,
  Loader2,
  Globe,
} from 'lucide-react';
import { API_BASE, buildApiHeaders, parseApiError } from '@/config/api';

export interface PlaceSearchResult {
  google_place_id: string;
  name: string;
  formatted_address?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  lat?: number;
  lng?: number;
  rating?: number;
  user_rating_count?: number;
  phone?: string;
  website?: string;
  photo_url?: string;
  already_onboarded?: boolean;
  existing_property_id?: string | null;
}

interface CustomRoomTierInput {
  tier_name: string;
  base_floor_inr: string;
  total_capacity: string;
  auto_perk_text: string;
}

interface OnboardedResult {
  property_id: string;
  property_name: string;
  city?: string;
  zone_id?: string;
  initial_pin: string;
  pin_note?: string;
}

interface AdminPlacesDiscoveryTabProps {
  adminToken: string;
  onNotify: (message: string, type?: 'success' | 'error' | 'info') => void;
  onPropertyOnboarded?: () => void;
}

const DEFAULT_TIERS: CustomRoomTierInput[] = [
  { tier_name: 'Standard', base_floor_inr: '1800', total_capacity: '10', auto_perk_text: 'Complimentary Wi-Fi' },
  { tier_name: 'Deluxe', base_floor_inr: '2600', total_capacity: '8', auto_perk_text: 'Complimentary Breakfast' },
];

export default function AdminPlacesDiscoveryTab({
  adminToken,
  onNotify,
  onPropertyOnboarded,
}: AdminPlacesDiscoveryTabProps) {
  const [searchMode, setSearchMode] = useState<'text' | 'nearby'>('text');
  const [query, setQuery] = useState('');
  const [regionCode, setRegionCode] = useState('IN');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [radiusMeters, setRadiusMeters] = useState('15000');

  const [results, setResults] = useState<PlaceSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Onboarding Drawer State
  const [selectedPlace, setSelectedPlace] = useState<PlaceSearchResult | null>(null);
  const [gstin, setGstin] = useState('');
  const [pan, setPan] = useState('');
  const [entityType, setEntityType] = useState('PRIVATE_LIMITED');
  const [activateImmediately, setActivateImmediately] = useState(true);
  const [useCustomTiers, setUseCustomTiers] = useState(false);
  const [customTiers, setCustomTiers] = useState<CustomRoomTierInput[]>(DEFAULT_TIERS);
  const [onboarding, setOnboarding] = useState(false);

  // One-time Front Desk Credentials Result Card
  const [onboardedCreds, setOnboardedCreds] = useState<OnboardedResult | null>(null);
  const [copiedField, setCopiedField] = useState<'pin' | 'id' | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearchError(null);

    const payload: Record<string, unknown> = { mode: searchMode };
    if (searchMode === 'text') {
      if (!query.trim()) {
        setSearchError('Enter a city or hotel name to search.');
        return;
      }
      payload.query = query.trim();
      if (regionCode.trim()) payload.region_code = regionCode.trim().toUpperCase();
    } else {
      const parsedLat = Number(lat);
      const parsedLng = Number(lng);
      const parsedRadius = Number(radiusMeters) || 15000;
      if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng)) {
        setSearchError('Enter valid numeric latitude and longitude coordinates.');
        return;
      }
      payload.lat = parsedLat;
      payload.lng = parsedLng;
      payload.radius_meters = parsedRadius;
    }

    setSearching(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/admin/discovery/places-search`, {
        method: 'POST',
        headers: buildApiHeaders(adminToken),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Places search failed'));
      }
      const data = await res.json();
      const places: PlaceSearchResult[] = data.places || data.results || (Array.isArray(data) ? data : []);
      setResults(places);
      setHasSearched(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to search Google Places';
      setSearchError(msg);
      onNotify(msg, 'error');
    } finally {
      setSearching(false);
    }
  };

  const openOnboardDrawer = (place: PlaceSearchResult) => {
    setSelectedPlace(place);
    setGstin('');
    setPan('');
    setEntityType('PRIVATE_LIMITED');
    setActivateImmediately(true);
    setUseCustomTiers(false);
    setCustomTiers(DEFAULT_TIERS);
  };

  const handleOnboardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlace) return;

    setOnboarding(true);
    try {
      const body: Record<string, unknown> = {
        google_place_id: selectedPlace.google_place_id,
        activate_immediately: activateImmediately,
        entity_type: entityType,
      };
      if (gstin.trim()) body.gstin = gstin.trim().toUpperCase();
      if (pan.trim()) body.pan = pan.trim().toUpperCase();
      if (useCustomTiers && customTiers.length > 0) {
        body.room_tiers = customTiers
          .filter((t) => t.tier_name.trim())
          .map((t) => ({
            tier_name: t.tier_name.trim(),
            base_floor_paise: Math.max(100000, Math.round(Number(t.base_floor_inr || 1500) * 100)),
            total_capacity: Math.max(1, Number(t.total_capacity || 5)),
            auto_perk_text: t.auto_perk_text.trim() || undefined,
          }));
      }

      const res = await fetch(`${API_BASE}/api/v1/admin/properties/onboard`, {
        method: 'POST',
        headers: buildApiHeaders(adminToken),
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Hotel onboarding failed'));
      }
      const data = await res.json();

      const propId =
        data.property?.property_id || data.property_id || selectedPlace.google_place_id;
      const initialPin =
        data.front_desk_credentials?.initial_pin ||
        data.initial_pin ||
        data.master_pin ||
        'Generated (check server logs)';

      setOnboardedCreds({
        property_id: propId,
        property_name: data.property?.name || selectedPlace.name,
        city: data.property?.city || selectedPlace.city,
        zone_id: data.zone?.zone_id || data.zone_id,
        initial_pin: String(initialPin),
        pin_note: data.front_desk_credentials?.note,
      });

      setResults((prev) =>
        prev.map((p) =>
          p.google_place_id === selectedPlace.google_place_id
            ? { ...p, already_onboarded: true, existing_property_id: propId }
            : p
        )
      );
      setSelectedPlace(null);
      onNotify(`Onboarded ${selectedPlace.name} (${propId})`, 'success');
      onPropertyOnboarded?.();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Onboarding failed', 'error');
    } finally {
      setOnboarding(false);
    }
  };

  const copyValue = (value: string, field: 'pin' | 'id') => {
    navigator.clipboard?.writeText(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Search Card */}
      <div className="bg-white border border-[#E7E0D5] rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#1C1917] flex items-center gap-2">
              <Globe className="w-5 h-5 text-[#C25E3A]" />
              Global Hotel Discovery (Google Places)
            </h2>
            <p className="text-xs text-[#57534E] mt-0.5">
              Search any city worldwide via InStay Core Engine and onboard verified hotels in one click.
            </p>
          </div>

          <div className="inline-flex bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-1">
            <button
              type="button"
              onClick={() => setSearchMode('text')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                searchMode === 'text'
                  ? 'bg-[#C25E3A] text-white'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Text Search
            </button>
            <button
              type="button"
              onClick={() => setSearchMode('nearby')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                searchMode === 'nearby'
                  ? 'bg-[#C25E3A] text-white'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Nearby Coords
            </button>
          </div>
        </div>

        <form onSubmit={handleSearch} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {searchMode === 'text' ? (
            <>
              <div className="md:col-span-7 relative">
                <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g. boutique hotels in Jaipur, Taj Connemara Chennai, hotels in Goa..."
                  className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] outline-none focus:border-[#C25E3A] focus:ring-2 focus:ring-[#C25E3A]/15"
                />
              </div>
              <div className="md:col-span-2">
                <input
                  type="text"
                  value={regionCode}
                  onChange={(e) => setRegionCode(e.target.value.toUpperCase().slice(0, 2))}
                  placeholder="Region (IN)"
                  maxLength={2}
                  className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3.5 py-2.5 text-sm font-mono uppercase text-[#1C1917] placeholder:text-[#A8A29E] outline-none focus:border-[#C25E3A]"
                />
              </div>
            </>
          ) : (
            <>
              <div className="md:col-span-3">
                <input
                  type="number"
                  step="any"
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                  placeholder="Latitude (e.g. 26.9124)"
                  className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#1C1917] outline-none focus:border-[#C25E3A]"
                />
              </div>
              <div className="md:col-span-3">
                <input
                  type="number"
                  step="any"
                  value={lng}
                  onChange={(e) => setLng(e.target.value)}
                  placeholder="Longitude (e.g. 75.7873)"
                  className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#1C1917] outline-none focus:border-[#C25E3A]"
                />
              </div>
              <div className="md:col-span-3">
                <input
                  type="number"
                  value={radiusMeters}
                  onChange={(e) => setRadiusMeters(e.target.value)}
                  placeholder="Radius (meters)"
                  className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#1C1917] outline-none focus:border-[#C25E3A]"
                />
              </div>
            </>
          )}

          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={searching}
              className="w-full min-h-[42px] bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold text-sm rounded-xl px-4 py-2.5 flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
              {searching ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Searching...
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  Search Places
                </>
              )}
            </button>
          </div>
        </form>

        {searchError && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-3.5 py-2.5 text-xs font-medium">
            {searchError}
          </div>
        )}
      </div>

      {/* One-time Front-Desk Credentials Banner */}
      {onboardedCreds && (
        <div className="bg-[#1F6F54]/8 border border-[#1F6F54]/30 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#1F6F54] text-white flex items-center justify-center shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
                  Hotel Onboarded — One-Time Front-Desk Credentials
                </h3>
                <p className="text-xs text-[#57534E] mt-0.5">
                  Share these credentials securely with <strong>{onboardedCreds.property_name}</strong>.
                  The initial PIN is shown only once.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOnboardedCreds(null)}
              className="text-[#57534E] hover:text-[#1C1917] p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-white border border-[#E7E0D5] rounded-xl p-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#78716C] block">
                  Property ID
                </span>
                <code className="text-sm font-mono font-bold text-[#1C1917] truncate block">
                  {onboardedCreds.property_id}
                </code>
              </div>
              <button
                type="button"
                onClick={() => copyValue(onboardedCreds.property_id, 'id')}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E7E0D5] text-xs font-semibold text-[#1C1917] hover:border-[#C25E3A] inline-flex items-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" />
                {copiedField === 'id' ? 'Copied' : 'Copy ID'}
              </button>
            </div>

            <div className="bg-white border border-[#1F6F54]/40 rounded-xl p-3.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#1F6F54] block">
                  Initial Front-Desk PIN
                </span>
                <code className="text-lg font-mono font-bold text-[#1F6F54] tracking-widest tabular-nums">
                  {onboardedCreds.initial_pin}
                </code>
              </div>
              <button
                type="button"
                onClick={() => copyValue(onboardedCreds.initial_pin, 'pin')}
                className="shrink-0 px-3 py-1.5 rounded-lg bg-[#1F6F54] text-white text-xs font-semibold hover:bg-[#175742] inline-flex items-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" />
                {copiedField === 'pin' ? 'Copied!' : 'Copy PIN'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Results Grid */}
      {hasSearched && results.length === 0 && !searching && (
        <div className="bg-white border border-[#E7E0D5] rounded-2xl p-10 text-center">
          <Building2 className="w-10 h-10 text-[#A8A29E] mx-auto mb-2" />
          <p className="font-semibold text-[#1C1917] text-sm">No hotels matched your query</p>
          <p className="text-xs text-[#57534E] mt-1">
            Try searching with a city name, neighborhood, or hotel chain name.
          </p>
        </div>
      )}

      {results.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {results.map((place) => (
            <div
              key={place.google_place_id}
              className="bg-white border border-[#E7E0D5] rounded-2xl p-4 flex flex-col justify-between gap-4 shadow-xs hover:border-[#C25E3A]/50 transition"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-[#1C1917] text-sm leading-snug">
                    {place.name}
                  </h3>
                  {place.already_onboarded && (
                    <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#1F6F54]/10 border border-[#1F6F54]/20 text-[#1F6F54] text-[10px] font-semibold">
                      <CheckCircle2 className="w-3 h-3" /> Onboarded
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#57534E] flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#C25E3A] shrink-0 mt-0.5" />
                  <span>{place.formatted_address || place.address || 'Address unavailable'}</span>
                </p>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#78716C] pt-1">
                  {place.rating !== undefined && (
                    <span className="inline-flex items-center gap-1 text-[#B45309] font-semibold tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-[#B45309]" />
                      {Number(place.rating).toFixed(1)}
                      {place.user_rating_count ? ` (${place.user_rating_count})` : ''}
                    </span>
                  )}
                  {(place.city || place.state) && (
                    <span>
                      {[place.city, place.state].filter(Boolean).join(', ')}
                    </span>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-[#F3EDE3] flex items-center justify-between gap-2">
                <code className="text-[10px] font-mono text-[#78716C] truncate max-w-[140px]">
                  {place.google_place_id}
                </code>
                {place.already_onboarded ? (
                  <span className="text-xs font-semibold text-[#1F6F54]">
                    Live in Directory
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => openOnboardDrawer(place)}
                    className="px-3.5 py-2 rounded-xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    1-Click Onboard
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 1-Click Onboarding Drawer */}
      {selectedPlace && (
        <div className="fixed inset-0 z-50 bg-[#1C1917]/45 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-lg bg-white h-full overflow-y-auto border-l border-[#E7E0D5] p-6 shadow-2xl flex flex-col justify-between">
            <form onSubmit={handleOnboardSubmit} className="space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-[#E7E0D5] pb-4">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-[#C25E3A]">
                    1-Click Hotel Onboarding
                  </span>
                  <h3 className="font-serif text-2xl font-semibold text-[#1C1917] mt-0.5">
                    {selectedPlace.name}
                  </h3>
                  <p className="text-xs text-[#57534E] mt-1">
                    {selectedPlace.formatted_address || selectedPlace.address}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPlace(null)}
                  className="w-9 h-9 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] flex items-center justify-center text-[#57534E]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534E] mb-1">
                    GSTIN (Optional)
                  </label>
                  <input
                    type="text"
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value.toUpperCase().slice(0, 15))}
                    placeholder="22AAAAA0000A1Z5"
                    className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2.5 text-xs font-mono text-[#1C1917] outline-none focus:border-[#C25E3A]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534E] mb-1">
                    PAN (Optional)
                  </label>
                  <input
                    type="text"
                    value={pan}
                    onChange={(e) => setPan(e.target.value.toUpperCase().slice(0, 10))}
                    placeholder="AAAAA0000A"
                    className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2.5 text-xs font-mono text-[#1C1917] outline-none focus:border-[#C25E3A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534E] mb-1">
                  Legal Entity Type
                </label>
                <select
                  value={entityType}
                  onChange={(e) => setEntityType(e.target.value)}
                  className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2.5 text-xs text-[#1C1917] outline-none focus:border-[#C25E3A]"
                >
                  <option value="PRIVATE_LIMITED">Private Limited</option>
                  <option value="PARTNERSHIP">Partnership / LLP</option>
                  <option value="PROPRIETORSHIP">Sole Proprietorship</option>
                  <option value="PUBLIC_LIMITED">Public Limited</option>
                </select>
              </div>

              <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] cursor-pointer">
                <input
                  type="checkbox"
                  checked={activateImmediately}
                  onChange={(e) => setActivateImmediately(e.target.checked)}
                  className="mt-0.5 accent-[#C25E3A]"
                />
                <div>
                  <span className="text-xs font-semibold text-[#1C1917] block">
                    Activate Immediately (Live Market)
                  </span>
                  <span className="text-[11px] text-[#57534E]">
                    Auto-creates city zone if needed and unlocks guest discovery immediately.
                  </span>
                </div>
              </label>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#1C1917] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useCustomTiers}
                      onChange={(e) => setUseCustomTiers(e.target.checked)}
                      className="accent-[#C25E3A]"
                    />
                    Configure Custom Room Tiers
                  </label>
                  {useCustomTiers && (
                    <button
                      type="button"
                      onClick={() =>
                        setCustomTiers((prev) => [
                          ...prev,
                          { tier_name: 'Executive', base_floor_inr: '3500', total_capacity: '5', auto_perk_text: '' },
                        ])
                      }
                      className="text-xs font-semibold text-[#C25E3A] inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Tier
                    </button>
                  )}
                </div>

                {useCustomTiers && (
                  <div className="space-y-2.5">
                    {customTiers.map((tier, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] space-y-2"
                      >
                        <div className="flex items-center gap-2">
                          <select
                            value={tier.tier_name}
                            onChange={(e) =>
                              setCustomTiers((prev) =>
                                prev.map((t, i) => (i === idx ? { ...t, tier_name: e.target.value } : t))
                              )
                            }
                            className="flex-1 bg-white border border-[#E7E0D5] rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#1C1917]"
                          >
                            <option value="Standard">Standard</option>
                            <option value="Deluxe">Deluxe</option>
                            <option value="Executive">Executive</option>
                            <option value="Suite">Suite</option>
                          </select>
                          <input
                            type="number"
                            value={tier.base_floor_inr}
                            onChange={(e) =>
                              setCustomTiers((prev) =>
                                prev.map((t, i) => (i === idx ? { ...t, base_floor_inr: e.target.value } : t))
                              )
                            }
                            placeholder="Floor ₹"
                            className="w-24 bg-white border border-[#E7E0D5] rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums"
                          />
                          <input
                            type="number"
                            value={tier.total_capacity}
                            onChange={(e) =>
                              setCustomTiers((prev) =>
                                prev.map((t, i) => (i === idx ? { ...t, total_capacity: e.target.value } : t))
                              )
                            }
                            placeholder="Rooms"
                            className="w-16 bg-white border border-[#E7E0D5] rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums"
                          />
                          {customTiers.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setCustomTiers((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="text-red-600 p-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          value={tier.auto_perk_text}
                          onChange={(e) =>
                            setCustomTiers((prev) =>
                              prev.map((t, i) => (i === idx ? { ...t, auto_perk_text: e.target.value } : t))
                            )
                          }
                          placeholder="Auto perk (e.g. Complimentary Breakfast)"
                          className="w-full bg-white border border-[#E7E0D5] rounded-lg px-2.5 py-1.5 text-xs text-[#1C1917]"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex gap-3 pt-4 border-t border-[#E7E0D5]">
                <button
                  type="button"
                  onClick={() => setSelectedPlace(null)}
                  className="flex-1 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] text-[#57534E] font-semibold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={onboarding}
                  className="flex-1 py-2.5 rounded-xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  {onboarding ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Onboarding...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      Confirm Onboard
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
