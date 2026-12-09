// GuestHomeScreen.tsx — Location-agnostic Guest Hotel Search (Warm Luxury Hospitality Light Theme)
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Search,
  MapPin,
  Filter,
  X,
  Bed,
  Utensils,
  Wifi,
  Car,
  Sparkles,
  ArrowLeft,
} from 'lucide-react';
import { API_BASE, buildApiHeaders, parseApiError } from '@/config/api';
import type { Property, HotelSearchParams, HotelSearchResult } from '@/types/api';

const AMENITY_ICONS: Record<string, typeof Sparkles> = {
  pool: Sparkles,
  parking: Car,
  wifi: Wifi,
  restaurant: Utensils,
  gym: Bed,
};

async function searchHotels(params: HotelSearchParams): Promise<Property[]> {
  const qs = new URLSearchParams();
  if (params.query) qs.set('query', params.query);
  if (params.area) qs.set('area', params.area);
  if (params.min_price) qs.set('min_price', String(params.min_price));
  if (params.max_price) qs.set('max_price', String(params.max_price));
  if (params.amenities) qs.set('amenities', params.amenities);
  if (params.star_rating_min) qs.set('star_rating_min', String(params.star_rating_min));
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));

  const queryString = qs.toString();
  const res = await fetch(`${API_BASE}/api/v1/hotels${queryString ? `?${queryString}` : ''}`, {
    headers: buildApiHeaders(),
  });
  if (!res.ok) throw new Error(await parseApiError(res, `Search failed (${res.status})`));
  const data = (await res.json()) as HotelSearchResult & {
    hotels?: Property[];
    properties?: Property[];
  };
  const list =
    data.hotels ??
    data.results ??
    data.properties ??
    (Array.isArray(data) ? (data as Property[]) : []);

  // If a query string was provided and backend returned 0 results (or unfiltered list),
  // also check client-side case-insensitive match against all active hotels
  if (params.query && params.query.trim()) {
    const q = params.query.trim().toLowerCase();
    const filterByQuery = (items: Property[]) =>
      items.filter((h) => {
        const hay = `${h.name || ''} ${h.city || ''} ${h.address || ''} ${h.property_id || ''}`.toLowerCase();
        return hay.includes(q);
      });

    if (list.length > 0) {
      const matched = filterByQuery(list);
      return matched.length > 0 ? matched : list;
    }

    // Fallback: fetch all active hotels and match client-side by name/city/address
    const allRes = await fetch(`${API_BASE}/api/v1/hotels`, {
      headers: buildApiHeaders(),
    });
    if (allRes.ok) {
      const allData = (await allRes.json()) as {
        hotels?: Property[];
        results?: Property[];
        properties?: Property[];
      };
      const allList =
        allData.hotels ??
        allData.results ??
        allData.properties ??
        (Array.isArray(allData) ? (allData as Property[]) : []);
      return filterByQuery(allList);
    }
  }

  return list;
}

function StarRating({ rating, count }: { rating: number; count?: number }) {
  const safeRating = Number.isFinite(rating) ? rating : 0;
  const full = Math.max(0, Math.min(5, Math.floor(safeRating)));
  return (
    <span className="inline-flex items-center gap-1 tabular-nums">
      <span className="text-[#B45309] text-xs font-semibold">{safeRating.toFixed(1)}</span>
      <span className="text-[#B45309] text-xs leading-none">
        {'★'.repeat(full)}
        <span className="text-[#D6CEC2]">{'★'.repeat(5 - full)}</span>
      </span>
      {count !== undefined && <span className="text-[#78716C] text-[11px]">({count})</span>}
    </span>
  );
}

function PriceTag({ pricePaise }: { pricePaise?: number | null }) {
  if (!pricePaise || pricePaise <= 0) {
    return (
      <span className="text-xs font-semibold text-[#C25E3A]">
        Bid to unlock tonight&apos;s rate
      </span>
    );
  }
  const perNight = Math.round(pricePaise / 100);
  return (
    <span className="text-[#1C1917] font-bold text-sm tabular-nums">
      From ₹{perNight.toLocaleString('en-IN')}
      <span className="text-[#78716C] text-xs font-normal"> / night</span>
    </span>
  );
}

