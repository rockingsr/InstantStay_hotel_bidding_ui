// HotelDetailPage.tsx — Hotel detail page with reviews and room tiers (Warm Luxury Hospitality Light Theme)
import { useState, useEffect } from 'react';
import {
  MapPin,
  Star,
  ArrowLeft,
  Bed,
  Wifi,
  Car,
  Utensils,
  Sparkles,
  ShieldCheck,
  IndianRupee,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  ThumbsUp,
  ThumbsDown,
} from 'lucide-react';
import { API_BASE, buildApiHeaders, parseApiError } from '@/config/api';
import type { RoomTier, HotelReview, HotelDetail as HotelDetailApi } from '@/types/api';

async function getHotelDetail(propertyId: string): Promise<HotelDetailApi> {
  const res = await fetch(`${API_BASE}/api/v1/hotels/${encodeURIComponent(propertyId)}`, {
    headers: buildApiHeaders(),
  });
  if (!res.ok) throw new Error(await parseApiError(res, `Failed to load hotel (${res.status})`));
  return res.json();
}

async function getReviews(
  propertyId: string,
  page = 1
): Promise<{ total: number; page: number; limit: number; reviews: HotelReview[] }> {
  const res = await fetch(
    `${API_BASE}/api/v1/hotels/${encodeURIComponent(propertyId)}/reviews?page=${page}`,
    { headers: buildApiHeaders() }
  );
  if (!res.ok) throw new Error(await parseApiError(res, `Failed to load reviews (${res.status})`));
  return res.json();
}

const AMENITY_ICONS: Record<string, typeof Sparkles> = {
  pool: Sparkles,
  parking: Car,
  wifi: Wifi,
  restaurant: Utensils,
  gym: Bed,
};

function StarRating({ rating }: { rating: number }) {
  const full = Math.max(0, Math.min(5, Math.floor(rating || 0)));
  return (
    <span className="inline-flex items-center gap-0.5">
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          className={`w-4 h-4 ${i < full ? 'text-[#B45309] fill-[#B45309]' : 'text-[#D6CEC2]'}`}
        />
      ))}
    </span>
  );
}

function PricePerNight({ paise }: { paise: number }) {
  return (
    <span className="text-[#1C1917] font-bold text-base tabular-nums">
      ₹{Math.round(paise / 100).toLocaleString('en-IN')}
      <span className="text-[11px] font-normal text-[#78716C]"> / night</span>
    </span>
  );
}

function RoomTierCard({
  tier,
  onBidRoom,
}: {
  tier: RoomTier;
  onBidRoom?: (tier: RoomTier) => void;
}) {
  const available = tier.total_capacity;
  return (
    <div className="bg-white border border-[#E7E0D5] rounded-2xl p-4 space-y-3 shadow-xs">
      <div className="flex justify-between items-start gap-2">
        <div>
          <h4 className="text-[#1C1917] font-semibold text-sm">{tier.tier_name}</h4>
          {tier.description && (
            <p className="text-[#57534E] text-xs mt-0.5 leading-relaxed">{tier.description}</p>
          )}
        </div>
        <PricePerNight paise={tier.base_floor_paise} />
      </div>
      <div className="flex justify-between items-center text-xs">
        <span className="text-[#57534E] tabular-nums">{available} rooms capacity</span>
        {tier.auto_perk_text && (
          <span className="text-[#1F6F54] font-medium">{tier.auto_perk_text}</span>
        )}
      </div>
      <button
        type="button"
        onClick={() => onBidRoom?.(tier)}
        className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold text-xs transition"
      >
        Bid on this room
      </button>
    </div>
  );
}

