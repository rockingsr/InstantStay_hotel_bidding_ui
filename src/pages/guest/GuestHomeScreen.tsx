// GuestHomeScreen.tsx — Guest Home & Search screen
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Search, MapPin, Star, Filter, X, ChevronDown, ChevronUp,
  Bed, Utensils, Wifi, Car, Sparkles,
} from 'lucide-react';
import { API_BASE } from '@/config/api';
import type { Property, HotelSearchParams, HotelSearchResult } from '@/types/api';

const API_KEY = import.meta.env.VITE_API_KEY || '';

const AMENITY_ICONS: Record<string, typeof Sparkles> = {
  pool: Sparkles,
  parking: Car,
  wifi: Wifi,
  restaurant: Utensils,
  gym: Bed,
};

/* ── API helpers ─────────────────────────────────────────────────────────── */

async function searchHotels(params: HotelSearchParams): Promise<HotelSearchResult> {
  const qs = new URLSearchParams();
  if (params.query) qs.set('query', params.query);
  if (params.area) qs.set('area', params.area);
  if (params.min_price) qs.set('min_price', String(params.min_price));
  if (params.max_price) qs.set('max_price', String(params.max_price));
  if (params.amenities) qs.set('amenities', params.amenities);
  if (params.star_rating_min) qs.set('star_rating_min', String(params.star_rating_min));
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));

  const res = await fetch(`${API_BASE}/api/v1/hotels?${qs}`, {
    headers: { 'X-API-Key': API_KEY },
  });
  if (!res.ok) throw new Error(`Search failed: ${res.status}`);
  return res.json();
}

/* ── Sub-components ──────────────────────────────────────────────────────── */

function StarRating({ rating, count }: { rating: number; count?: number }) {
  const full = Math.floor(rating);
  return (
    <span className="inline-flex items-center gap-1">
      <span className="text-amber-400 text-sm font-bold">{rating.toFixed(1)}</span>
      <span className="text-amber-400">
        {'★'.repeat(full)}{'☆'.repeat(5 - full)}
      </span>
      {count !== undefined && <span className="text-zinc-500 text-xs">({count})</span>}
    </span>
  );
}

function PriceTag({ pricePaise }: { pricePaise: number }) {
  const perNight = pricePaise / 100;
  return (
    <span className="text-white font-bold">
      ₹{perNight.toLocaleString('en-IN')}
      <span className="text-zinc-500 text-xs font-normal"> / night</span>
    </span>
  );
}

function AmenityPills({ amenities }: { amenities: string[] }) {
  if (!amenities?.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {amenities.slice(0, 5).map((a) => {
        const Icon = AMENITY_ICONS[a.toLowerCase()] || Sparkles;
        return (
          <span key={a} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 text-[10px]">
            <Icon className="w-3 h-3 text-zinc-500" />
            {a}
          </span>
        );
      })}
    </div>
  );
}

