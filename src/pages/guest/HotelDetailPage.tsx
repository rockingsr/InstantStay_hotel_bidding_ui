// HotelDetailPage.tsx — Hotel detail page with reviews and room tiers
import { useState, useEffect } from 'react';
import {
  MapPin, Star, ArrowLeft, Bed, Wifi, Car, Utensils,
  Sparkles, ShieldCheck, IndianRupee, MessageSquare,
  ChevronLeft, ChevronRight, ThumbsUp, ThumbsDown,
} from 'lucide-react';
import { API_BASE } from '@/config/api';
import type {
  RoomTier, HotelReview,
  HotelDetail as HotelDetailApi,
} from '@/types/api';

const API_KEY = import.meta.env.VITE_API_KEY || '';

/* ── API helpers ─────────────────────────────────────────────────────────── */

async function getHotelDetail(propertyId: string): Promise<HotelDetailApi> {
  const res = await fetch(
    `${API_BASE}/api/v1/hotels/${encodeURIComponent(propertyId)}`,
    { headers: { 'X-API-Key': API_KEY } }
  );
  if (!res.ok) throw new Error(`Failed to load hotel: ${res.status}`);
  return res.json();
}

async function getReviews(
  propertyId: string,
  page = 1
): Promise<{ total: number; page: number; limit: number; reviews: HotelReview[] }> {
  const res = await fetch(
    `${API_BASE}/api/v1/hotels/${encodeURIComponent(propertyId)}/reviews?page=${page}`,
    { headers: { 'X-API-Key': API_KEY } }
  );
  if (!res.ok) throw new Error(`Failed to load reviews: ${res.status}`);
  return res.json();
}

/* ── Sub-components ──────────────────────────────────────────────────────── */

const AMENITY_ICONS: Record<string, typeof Sparkles> = {
  pool: Sparkles,
  parking: Car,
  wifi: Wifi,
  restaurant: Utensils,
  gym: Bed,
};

function StarRating({ rating }: { rating: number }) {
  const full = Math.floor(rating);
  return (
    <span className="inline-flex items-center gap-0.5">
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          className={`w-4 h-4 ${
            i < full ? 'text-amber-400 fill-amber-400' : 'text-zinc-600'
          }`}
        />
      ))}
    </span>
  );
}

function PricePerNight({ paise }: { paise: number }) {
  return (
    <span className="text-white font-bold">
      ₹{(paise / 100).toLocaleString('en-IN')}
    </span>
  );
}

function RoomTierCard({ tier, onBidRoom }: { tier: RoomTier; onBidRoom?: (tier: RoomTier) => void }) {
  const available = tier.total_capacity; // simplified; real impl queries daily_inventory
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-3">
      <div className="flex justify-between items-start">
        <div>
          <h4 className="text-white font-bold">{tier.tier_name}</h4>
          <p className="text-zinc-500 text-xs mt-0.5">{tier.description}</p>
        </div>
        <PricePerNight paise={tier.base_floor_paise} />
      </div>
      <div className="flex justify-between items-center text-xs">
        <span className="text-zinc-400">{available} rooms available</span>
        {tier.auto_perk_text && (
          <span className="text-emerald-400">{tier.auto_perk_text}</span>
        )}
      </div>
      <button
        type="button"
        onClick={() => onBidRoom?.(tier)}
        className="w-full py-2.5 rounded-xl bg-emerald-500 text-black font-black text-xs"
      >
        Bid on this room
      </button>
    </div>
  );
}

