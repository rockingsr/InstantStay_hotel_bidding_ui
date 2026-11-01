// packages/shared-types/src/schemas.ts
import { z } from 'zod';
import { MIN_BID_PAISE, MAX_BID_PAISE } from './financials';

export const RoomTierSchema = z.enum(['STANDARD', 'DELUXE', 'EXECUTIVE', 'SUITE']);
export type RoomTier = z.infer<typeof RoomTierSchema>;

export const PaiseBidSchema = z
  .number()
  .int()
  .min(MIN_BID_PAISE, 'Minimum all-inclusive bid is ₹1,200.00 (120,000 paise)')
  .max(MAX_BID_PAISE, 'Maximum all-inclusive bid is ₹7,800.00 (780,000 paise)');

// Indian 15-character statutory GSTIN format regex
export const GstinSchema = z
  .string()
  .regex(
    /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/,
    'Invalid 15-character Indian GSTIN'
  );

// Entity Identifier Schema (supports canonical RFC 4122 UUIDs and backend prefixed IDs e.g. auc_*, off_*, bk_*)
export const EntityIdSchema = z.string().min(1).max(64);

// --- WebSocket Client-to-Server Outbound Frames ---
export const WsClientFrameSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('AUTH'), token: z.string().min(16) }),
  z.object({ action: z.literal('PING'), ts: z.number().int() }),
  z.object({
    action: z.literal('SUBSCRIBE'),
    channel: z.string().regex(/^(guest|hotel|zone):[a-zA-Z0-9_-]+$|^admin:control$/),
  }),
  z.object({
    action: z.literal('UNSUBSCRIBE'),
    channel: z.string().regex(/^(guest|hotel|zone):[a-zA-Z0-9_-]+$|^admin:control$/),
  }),
]);

// --- WebSocket Server-to-Client Inbound Frames (Reconciled with v6.1 Master Plan) ---
export const WsServerFrameSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('AUTH_OK'),
    server_epoch_ms: z.number().int(),
  }),
  z.object({
    type: z.literal('PONG'),
    ts: z.number().int().optional(),
  }),
  z.object({
    type: z.literal('BID_RECEIVED'),
    payload: z.object({
      auction_id: EntityIdSchema,
      room_tier: RoomTierSchema,
      gross_bid_paise: PaiseBidSchema,
      business_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      expires_at_epoch_ms: z.number().int(),
      guest_distance_m: z.number().nonnegative(),
    }),
  }),
  z.object({
    type: z.literal('AUCTION_OFFER_RECEIVED'),
    payload: z.object({
      offer_id: EntityIdSchema,
      auction_id: EntityIdSchema,
      property_id: z.string().min(1),
      property_name: z.string().min(1),
      star_rating: z.number().int().min(1).max(5),
      room_tier: RoomTierSchema,
      offer_gross_paise: PaiseBidSchema,
      perks: z.array(
        z.enum(['BUFFET_BREAKFAST', 'EARLY_CHECKIN_10AM', 'LATE_CHECKOUT_2PM', 'STATION_PICKUP'])
      ),
      distance_m: z.number().nonnegative(),
      eta_minutes: z.number().int().nonnegative(),
    }),
  }),
  z.object({
    type: z.literal('PAYMENT_CAPTURED'),
    payload: z.object({
      booking_id: EntityIdSchema,
      auction_id: EntityIdSchema,
      property_id: z.string().min(1),
      allocated_room_type: RoomTierSchema,
      gross_paise: PaiseBidSchema,
      business_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      ed25519_keycard_token: z.string().min(32),
    }),
  }),
  z.object({
    type: z.literal('REFUND_PENDING'),
    payload: z.object({
      booking_id: EntityIdSchema,
      payment_order_id: z.string().min(1),
      reason: z.string(),
      refund_amount_paise: PaiseBidSchema,
    }),
  }),
  z.object({
    type: z.literal('ZONE_STATUS_CHANGED'),
    payload: z.object({
      zone_id: z.string().min(1),
      scope: z.enum(['PROPERTY', 'CITY_ZONE', 'GLOBAL']),
      is_halted: z.boolean(),
      reason: z.string().optional(),
    }),
  }),
]);

// --- Core REST Endpoint Payload Schemas ---
export const BroadcastAuctionRequestSchema = z.object({
  room_tier: RoomTierSchema,
  gross_bid_paise: PaiseBidSchema,
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  radius_km: z.number().min(1).max(15),
});

export const WalkInAdjustmentRequestSchema = z.object({
  property_id: z.string().min(1),
  room_tier: RoomTierSchema,
  delta: z.union([z.literal(1), z.literal(-1)]),
  shift_clerk_pin: z.string().regex(/^\d{4}$/, 'Shift Clerk PIN must be 4 digits'),
});