function ReviewCard({ review }: { review: HotelReview }) {
  const [helpful, setHelpful] = useState<'up' | 'down' | null>(null);
  return (
    <div className="border-b border-[#E7E0D5] pb-4 last:border-0">
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="text-[#1C1917] font-semibold text-sm">
          {review.guest_name || 'Verified Guest'}
        </span>
        <StarRating rating={review.rating} />
      </div>
      {review.title && <p className="text-[#1C1917] text-sm font-medium">{review.title}</p>}
      {review.body && <p className="text-[#57534E] text-sm mt-1 leading-relaxed">{review.body}</p>}
      <div className="flex items-center gap-2 mt-2 text-[11px] text-[#78716C]">
        <span>{review.created_at && new Date(review.created_at).toLocaleDateString('en-IN')}</span>
        <button
          type="button"
          onClick={() => setHelpful((h) => (h === 'up' ? null : 'up'))}
          className={`ml-2 inline-flex items-center gap-1 ${
            helpful === 'up' ? 'text-[#1F6F54] font-semibold' : 'text-[#78716C] hover:text-[#1C1917]'
          }`}
        >
          <ThumbsUp className="w-3 h-3" /> Helpful
        </button>
        <button
          type="button"
          onClick={() => setHelpful((h) => (h === 'down' ? null : 'down'))}
          className={`inline-flex items-center gap-1 ${
            helpful === 'down' ? 'text-red-600' : 'text-[#78716C] hover:text-[#1C1917]'
          }`}
        >
          <ThumbsDown className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}

interface HotelDetailPageProps {
  propertyId: string;
  onBack: () => void;
  onStartBid?: (tier?: RoomTier) => void;
}

export default function HotelDetailPage({ propertyId, onBack, onStartBid }: HotelDetailPageProps) {
  const [hotel, setHotel] = useState<HotelDetailApi | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reviews, setReviews] = useState<HotelReview[]>([]);
  const [reviewsTotal, setReviewsTotal] = useState(0);
  const [reviewPage, setReviewPage] = useState(1);
  const [images, setImages] = useState<string[]>([]);
  const [currentImage, setCurrentImage] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await getHotelDetail(propertyId);
        if (cancelled) return;
        setHotel(data);
        setImages(data.image_urls ?? []);
      } catch (e: unknown) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load hotel');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [propertyId]);

  useEffect(() => {
    (async () => {
      try {
        const data = await getReviews(propertyId, reviewPage);
        if (reviewPage === 1) setReviews(data.reviews);
        else setReviews((prev) => [...prev, ...data.reviews]);
        setReviewsTotal(data.total);
      } catch {
        /* reviews optional */
      }
    })();
  }, [propertyId, reviewPage]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-[#C25E3A] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-[#57534E] text-sm mt-3">Loading property details...</p>
        </div>
      </div>
    );
  }

  if (error || !hotel) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-4">
        <div className="bg-white border border-[#E7E0D5] rounded-2xl p-6 text-center max-w-sm w-full">
          <p className="text-red-700 text-sm font-medium">{error ?? 'Hotel not found'}</p>
          <button
            type="button"
            onClick={onBack}
            className="mt-4 px-4 py-2 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] text-[#1C1917] text-xs font-semibold"
          >
            Go back
          </button>
        </div>
      </div>
    );
  }

  const isVerified =
    hotel.onboarding_status === 'VERIFIED_PARTNER' || hotel.onboarding_status === 'KYC_VERIFIED';

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] max-w-md mx-auto">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-[#FAF7F2]/95 backdrop-blur border-b border-[#E7E0D5] flex items-center gap-3 px-4 py-3">
        <button
          type="button"
          onClick={onBack}
          className="w-10 h-10 rounded-xl bg-white border border-[#E7E0D5] flex items-center justify-center text-[#1C1917]"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <span className="text-[#1C1917] font-semibold text-sm truncate flex-1">{hotel.name}</span>
        {isVerified && (
          <span className="px-2.5 py-1 rounded-md bg-[#1F6F54]/10 border border-[#1F6F54]/20 text-[#1F6F54] text-[10px] font-semibold inline-flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" /> Verified
          </span>
        )}
      </div>

      {/* Image Gallery */}
      <div className="relative h-56 bg-[#F3EDE3]">
        {images.length > 0 ? (
          <>
            <img
              src={images[currentImage]}
              alt={hotel.name}
              className="w-full h-full object-cover"
            />
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setCurrentImage((i) => Math.max(0, i - 1))}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 border border-[#E7E0D5] flex items-center justify-center text-[#1C1917]"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentImage((i) => Math.min(images.length - 1, i + 1))}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/85 border border-[#E7E0D5] flex items-center justify-center text-[#1C1917]"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                  {images.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setCurrentImage(i)}
                      className={`w-2 h-2 rounded-full transition ${
                        i === currentImage ? 'bg-white scale-110' : 'bg-white/50'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </>
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Bed className="w-12 h-12 text-[#A8A29E]" />
          </div>
        )}
      </div>

      {/* Hotel Info */}
      <div className="p-4 space-y-5">
        <div>
          <div className="flex justify-between items-start gap-2">
            <h1 className="font-serif text-2xl font-semibold text-[#1C1917] leading-tight">
              {hotel.name}
            </h1>
            <StarRating rating={hotel.star_rating} />
          </div>
          <div className="flex items-start gap-1.5 text-[#57534E] text-sm mt-1.5">
            <MapPin className="w-4 h-4 shrink-0 text-[#C25E3A] mt-0.5" />
            <span>{hotel.address}</span>
          </div>
          {hotel.description && (
            <p className="text-[#57534E] text-sm mt-3 leading-relaxed">{hotel.description}</p>
          )}
        </div>

        {/* Amenities */}
        {hotel.amenities?.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
              Amenities
            </h3>
            <div className="flex flex-wrap gap-2">
              {hotel.amenities.map((a) => {
                const Icon = AMENITY_ICONS[a.toLowerCase()] || Sparkles;
                return (
                  <span
                    key={a}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E7E0D5] text-[#1C1917] text-xs"
                  >
                    <Icon className="w-3.5 h-3.5 text-[#C25E3A]" />
                    {a}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* Tax & Compliance */}
        <div className="bg-white border border-[#E7E0D5] rounded-2xl p-4 space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
            Tax &amp; Compliance
          </h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-[#78716C] block">GSTIN</span>
              <p className="text-[#1C1917] font-mono text-[11px] mt-0.5">
                {hotel.gstin || 'Registered'}
              </p>
            </div>
            <div>
              <span className="text-[#78716C] block">PAN</span>
              <p className="text-[#1C1917] font-mono text-[11px] mt-0.5">
                {hotel.pan || 'Verified'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 text-[11px] text-[#78716C] pt-1">
            <IndianRupee className="w-3 h-3" />
            All bids are inclusive of applicable GST (12%–18%).
          </div>
        </div>

        {/* Room Tiers */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
            Available Room Categories
          </h3>
          {hotel.room_tiers?.map((tier) => (
            <RoomTierCard key={tier.room_tier_id} tier={tier} onBidRoom={onStartBid} />
          ))}
          {(!hotel.room_tiers || hotel.room_tiers.length === 0) && (
            <p className="text-[#78716C] text-sm">Room tiers will appear once inventory syncs.</p>
          )}
        </div>

        {/* Reviews */}
        <div className="bg-white border border-[#E7E0D5] rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#C25E3A]" />
              <h3 className="text-sm font-semibold text-[#1C1917]">
                Guest Reviews
                {reviewsTotal > 0 && (
                  <span className="text-[#78716C] font-normal ml-1 tabular-nums">
                    ({reviewsTotal})
                  </span>
                )}
              </h3>
            </div>
            {reviewsTotal > 0 && <StarRating rating={hotel.star_rating} />}
          </div>

          {reviews.length > 0 ? (
            reviews.map((review) => <ReviewCard key={review.review_id} review={review} />)
          ) : (
            <p className="text-[#78716C] text-sm">No reviews yet for this property.</p>
          )}

          {reviewsTotal > reviews.length && (
            <button
              type="button"
              onClick={() => setReviewPage((p) => p + 1)}
              className="text-[#C25E3A] text-xs font-semibold underline"
            >
              Load more reviews
            </button>
          )}
        </div>

        {/* Sticky-like Bottom Action */}
        <div className="pb-6">
          <button
            type="button"
            onClick={() => onStartBid?.()}
            className="w-full min-h-[48px] py-3.5 rounded-2xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold text-sm shadow-sm transition"
          >
            Start Live Bid for This Hotel
          </button>
        </div>
      </div>
    </div>
  );
}
