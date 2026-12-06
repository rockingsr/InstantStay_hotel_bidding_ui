// Guest portal shared types — used across hook + screens to avoid LiveOffer mismatches

export interface HotelItem {
  id: string;
  name: string;
  stars: number;
  rating: number;
  reviews: number;
  latitude: number;
  longitude: number;
  address: string;
  contact_phone: string;
  distance: string;
  eta: string;
  roomType: string;
  h3Index: string;
  vacantRooms: number;
  basePrice: number;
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
  is_complimentary_upgrade?: boolean;
  allocated_room_type?: string;
  requested_room_type?: string;
  pricing_metadata?: unknown;
}

export interface HexZone {
  id: string;
  name: string;
  lat: number;
  lng: number;
  recBid: number;
  hotelsCount: number;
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
export type OtpStepType = 'enter' | 'verify';
export type WsStatusType = 'connecting' | 'connected' | 'disconnected' | 'offline';
export type KyxStatusType = 'pending' | 'scanning' | 'verified';

export interface ConfirmedBooking {
  property_name?: string;
  agreed_price?: number;
  assigned_room?: string | number;
  booking_id?: string;
  room_access_key?: string;
  [key: string]: unknown;
}
