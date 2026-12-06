export type CanonicalRoomTier = 'STANDARD' | 'DELUXE' | 'EXECUTIVE' | 'SUITE';

export const CANONICAL_ROOM_TIERS: readonly CanonicalRoomTier[] = [
  'STANDARD',
  'DELUXE',
  'EXECUTIVE',
  'SUITE',
] as const;

export const ROOM_TIER_LABELS: Record<CanonicalRoomTier, string> = {
  STANDARD: 'Standard',
  DELUXE: 'Deluxe',
  EXECUTIVE: 'Executive',
  SUITE: 'Suite',
};

export interface DiscoveryRoomTierSummary {
  room_tier_id?: string;
  room_tier: CanonicalRoomTier | string;
  available_rooms?: number;
  starting_floor_paise?: number;
  floor_price_paise?: number;
}

export interface DiscoveryHotelItem {
  property_id: string;
  name: string;
  city?: string;
  address?: string;
  star_rating?: number;
  google_rating?: number;
  distance_km: number;
  starting_floor_paise?: number;
  available_tiers?: Array<DiscoveryRoomTierSummary | string>;
  room_tiers?: DiscoveryRoomTierSummary[];
}

export interface NearbyDiscoveryResponse {
  market_active: boolean;
  active_hotels_count: number;
  radius_km: number;
  zone_id?: string;
  city?: string;
  available_room_tiers?: string[];
  starting_floor_paise?: number;
  hotels?: DiscoveryHotelItem[];
  properties?: DiscoveryHotelItem[];
  message?: string;
}

export interface GuestSendOtpResponse {
  sent?: boolean;
  request_id?: string;
  cooldown_seconds?: number;
  detail?: string;
}

export interface GuestVerifyOtpResponse {
  access_token: string;
  token?: string;
  guest_id: string;
  user_id?: string;
  phone?: string;
}

export interface GuestAuctionOffer {
  offer_id?: string;
  auction_id?: string;
  property_id: string;
  property_name?: string;
  hotel_name?: string;
  city?: string;
  star_rating?: number;
  room_tier_id: string;
  room_tier: CanonicalRoomTier | string;
  offer_type?: 'ACCEPT' | 'COUNTER';
  agreed_price_paise?: number;
  price_paise?: number;
  offer_gross_paise?: number;
  perks?: string[];
  perk_text?: string;
  distance_km?: number;
  distance_m?: number;
  auto_upgraded?: boolean;
  upgraded_from_tier?: string;
}

export interface BroadcastAuctionV7Response {
  auction_id: string;
  room_tier: CanonicalRoomTier | string;
  bid_amount_paise: number;
  expires_at?: string | number;
  expires_at_epoch_ms?: number;
  notified_hotels_count?: number;
  candidate_hotels_notified?: number;
  status?: string;
}

export interface ActiveAuctionV7Response {
  active?: boolean;
  auction: {
    auction_id: string;
    room_tier: CanonicalRoomTier | string;
    bid_amount_paise?: number;
    gross_bid_paise?: number;
    status?: string;
    expires_at?: string | number;
    expires_at_epoch_ms?: number;
    payment_hold_expires_at?: string | number;
    payment_hold_expires_at_epoch_ms?: number;
  } | null;
  offers?: GuestAuctionOffer[];
}

export interface AcceptOfferV7Response {
  booking_id: string;
  auction_id?: string;
  payment_order_id?: string;
  agreed_price_paise?: number;
  gross_amount_paise?: number;
  upi_intent_url?: string;
  hold_expires_at?: string | number;
  hold_expires_at_epoch_ms?: number;
  hold_seconds?: number;
  status?: string;
}

export interface GuestBookingItem {
  booking_id: string;
  property_id: string;
  property_name?: string;
  hotel_name?: string;
  city?: string;
  address?: string;
  room_tier: string;
  agreed_price_paise?: number;
  gross_paise?: number;
  status: string;
  business_date?: string;
  pass_token?: string;
  ed25519_keycard_token?: string;
  checkout_time_ist?: string;
  upi_intent_url?: string;
  arrived_at?: string;
  checked_in_at?: string;
  relocated_to_property_name?: string;
}

export interface ArriveResponse {
  arrived?: boolean;
  within_100m?: boolean;
  distance_m?: number;
  detail?: string;
}

// --- Partner Front-Desk Types ---
export interface StaffPinLoginResponse {
  access_token: string;
  token?: string;
  property_id: string;
  property_name?: string;
  staff_name?: string;
  role?: string;
}

