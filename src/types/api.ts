// Central API type definitions — mirrors instay_core_engine models & schemas

/* ── Auth ─────────────────────────────────────────────────────────────────── */

export interface GuestOtpPayload {
  phone: string;
  otp: string;
}

export interface StaffLoginPayload {
  phone: string;
  pin: string;
  property_id: string;
}

export interface AdminLoginPayload {
  username: string;
  password: string;
  totp_code?: string;
}

/* ── Property / Hotel ─────────────────────────────────────────────────────── */

export interface Property {
  property_id: string;
  zone_id: string;
  name: string;
  address: string;
  contact_phone: string;
  location?: string;
  h3_res8: string;
  h3_res7?: string;
  star_rating: number;
  review_count: number;
  gstin: string;
  pan: string;
  bank_vpa: string;
  pa_submerchant_id?: string;
  onboarding_status: string;
  entity_type: string;
  ytd_gross_paise: number;
  commission_rate: number;
  image_urls: string[];
  description?: string;
  amenities: string[];
  owner_user_id?: string;
  is_self_served: boolean;
  pan_verified: boolean;
  gst_verified: boolean;
  kyc_verified_at?: string;
  kyc_verified_by?: string;
  created_at: string;
  updated_at: string;
}

export interface RoomTier {
  room_tier_id: string;
  tier_name: string;
  total_capacity: number;
  base_floor_paise: number;
  image_urls?: string[];
  description?: string;
  auto_accept_floor_paise?: number;
  auto_counter_floor_paise?: number;
  autopilot_enabled?: boolean;
  auto_perk_text?: string;
}

export interface HotelDetail {
  property_id: string;
  name: string;
  address: string;
  contact_phone: string;
  star_rating: number;
  review_count: number;
  gstin: string;
  pan: string;
  bank_vpa: string;
  image_urls: string[];
  description: string;
  amenities: string[];
  onboarding_status: string;
  room_tiers: RoomTier[];
}

export interface HotelSearchParams {
  query?: string;
  area?: string;
  min_price?: number;
  max_price?: number;
  amenities?: string;
  star_rating_min?: number;
  page?: number;
  limit?: number;
}

export interface HotelSearchResult {
  total: number;
  total_pages: number;
  page: number;
  limit: number;
  results: Property[];
}

export interface HotelReview {
  review_id: string;
  property_id: string;
  guest_id: string;
  guest_name?: string;
  rating: number;
  title?: string;
  body?: string;
  booking_id?: string;
  created_at: string;
}

export interface ReviewListResult {
  total: number;
  page: number;
  limit: number;
  reviews: HotelReview[];
}

/* ── Booking ──────────────────────────────────────────────────────────────── */

export interface Booking {
  booking_id: string;
  property_id: string;
  room_tier_id: string;
  auction_id?: string;
  gross_bid_paise: number;
  base_tariff_paise: number;
  room_gst_paise: number;
  platform_fee_paise: number;
  platform_fee_gst_paise: number;
  tcs_sec52_paise: number;
  tds_sec194o_paise: number;
  net_hotel_payout_paise: number;
  status: string;
  escrow_status?: string;
  payment_order_id?: string;
  payment_reference?: string;
  nights?: number;
  cancellation_policy?: string;
  refund_status: string;
  penalty_paise: number;
  arrival_verified_by_geo: boolean;
  checked_in_at?: string;
  business_date?: string;
  checkin_date?: string;
  created_at: string;
  updated_at: string;
  ed25519_keycard_token?: string;
  property_name?: string;
  property_address?: string;
  tier_name?: string;
  guest_phone_last4?: string;
  refund_reason?: string;
  refund_amount_paise?: number;
}

export interface BookingListResult {
  total: number;
  page: number;
  limit: number;
  bookings: Booking[];
}

export interface BookingStatus {
  booking_id: string;
  auction_id: string;
  status: string;
  ed25519_keycard_token?: string;
  refund_reason?: string;
  refund_amount_paise?: number;
}

