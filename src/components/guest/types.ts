// Guest portal shared types — location-agnostic discovery + reverse auction v7.1

export type CanonicalRoomTier = 'Standard' | 'Deluxe' | 'Executive' | 'Suite';

export const CANONICAL_ROOM_TIERS: CanonicalRoomTier[] = [
  'Standard',
  'Deluxe',
  'Executive',
  'Suite',
];

export interface DiscoveryZone {
  zone_id: string;
  city_name: string;
  state_code?: string;
  center_lat: number;
  center_lng: number;
  radius_km?: number;
  is_active: boolean;
  circuit_breaker_halted?: boolean;
  active_hotels_count?: number;
}

export interface DiscoveryLocation {
  id: string;
  name: string;
  lat: number;
  lng: number;
  radiusKm: number;
  hotelsCount: number;
  recBid: number;
  isRealGps?: boolean;
}

export type HexZone = DiscoveryLocation;

export interface HotelItem {
  id: string;
  name: string;
  stars: number;
  rating: number;
  reviews: number;
  latitude: number;
  longitude: number;
  address: string;
  city?: string;
  state?: string;
  contact_phone: string;
  distance: string;
  distance_km?: number;
  eta: string;
  roomType: string;
  availableTiers?: string[];
  h3Index?: string;
  vacantRooms: number;
  basePrice: number;
  startingPricePaise?: number;
  storyTitle?: string;
  storyVideoDesc?: string;
  base_floor_prices?: Record<string, number>;
}

export interface LiveOffer {
  id: string;
  hotel: HotelItem;
  type: 'instant' | 'counter';
  price: number;
  perk: string | null;
  perks: string[];
  ttl: number;
  maxTtl: number;
  holdId?: string;
  room_tier_id?: string;
  auto_upgraded?: boolean;
  is_complimentary_upgrade?: boolean;
  allocated_room_type?: string;
  requested_room_type?: string;
  distance_km?: number;
  pricing_metadata?: unknown;
}

export interface BidConfidence {
  label: string;
  color: string;
  bg: string;
  border: string;
  badgeBg: string;
  percent: number;
}

export type GuestScreenType = 'home' | 'map' | 'auction' | 'enroute' | 'bookings' | 'hotel_detail';
export type OtpStepType = 'phone' | 'otp';
export type WsStatusType = 'connecting' | 'connected' | 'disconnected' | 'offline';
export type KyxStatusType = 'pending' | 'scanning' | 'verified';

export interface ConfirmedBooking {
  property_name?: string;
  agreed_price?: number;
  assigned_room?: string | number;
  booking_id?: string;
  room_access_key?: string;
  relocated_from?: string;
  [key: string]: unknown;
}