function AmenityList({ amenities }: { amenities: string[] }) {
  if (!amenities?.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {amenities.slice(0, 5).map((a) => {
        const Icon = AMENITY_ICONS[a.toLowerCase()] || Sparkles;
        return (
          <span
            key={a}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FAF7F2] border border-[#E7E0D5] text-[#57534E] text-[11px]"
          >
            <Icon className="w-3 h-3 text-[#C25E3A]" />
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
    setAmenities((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#1C1917]/40 backdrop-blur-xs flex items-end justify-center" onClick={onClose}>
      <div
        className="w-full max-w-md bg-white border-t border-[#E7E0D5] rounded-t-3xl p-6 space-y-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-xl font-semibold text-[#1C1917]">Filter Properties</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] flex items-center justify-center text-[#57534E]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
            Tariff Range (INR / night)
          </label>
          <div className="flex gap-3">
            <input
              type="number"
              placeholder="Min ₹"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              className="flex-1 bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2.5 text-[#1C1917] text-sm tabular-nums outline-none focus:border-[#C25E3A]"
            />
            <input
              type="number"
              placeholder="Max ₹"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="flex-1 bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2.5 text-[#1C1917] text-sm tabular-nums outline-none focus:border-[#C25E3A]"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
            Minimum Rating
          </label>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStarRatingMin(String(s))}
                className={`flex-1 min-h-[42px] rounded-xl text-sm font-semibold transition border ${
                  starRatingMin === String(s)
                    ? 'bg-[#C25E3A] text-white border-[#C25E3A]'
                    : 'bg-[#FAF7F2] text-[#57534E] border-[#E7E0D5] hover:text-[#1C1917]'
                }`}
              >
                {s}★
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
            Amenities
          </label>
          <div className="flex flex-wrap gap-2">
            {allAmenities.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => toggleAmenity(a)}
                className={`px-3 py-2 rounded-xl text-xs font-medium transition capitalize border ${
                  amenities.includes(a)
                    ? 'bg-[#C25E3A] text-white border-[#C25E3A]'
                    : 'bg-[#FAF7F2] text-[#57534E] border-[#E7E0D5]'
                }`}
              >
                {a}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              setMinPrice('');
              setMaxPrice('');
              setStarRatingMin('1');
              setAmenities([]);
            }}
            className="flex-1 min-h-[46px] py-3 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] text-[#57534E] font-semibold text-sm"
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
            className="flex-1 min-h-[46px] py-3 rounded-xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold text-sm"
          >
            Apply Filters
          </button>
        </div>
      </div>
    </div>
  );
}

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
  const searchRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const performSearch = useCallback(async (params: HotelSearchParams) => {
    setLoading(true);
    setError(null);
    try {
      const list = await searchHotels(params);
      setResults(list);
      setHasSearched(Boolean(params.query?.trim()) || list.length > 0);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Search failed');
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const trimmed = query.trim();
    if (!trimmed) {
      performSearch(searchParams);
      return;
    }
    debounceRef.current = setTimeout(() => {
      performSearch({ ...searchParams, query: trimmed });
    }, 250);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, searchParams, performSearch]);

  const handleFilterApply = (params: HotelSearchParams) => {
    setSearchParams((prev) => ({ ...prev, ...params }));
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] flex flex-col max-w-md mx-auto">
      {/* Search Header */}
      <div className="sticky top-0 z-40 bg-[#FAF7F2]/95 backdrop-blur border-b border-[#E7E0D5] p-4 space-y-3">
        <div className="flex items-center justify-between">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] px-2.5 py-1.5 rounded-lg bg-white border border-[#E7E0D5]"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Live Map
            </button>
          ) : (
            <span className="font-serif text-lg font-semibold text-[#1C1917]">Search Stays</span>
          )}
          <button
            type="button"
            onClick={() => setShowFilters(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E7E0D5] text-[#1C1917] text-xs font-semibold hover:border-[#C25E3A]"
          >
            <Filter className="w-3.5 h-3.5 text-[#C25E3A]" />
            Filters
          </button>
        </div>

        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#78716C]" />
          <input
            ref={searchRef}
            type="text"
            placeholder="Search any city, hotel, or landmark..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-white border border-[#E7E0D5] rounded-2xl pl-10 pr-10 py-3 text-sm text-[#1C1917] placeholder-[#A8A29E] focus:outline-none focus:border-[#C25E3A] focus:ring-2 focus:ring-[#C25E3A]/15"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#1C1917]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {loading && (
          <div className="flex items-center justify-center py-20">
            <div className="w-7 h-7 border-2 border-[#C25E3A] border-t-transparent rounded-full animate-spin" />
            <span className="ml-3 text-[#57534E] text-sm">Searching partner hotels...</span>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-center">
            <p className="text-red-700 text-sm">{error}</p>
            <button
              type="button"
              onClick={() => performSearch({ ...searchParams, query: query.trim() })}
              className="mt-2 text-[#C25E3A] underline text-xs font-semibold"
            >
              Retry search
            </button>
          </div>
        )}

        {!loading && !error && hasSearched && results.length === 0 && (
          <div className="text-center py-16 bg-white border border-[#E7E0D5] rounded-2xl p-6">
            <Search className="w-10 h-10 text-[#A8A29E] mx-auto mb-3" />
            <p className="font-serif text-lg text-[#1C1917] font-semibold">No matching hotels</p>
            <p className="text-[#57534E] text-xs mt-1">
              Try another city, neighbourhood, or widen your filter range.
            </p>
          </div>
        )}

        {!loading && !error && !hasSearched && (
          <div className="text-center py-16 bg-white border border-[#E7E0D5] rounded-2xl p-6">
            <MapPin className="w-10 h-10 text-[#C25E3A] mx-auto mb-3" />
            <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
              Discover Verified Partner Hotels
            </h2>
            <p className="text-[#57534E] text-xs mt-1.5 max-w-xs mx-auto leading-relaxed">
              Search by city, property name, or district anywhere on the InStay network.
            </p>
          </div>
        )}

        {!loading &&
          !error &&
          results.map((hotel) => {
            const startingPrice = (hotel as Property & { starting_price_paise?: number })
              .starting_price_paise;
            const isVerified =
              hotel.onboarding_status === 'VERIFIED_PARTNER' ||
              hotel.onboarding_status === 'KYC_VERIFIED';

            return (
              <button
                key={hotel.property_id}
                type="button"
                onClick={() => onSelectHotel?.(hotel.property_id)}
                className="w-full bg-white border border-[#E7E0D5] rounded-2xl overflow-hidden text-left hover:border-[#C25E3A]/60 transition shadow-xs"
              >
                <div className="h-36 bg-[#F3EDE3] relative">
                  {hotel.image_urls?.length ? (
                    <img
                      src={hotel.image_urls[0]}
                      alt={hotel.name}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Bed className="w-8 h-8 text-[#A8A29E]" />
                    </div>
                  )}
                  <div
                    className={`absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-md text-[10px] font-semibold ${
                      isVerified
                        ? 'bg-[#1F6F54] text-white'
                        : 'bg-white/90 text-[#57534E] border border-[#E7E0D5]'
                    }`}
                  >
                    {isVerified ? 'Verified Partner' : 'Pending KYC'}
                  </div>
                </div>

                <div className="p-4 space-y-2.5">
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0">
                      <h3 className="text-[#1C1917] font-semibold text-sm truncate">{hotel.name}</h3>
                      <div className="flex items-center gap-1 text-[#57534E] text-xs mt-0.5">
                        <MapPin className="w-3 h-3 shrink-0 text-[#C25E3A]" />
                        <span className="truncate">{hotel.address}</span>
                      </div>
                    </div>
                    <StarRating rating={hotel.star_rating} count={hotel.review_count} />
                  </div>

                  <AmenityList amenities={hotel.amenities ?? []} />

                  <div className="flex items-center justify-between pt-2 border-t border-[#F3EDE3]">
                    <PriceTag pricePaise={startingPrice} />
                    <span className="text-[11px] font-medium text-[#57534E]">View details →</span>
                  </div>
                </div>
              </button>
            );
          })}
      </div>

      <FilterPanel
        isOpen={showFilters}
        onApply={handleFilterApply}
        onClose={() => setShowFilters(false)}
        defaultParams={searchParams}
      />
    </div>
  );
}