export interface PartnerRoomTierState {
  room_tier_id: string;
  room_tier: CanonicalRoomTier | string;
  name?: string;
  total_rooms: number;
  available_rooms?: number;
  allotment_confirmed?: boolean;
  autopilot_enabled?: boolean;
  absolute_min_floor_paise?: number;
  auto_accept_floor_paise?: number;
  auto_counter_floor_paise?: number;
  auto_counter_price_paise?: number;
  auto_perk_text?: string;
  allow_auto_upgrade?: boolean;
}

export interface PartnerIncomingBid {
  auction_id: string;
  guest_id?: string;
  room_tier: CanonicalRoomTier | string;
  room_tier_id?: string;
  bid_amount_paise: number;
  distance_km?: number;
  guest_distance_m?: number;
  expires_at?: string | number;
  expires_at_epoch_ms?: number;
  created_at?: string;
}

export interface PartnerLiveStateResponse {
  property_id: string;
  property_name?: string;
  city?: string;
  is_active?: boolean;
  is_frozen?: boolean;
  freeze_reason?: string;
  business_date?: string;
  room_tiers?: PartnerRoomTierState[];
  active_bids?: PartnerIncomingBid[];
  incoming_bids?: PartnerIncomingBid[];
  active_holds_count?: number;
}

export interface PartnerBookingItem {
  booking_id: string;
  guest_phone?: string;
  guest_name?: string;
  room_tier: string;
  agreed_price_paise?: number;
  gross_paise?: number;
  status: string;
  business_date?: string;
  checkout_time_ist?: string;
  arrived?: boolean;
  checked_in_at?: string;
}

export interface AutoPilotRulePayload {
  room_tier_id: string;
  autopilot_enabled: boolean;
  absolute_min_floor_paise: number;
  auto_accept_floor_paise: number;
  auto_counter_floor_paise: number;
  auto_counter_price_paise: number;
  auto_perk_text: string;
  allow_auto_upgrade: boolean;
}

// --- Super Admin Types ---
export interface AdminAuthResponse {
  access_token: string;
  token?: string;
  admin_id?: string;
  email?: string;
  totp_secret?: string;
  totp_uri?: string;
  detail?: string;
}

export interface GooglePlaceResult {
  place_id: string;
  name: string;
  formatted_address?: string;
  address?: string;
  city?: string;
  country?: string;
  lat: number;
  lng: number;
  rating?: number;
  user_ratings_total?: number;
  already_onboarded?: boolean;
  existing_property_id?: string | null;
}

export interface PlacesSearchResponse {
  results?: GooglePlaceResult[];
  places?: GooglePlaceResult[];
}

export interface OnboardPropertyResponse {
  property_id: string;
  name?: string;
  city?: string;
  zone_id?: string;
  is_active?: boolean;
  onboarding_status?: string;
  front_desk_credentials?: {
    device_id?: string;
    initial_pin: string;
    property_id?: string;
  };
}

export interface AdminPropertyItem {
  property_id: string;
  name: string;
  city?: string;
  zone_id?: string;
  address?: string;
  google_place_id?: string;
  google_rating?: number;
  gstin?: string;
  pan?: string;
  is_active: boolean;
  onboarding_status?: string;
  kyc_status?: string;
  created_at?: string;
}

export interface AdminZoneItem {
  zone_id: string;
  name?: string;
  city?: string;
  country?: string;
  is_active: boolean;
  is_halted?: boolean;
  halt_reason?: string;
  total_hotels?: number;
  active_hotels?: number;
  center_lat?: number;
  center_lng?: number;
}

export interface PendingPartnerKycItem {
  property_id: string;
  name: string;
  city?: string;
  gstin?: string;
  pan?: string;
  entity_type?: string;
  submitted_at?: string;
  onboarding_status?: string;
}

export interface AdminLedgerSummary {
  total_bookings?: number;
  gross_volume_paise?: number;
  base_tariff_paise?: number;
  room_gst_paise?: number;
  platform_fee_paise?: number;
  platform_fee_gst_paise?: number;
  tcs_sec52_paise?: number;
  tds_sec194o_paise?: number;
  net_hotel_payout_paise?: number;
  currency?: string;
  period?: string;
}

export interface AdminAuditLogItem {
  id?: string;
  audit_id?: string;
  action: string;
  actor_id?: string;
  actor_email?: string;
  target_type?: string;
  target_id?: string;
  reason?: string;
  created_at: string;
  metadata?: Record<string, unknown>;
}

export interface OpenApiProbeResult {
  title?: string;
  version?: string;
  endpointCount: number;
  checkedAtIso: string;
}

export interface LiveWsEvent {
  type: string;
  payload?: Record<string, unknown>;
  receivedAtMs: number;
}