export interface InstantBookPayload {
  guest_id: string;
  property_id: string;
  room_tier_id: string;
  nights: number;
  checkin_date: string;
}

/* ── Auction ──────────────────────────────────────────────────────────────── */

export interface ActiveAuction {
  auction_id: string;
  property_id: string;
  property_name?: string;
  guest_phone_last4?: string;
  requested_room_type?: string;
  bid_price_paise: number;
  time_left_seconds: number;
  status: string;
  h3_cell?: string;
  distance_km?: number;
}

/* ── Partner / Onboarding ─────────────────────────────────────────────────── */

export interface PartnerRegisterRequest {
  property_id?: string;
  phone: string;
  otp?: string;
  name?: string;
  property_name: string;
  city?: string;
  state?: string;
  country?: string;
  address: string;
  lat?: number;
  lng?: number;
  contact_phone: string;
  gstin: string;
  pan: string;
  bank_vpa: string;
  star_rating?: number;
  entity_type?: 'INDIVIDUAL' | 'COMPANY' | 'LLP';
  initial_staff_pin?: string;
}

export interface PartnerRegisterResponse {
  success: boolean;
  property_id?: string;
  owner_user_id?: string;
  onboarding_status?: string;
  access_token?: string;
  token?: string;
  initial_pin?: string;
  master_pin?: string;
  front_desk_credentials?: {
    property_id?: string;
    initial_pin?: string;
  };
  message: string;
}

export interface PartnerUpdateProfileRequest {
  name?: string;
  address?: string;
  contact_phone?: string;
  bank_vpa?: string;
  star_rating?: number;
  image_urls?: string[];
  description?: string;
}

export interface StaffCreateRequest {
  phone: string;
  staff_name: string;
  pin: string;
}

export interface StaffMember {
  staff_id: string;
  phone: string;
  staff_name: string;
  created_at: string;
}

export interface DocumentInfo {
  doc_id: string;
  doc_type: string;
  file_url: string;
  verified: boolean;
  verified_at?: string;
  verified_by?: string;
  uploaded_at: string;
}

/* ── Payment ──────────────────────────────────────────────────────────────── */

export interface PaymentVerifyPayload {
  order_id: string;
  payment_id: string;
  signature: string;
  booking_id: string;
}

export interface PaymentWebhookPayload {
  order_id: string;
  payment_id: string;
  entity?: string;
  status?: string;
  amount?: number;
  currency?: string;
  pg_type?: string;
  bank?: string;
  wallet_code?: string;
  merchant_turnaround_status?: string;
  error_code?: string;
  error_description?: string;
  error_source?: string;
  error_step?: string;
  payment_source?: string;
  id?: string;
  created_at?: number;
}

/* ── Admin ────────────────────────────────────────────────────────────────── */

export interface ZoneStatus {
  zone_id: string;
  zone_name: string;
  h3_parent_res6: string;
  is_active: boolean;
  paused_at?: string;
  paused_by?: string;
  pause_reason?: string;
  partner_count?: number;
}

export interface LedgerSummary {
  total_gmv_paise?: number;
  total_platform_commission_paise?: number;
  total_gst_collected_paise?: number;
  total_hotel_payouts_paise?: number;
  total_refunds_paise?: number;
  total_withheld_tds_paise?: number;
  gateway: string;
  fee_rate: string;
}

/* ── Zone / Geofence ──────────────────────────────────────────────────────── */

export interface GuestSession {
  session_id: string;
  phone: string;
  last_active: string;
  device_info?: string;
}

export interface NotificationPreferences {
  push_enabled: boolean;
  sms_enabled: boolean;
  whatsapp_enabled: boolean;
  auction_alerts: boolean;
  booking_updates: boolean;
  promotional: boolean;
}

/* ── Wishlist ─────────────────────────────────────────────────────────────── */

export interface WishlistItem {
  property_id: string;
  added_at: string;
}

/* ── Common ───────────────────────────────────────────────────────────────── */

export type ApiError = { detail: string };