function FilterPanel({
  isOpen,
  onApply,
  onClose,
  defaultParams,
}: {
  isOpen: boolean;
  onApply: (params: HotelSearchParams) => void;
  onClose: () => void;
  defaultParams: HotelSearchParams;
}) {
  const [minPrice, setMinPrice] = useState(String(defaultParams.min_price || ''));
  const [maxPrice, setMaxPrice] = useState(String(defaultParams.max_price || ''));
  const [starRatingMin, setStarRatingMin] = useState(String(defaultParams.star_rating_min || '1'));
  const [amenities, setAmenities] = useState<string[]>([]);

  const allAmenities = ['pool', 'parking', 'wifi', 'restaurant', 'gym', 'ac', 'tv', 'garden'];

  const toggleAmenity = (a: string) => {
    setAmenities((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-end" onClick={onClose}>
      <div
        className="w-full bg-zinc-900 rounded-t-3xl p-6 space-y-5 animate-in slide-in-from-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-bold text-white">Filter Hotels</h3>

        {/* Price range */}
        <div className="space-y-2">
          <label className="text-sm text-zinc-400">Price Range (per night)</label>
          <div className="flex gap-3">
            <input
              type="number"
              placeholder="Min"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              className="flex-1 bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white text-sm"
            />
            <input
              type="number"
              placeholder="Max"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="flex-1 bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2 text-white text-sm"
            />
          </div>
        </div>

        {/* Star rating */}
        <div className="space-y-2">
          <label className="text-sm text-zinc-400">Minimum Star Rating</label>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStarRatingMin(String(s))}
                className={`px-3 py-1.5 rounded-lg text-sm font-bold transition ${
                  starRatingMin === String(s)
                    ? 'bg-emerald-500 text-black'
                    : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {s}★
              </button>
            ))}
          </div>
        </div>

        {/* Amenities */}
        <div className="space-y-2">
          <label className="text-sm text-zinc-400">Amenities</label>
          <div className="flex flex-wrap gap-2">
            {allAmenities.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => toggleAmenity(a)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition capitalize ${
                  amenities.includes(a)
                    ? 'bg-emerald-500 text-black'
                    : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {a}
              </button>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              setMinPrice('');
              setMaxPrice('');
              setStarRatingMin('1');
              setAmenities([]);
            }}
            className="flex-1 py-3 rounded-xl bg-zinc-800 text-zinc-300 font-bold text-sm"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => {
              onApply({
                min_price: minPrice ? Number(minPrice) : undefined,
                max_price: maxPrice ? Number(maxPrice) : undefined,
                star_rating_min: starRatingMin ? Number(starRatingMin) : undefined,
                amenities: amenities.join(','),
              });
              onClose();
            }}
            className="flex-1 py-3 rounded-xl bg-emerald-500 text-black font-black text-sm"
          >
            Apply Filters
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Main component ──────────────────────────────────────────────────────── */

interface GuestHomeScreenProps {
  onSelectHotel?: (propertyId: string) => void;
  onBack?: () => void;
}

export default function GuestHomeScreen({ onSelectHotel, onBack }: GuestHomeScreenProps) {
  const [query, setQuery] = useState('');
  const [searchParams, setSearchParams] = useState<HotelSearchParams>({});
  const [results, setResults] = useState<Property[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const performSearch = useCallback(
    async (params: HotelSearchParams) => {
      setLoading(true);
      setError(null);
      try {
        const data = await searchHotels(params);
        setResults(data.results ?? []);
        setHasSearched(true);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Search failed');
        setResults([]);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  /* Debounced search on query change */
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!query.trim()) {
      setHasSearched(false);
      setResults([]);
      return;
    }
    debounceRef.current = setTimeout(() => {
      performSearch({ ...searchParams, query: query.trim() });
    }, 400);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, searchParams, performSearch]);

  const handleFilterApply = (params: HotelSearchParams) => {
    setSearchParams((prev) => ({ ...prev, ...params }));
  };

  return (
    <div className="min-h-screen bg-[#07090e] text-zinc-100 flex flex-col max-w-md mx-auto">
      {/* Search Header */}
      <div className="sticky top-0 z-40 bg-zinc-950/90 backdrop-blur border-b border-zinc-800 p-4 space-y-3">
        {onBack && (
          <button onClick={onBack} className="text-zinc-400 hover:text-white text-xs flex items-center gap-1">
            <X className="w-4 h-4" /> Back
          </button>
        )}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
          <input
            ref={searchRef}
            type="text"
            placeholder="Search hotels, areas, landmarks..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-zinc-800 border border-zinc-700 rounded-2xl pl-10 pr-4 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowFilters(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-medium hover:bg-zinc-700"
          >
            <Filter className="w-3.5 h-3.5" />
            Filters
          </button>
        </div>
      </div>

      {/* Results */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {loading && (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
            <span className="ml-3 text-zinc-400 text-sm">Searching hotels...</span>
          </div>
        )}

        {error && (
          <div className="bg-red-950/50 border border-red-800 rounded-2xl p-4 text-center">
            <p className="text-red-300 text-sm">{error}</p>
            <button
              type="button"
              onClick={() => performSearch(searchParams)}
              className="mt-2 text-red-300 underline text-xs"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && hasSearched && results.length === 0 && (
          <div className="text-center py-20">
            <Search className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-400 text-sm">No hotels found. Try a different search.</p>
          </div>
        )}

        {!loading && !error && !hasSearched && (
          <div className="text-center py-20">
            <MapPin className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
            <p className="text-zinc-500 text-sm">Search for hotels in Bareilly, Lucknow, or any destination</p>
          </div>
        )}

        {!loading && !error && results.map((hotel) => (
          <button
            key={hotel.property_id}
            type="button"
            onClick={() => onSelectHotel?.(hotel.property_id)}
            className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden text-left hover:border-zinc-700 transition"
          >
            {/* Image */}
            <div className="h-36 bg-zinc-800 relative">
              {hotel.image_urls?.length ? (
                <img
                  src={hotel.image_urls[0]}
                  alt={hotel.name}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Bed className="w-8 h-8 text-zinc-600" />
                </div>
              )}
              <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/60 text-[10px] font-bold text-white">
                {hotel.onboarding_status === 'VERIFIED_PARTNER' || hotel.onboarding_status === 'KYC_VERIFIED'
                  ? '✓ Verified'
                  : 'Pending'}
              </div>
            </div>

            {/* Info */}
            <div className="p-4 space-y-2">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-white font-bold text-sm">{hotel.name}</h3>
                  <div className="flex items-center gap-1 text-zinc-400 text-xs mt-0.5">
                    <MapPin className="w-3 h-3" />
                    <span className="truncate max-w-[200px]">{hotel.address}</span>
                  </div>
                </div>
                <StarRating rating={hotel.star_rating} count={hotel.review_count} />
              </div>

              <AmenityPills amenities={hotel.amenities ?? []} />

              {/* Price placeholder — actual price comes from daily_inventory */}
              <div className="flex items-center justify-between pt-1">
                <PriceTag pricePaise={Math.floor(Math.random() * 200000) + 120000} />
                <span className="text-[10px] text-zinc-500 font-mono">Tap for details</span>
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Filter Panel */}
      <FilterPanel
        isOpen={showFilters}
        onApply={handleFilterApply}
        onClose={() => setShowFilters(false)}
        defaultParams={searchParams}
      />
    </div>
  );
}