function ReviewCard({ review }: { review: HotelReview }) {
  const [helpful, setHelpful] = useState<'up' | 'down' | null>(null);
  return (
    <div className="border-b border-zinc-800 pb-4 last:border-0">
      <div className="flex items-center gap-2 mb-1">
        <span className="text-zinc-300 font-medium text-sm">
          {review.guest_name || 'Anonymous Guest'}
        </span>
        <StarRating rating={review.rating} />
      </div>
      {review.title && (
        <p className="text-white text-sm font-medium">{review.title}</p>
      )}
      {review.body && (
        <p className="text-zinc-400 text-sm mt-1">{review.body}</p>
      )}
      <div className="flex items-center gap-1 mt-2 text-[10px] text-zinc-500">
        {review.created_at && new Date(review.created_at).toLocaleDateString()}
        <button
          type="button"
          onClick={() => setHelpful((h) => (h === 'up' ? null : 'up'))}
          className={`ml-2 flex items-center gap-0.5 ${
            helpful === 'up' ? 'text-emerald-400' : 'text-zinc-500 hover:text-white'
          }`}
        >
          <ThumbsUp className="w-3 h-3" /> Helpful
        </button>
        <button
          type="button"
          onClick={() => setHelpful((h) => (h === 'down' ? null : 'down'))}
          className={`flex items-center gap-0.5 ${
            helpful === 'down' ? 'text-red-400' : 'text-zinc-500 hover:text-white'
          }`}
        >
          <ThumbsDown className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}

/* ── Main component ──────────────────────────────────────────────────────── */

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
      try {
        const data = await getHotelDetail(propertyId);
        if (cancelled) return;
        setHotel(data);
        setImages(data.image_urls ?? []);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : 'Failed to load hotel');
      } finally {
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [propertyId]);

  useEffect(() => {
    (async () => {
      try {
        const data = await getReviews(propertyId, reviewPage);
        if (reviewPage === 1) setReviews(data.reviews);
        else setReviews((prev) => [...prev, ...data.reviews]);
        setReviewsTotal(data.total);
      } catch { /* silently skip review fetch */ }
    })();
  }, [propertyId, reviewPage]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#07090e] flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-zinc-400 text-sm mt-3">Loading hotel details...</p>
        </div>
      </div>
    );
  }

  if (error || !hotel) {
    return (
      <div className="min-h-screen bg-[#07090e] flex items-center justify-center p-4">
        <div className="text-center">
          <p className="text-red-400 text-sm">{error ?? 'Hotel not found'}</p>
          <button onClick={onBack} className="mt-3 text-zinc-400 text-sm underline">
            Go back
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#07090e] text-zinc-100 max-w-md mx-auto">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-zinc-950/90 backdrop-blur border-b border-zinc-800 flex items-center gap-3 px-4 py-3">
        <button
          type="button"
          onClick={onBack}
          className="w-9 h-9 rounded-xl bg-zinc-800 flex items-center justify-center text-zinc-300"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <span className="text-white font-bold text-sm truncate flex-1">{hotel.name}</span>
        {hotel.onboarding_status === 'VERIFIED_PARTNER' || hotel.onboarding_status === 'KYC_VERIFIED' ? (
          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" /> Verified
          </span>
        ) : null}
      </div>

      {/* Image Gallery */}
      <div className="relative h-56">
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
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 flex items-center justify-center text-white"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentImage((i) => Math.min(images.length - 1, i + 1))}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 flex items-center justify-center text-white"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1">
                  {images.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setCurrentImage(i)}
                      className={`w-1.5 h-1.5 rounded-full ${
                        i === currentImage ? 'bg-white' : 'bg-white/40'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </>
        ) : (
          <div className="w-full h-full bg-zinc-800 flex items-center justify-center">
            <Bed className="w-12 h-12 text-zinc-600" />
          </div>
        )}
      </div>

      {/* Hotel Info */}
      <div className="p-4 space-y-4">
        <div>
          <div className="flex justify-between items-start">
            <h1 className="text-xl font-black text-white">{hotel.name}</h1>
            <StarRating rating={hotel.star_rating} />
          </div>
          <div className="flex items-center gap-1 text-zinc-400 text-sm mt-1">
            <MapPin className="w-4 h-4" />
            <span>{hotel.address}</span>
          </div>
          {hotel.description && (
            <p className="text-zinc-400 text-sm mt-3 leading-relaxed">{hotel.description}</p>
          )}
        </div>

        {/* Amenities */}
        {hotel.amenities?.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-white">Amenities</h3>
            <div className="flex flex-wrap gap-2">
              {hotel.amenities.map((a) => {
                const Icon = AMENITY_ICONS[a.toLowerCase()] || Sparkles;
                return (
                  <span
                    key={a}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-800 text-zinc-300 text-xs"
                  >
                    <Icon className="w-3.5 h-3.5 text-zinc-500" />
                    {a}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* Tax info */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-2">
          <h3 className="text-sm font-bold text-white">Tax & Compliance</h3>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-zinc-500">GSTIN</span>
              <p className="text-zinc-300 font-mono text-[10px]">{hotel.gstin}</p>
            </div>
            <div>
              <span className="text-zinc-500">PAN</span>
              <p className="text-zinc-300 font-mono text-[10px]">{hotel.pan}</p>
            </div>
          </div>
          <div className="flex items-center gap-1 text-[10px] text-zinc-500">
            <IndianRupee className="w-3 h-3" />
            Prices may include applicable GST (12-18%)
          </div>
        </div>

        {/* Room Tiers */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-white">Available Room Types</h3>
          {hotel.room_tiers?.map((tier) => (
            <RoomTierCard key={tier.room_tier_id} tier={tier} onBidRoom={onStartBid} />
          ))}
          {(!hotel.room_tiers || hotel.room_tiers.length === 0) && (
            <p className="text-zinc-500 text-sm">Room information loading...</p>
          )}
        </div>

        {/* Reviews */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-zinc-500" />
              <h3 className="text-sm font-bold text-white">
                Reviews
                {reviewsTotal > 0 && (
                  <span className="text-zinc-500 font-normal ml-1">({reviewsTotal})</span>
                )}
              </h3>
            </div>
            {reviewsTotal > 0 && (
              <StarRating rating={hotel.star_rating} />
            )}
          </div>

          {reviews.length > 0 ? (
            reviews.map((review) => (
              <ReviewCard key={review.review_id} review={review} />
            ))
          ) : (
            <p className="text-zinc-500 text-sm">No reviews yet for this property.</p>
          )}

          {reviewsTotal > reviews.length && (
            <button
              type="button"
              onClick={() => setReviewPage((p) => p + 1)}
              className="text-emerald-400 text-xs underline"
            >
              Load more reviews
            </button>
          )}
        </div>

        {/* Action */}
        <div className="space-y-2 pb-4">
          <button
            type="button"
            onClick={() => onStartBid?.()}
            className="w-full py-3.5 rounded-2xl bg-emerald-500 text-black font-black text-sm"
          >
            Bid on this hotel
          </button>
        </div>
      </div>
    </div>
  );
}
