import { getCryptoJitterMs, type InStayHttpClient } from '@instay/auction-client';
import { getDerivedWsBaseUrl } from '../config';
import type {
  AcceptOfferV7Response,
  ActiveAuctionV7Response,
  AdminAuditLogItem,
  AdminAuthResponse,
  AdminLedgerSummary,
  AdminPropertyItem,
  AdminZoneItem,
  ArriveResponse,
  AutoPilotRulePayload,
  BroadcastAuctionV7Response,
  CanonicalRoomTier,
  GuestBookingItem,
  GuestSendOtpResponse,
  GuestVerifyOtpResponse,
  NearbyDiscoveryResponse,
  OnboardPropertyResponse,
  OpenApiProbeResult,
  PartnerBookingItem,
  PartnerLiveStateResponse,
  PendingPartnerKycItem,
  PlacesSearchResponse,
  StaffPinLoginResponse,
} from './types';

export type WsConnectionState = 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED' | 'RECONNECTING';

export class V7WebSocketClient {
  private ws: WebSocket | null = null;
  private closedExplicitly = false;
  private attempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly apiBaseUrl: string,
    private readonly path: string,
    private readonly token: string,
    private readonly onMessage: (event: { type: string; payload?: Record<string, unknown> }) => void,
    private readonly onStateChange: (state: WsConnectionState) => void
  ) {}

  public connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.closedExplicitly = false;
    this.onStateChange(this.attempts === 0 ? 'CONNECTING' : 'RECONNECTING');

    const wsBase = getDerivedWsBaseUrl(this.apiBaseUrl);
    const cleanPath = this.path.startsWith('/') ? this.path : `/${this.path}`;
    const separator = cleanPath.includes('?') ? '&' : '?';
    const fullUrl = `${wsBase}${cleanPath}${separator}token=${encodeURIComponent(this.token)}`;

    try {
      this.ws = new WebSocket(fullUrl);
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws.onopen = () => {
      this.attempts = 0;
      this.onStateChange('CONNECTED');
    };

    this.ws.onmessage = (evt: MessageEvent) => {
      try {
        const raw = typeof evt.data === 'string' ? evt.data : String(evt.data);
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const eventType =
          typeof parsed.type === 'string'
            ? parsed.type
            : typeof parsed.event === 'string'
              ? parsed.event
              : 'EVENT';
        const payload =
          parsed.payload && typeof parsed.payload === 'object'
            ? (parsed.payload as Record<string, unknown>)
            : parsed;
        this.onMessage({ type: eventType, payload });
      } catch {
        // Ignore non-JSON frames
      }
    };

    this.ws.onclose = () => {
      this.ws = null;
      if (this.closedExplicitly) {
        this.onStateChange('DISCONNECTED');
        return;
      }
      this.scheduleReconnect();
    };

    this.ws.onerror = () => {
      // Handled via onclose
    };
  }

  public disconnect(): void {
    this.closedExplicitly = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close(1000, 'Client closed');
      } catch {
        // Safe ignore
      }
      this.ws = null;
    }
    this.onStateChange('DISCONNECTED');
  }

  private scheduleReconnect(): void {
    if (this.closedExplicitly) return;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }
    const baseDelay = Math.min(15_000, 1_000 * Math.pow(2, this.attempts));
    const jitter = getCryptoJitterMs(500);
    this.attempts += 1;
    this.onStateChange('RECONNECTING');
    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, baseDelay + jitter);
  }
}

export async function probeOpenApiSchema(client: InStayHttpClient): Promise<OpenApiProbeResult> {
  const doc = await client.request<{
    info?: { title?: string; version?: string };
    paths?: Record<string, unknown>;
  }>('/openapi.json', { method: 'GET' });

  return {
    title: doc.info?.title,
    version: doc.info?.version,
    endpointCount: doc.paths ? Object.keys(doc.paths).length : 0,
    checkedAtIso: new Date().toISOString(),
  };
}

// --- Guest API v7.0.0 ---
export function discoverNearbyHotels(
  client: InStayHttpClient,
  params: { lat: number; lng: number; radiusKm: number; roomTier?: CanonicalRoomTier | '' }
): Promise<NearbyDiscoveryResponse> {
  const qs = new URLSearchParams({
    lat: String(params.lat),
    lng: String(params.lng),
    radius_km: String(params.radiusKm),
  });
  if (params.roomTier) {
    qs.set('room_tier', params.roomTier);
  }
  return client.request<NearbyDiscoveryResponse>(`/api/v1/discovery/nearby?${qs.toString()}`, {
    method: 'GET',
  });
}

export function sendGuestOtp(client: InStayHttpClient, phone: string): Promise<GuestSendOtpResponse> {
  return client.request<GuestSendOtpResponse>('/api/v1/auth/guest/send-otp', {
    method: 'POST',
    body: JSON.stringify({ phone }),
  });
}

export function verifyGuestOtp(
  client: InStayHttpClient,
  phone: string,
  otp: string
): Promise<GuestVerifyOtpResponse> {
  return client.request<GuestVerifyOtpResponse>('/api/v1/auth/guest/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ phone, otp }),
  });
}

export function broadcastGuestAuction(
  client: InStayHttpClient,
  params: {
    lat: number;
    lng: number;
    bid_amount_paise: number;
    room_tier: CanonicalRoomTier;
    radius_km: number;
  }
): Promise<BroadcastAuctionV7Response> {
  return client.request<BroadcastAuctionV7Response>('/api/v1/auctions/broadcast', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function fetchActiveGuestAuction(client: InStayHttpClient): Promise<ActiveAuctionV7Response> {
  return client.request<ActiveAuctionV7Response>('/api/v1/auctions/active', { method: 'GET' });
}

export function acceptGuestOffer(
  client: InStayHttpClient,
  auctionId: string,
  params: { property_id: string; room_tier_id: string; agreed_price_paise: number }
): Promise<AcceptOfferV7Response> {
  return client.request<AcceptOfferV7Response>(
    `/api/v1/auctions/${encodeURIComponent(auctionId)}/accept-offer`,
    {
      method: 'POST',
      body: JSON.stringify(params),
    }
  );
}

export function fetchGuestBookings(
  client: InStayHttpClient
): Promise<GuestBookingItem[] | { bookings: GuestBookingItem[] }> {
  return client.request<GuestBookingItem[] | { bookings: GuestBookingItem[] }>('/api/v1/bookings', {
    method: 'GET',
  });
}

export function triggerGuestArrival(
  client: InStayHttpClient,
  bookingId: string,
  coords: { lat: number; lng: number }
): Promise<ArriveResponse> {
  return client.request<ArriveResponse>(
    `/api/v1/bookings/${encodeURIComponent(bookingId)}/arrive`,
    {
      method: 'POST',
      body: JSON.stringify(coords),
    }
  );
}

// --- Partner Front-Desk API v7.0.0 ---
export function loginPartnerStaffPin(
  client: InStayHttpClient,
  params: { device_id: string; property_id: string; pin: string; staff_name: string }
): Promise<StaffPinLoginResponse> {
  return client.request<StaffPinLoginResponse>('/api/v1/auth/staff/login-pin', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function fetchPartnerLiveState(
  client: InStayHttpClient,
  propertyId: string
): Promise<PartnerLiveStateResponse> {
  return client.request<PartnerLiveStateResponse>(
    `/api/v1/partner/properties/${encodeURIComponent(propertyId)}/live-state`,
    { method: 'GET' }
  );
}

export function respondPartnerAuction(
  client: InStayHttpClient,
  auctionId: string,
  params: {
    property_id: string;
    room_tier_id?: string;
    action: 'ACCEPT' | 'COUNTER';
    counter_price_paise?: number;
    perk_text?: string;
  }
): Promise<{ status?: string; offer_id?: string; detail?: string }> {
  return client.request(`/api/v1/partner/auctions/${encodeURIComponent(auctionId)}/respond`, {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function confirmPartnerAllotment(
  client: InStayHttpClient,
  propertyId: string,
  params: { room_tier_id: string; total_rooms: number }
): Promise<{ confirmed?: boolean; total_rooms?: number; detail?: string }> {
  return client.request(
    `/api/v1/partner/properties/${encodeURIComponent(propertyId)}/confirm-allotment`,
    {
      method: 'POST',
      body: JSON.stringify(params),
    }
  );
}

export function savePartnerAutopilotRules(
  client: InStayHttpClient,
  propertyId: string,
  payload: AutoPilotRulePayload
): Promise<{ updated?: boolean; detail?: string }> {
  return client.request(
    `/api/v1/partner/properties/${encodeURIComponent(propertyId)}/autopilot-rules`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    }
  );
}

export function fetchPartnerBookings(
  client: InStayHttpClient,
  propertyId: string
): Promise<PartnerBookingItem[] | { bookings: PartnerBookingItem[] }> {
  return client.request(
    `/api/v1/partner/properties/${encodeURIComponent(propertyId)}/bookings`,
    { method: 'GET' }
  );
}

export function partnerCheckInBooking(
  client: InStayHttpClient,
  bookingId: string,
  passToken: string
): Promise<{ checked_in?: boolean; status?: string; detail?: string }> {
  return client.request(
    `/api/v1/partner/bookings/${encodeURIComponent(bookingId)}/check-in`,
    {
      method: 'POST',
      body: JSON.stringify({ pass_token: passToken }),
    }
  );
}

// --- Super Admin API v7.0.0 ---
export function bootstrapSuperAdmin(
  client: InStayHttpClient,
  params: { email: string; password: string; full_name?: string; bootstrap_secret?: string }
): Promise<AdminAuthResponse> {
  return client.request<AdminAuthResponse>('/api/v1/auth/admin/bootstrap', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function loginSuperAdmin(
  client: InStayHttpClient,
  params: { email: string; password: string; totp_code: string }
): Promise<AdminAuthResponse> {
  return client.request<AdminAuthResponse>('/api/v1/auth/admin/login', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function searchGooglePlaces(
  client: InStayHttpClient,
  params: {
    mode: 'text' | 'nearby';
    text_query?: string;
    lat?: number;
    lng?: number;
    radius_meters?: number;
    region_code?: string;
  }
): Promise<PlacesSearchResponse> {
  return client.request<PlacesSearchResponse>('/api/v1/admin/discovery/places-search', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function onboardAdminProperty(
  client: InStayHttpClient,
  params: {
    place_id?: string;
    name: string;
    city?: string;
    address?: string;
    lat?: number;
    lng?: number;
    gstin?: string;
    pan?: string;
    entity_type?: string;
    room_tiers?: Array<{ room_tier: CanonicalRoomTier; total_rooms: number; floor_price_paise: number }>;
    activate_immediately: boolean;
    onboarding_status: string;
  }
): Promise<OnboardPropertyResponse> {
  return client.request<OnboardPropertyResponse>('/api/v1/admin/properties/onboard', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function refreshAdminPropertyPlace(
  client: InStayHttpClient,
  propertyId: string
): Promise<{ refreshed?: boolean; detail?: string }> {
  return client.request(
    `/api/v1/admin/properties/${encodeURIComponent(propertyId)}/refresh-place`,
    { method: 'POST' }
  );
}

export function fetchAdminProperties(
  client: InStayHttpClient,
  filters: {
    city?: string;
    zone_id?: string;
    is_active?: string;
    onboarding_status?: string;
    search?: string;
  }
): Promise<AdminPropertyItem[] | { properties: AdminPropertyItem[] }> {
  const qs = new URLSearchParams();
  if (filters.city) qs.set('city', filters.city);
  if (filters.zone_id) qs.set('zone_id', filters.zone_id);
  if (filters.is_active) qs.set('is_active', filters.is_active);
  if (filters.onboarding_status) qs.set('onboarding_status', filters.onboarding_status);
  if (filters.search) qs.set('search', filters.search);
  const query = qs.toString() ? `?${qs.toString()}` : '';
  return client.request(`/api/v1/admin/properties${query}`, { method: 'GET' });
}

export function toggleAdminProperty(
  client: InStayHttpClient,
  propertyId: string,
  params: { is_active: boolean; reason: string }
): Promise<{ is_active: boolean; detail?: string }> {
  return client.request(
    `/api/v1/admin/properties/${encodeURIComponent(propertyId)}/toggle`,
    {
      method: 'PATCH',
      body: JSON.stringify(params),
    }
  );
}

export function fetchAdminZones(
  client: InStayHttpClient
): Promise<AdminZoneItem[] | { zones: AdminZoneItem[] }> {
  return client.request('/api/v1/admin/zones', { method: 'GET' });
}

export function createAdminZone(
  client: InStayHttpClient,
  params: {
    zone_id: string;
    name: string;
    city: string;
    country?: string;
    center_lat?: number;
    center_lng?: number;
  }
): Promise<AdminZoneItem> {
  return client.request('/api/v1/admin/zones', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function toggleAdminZone(
  client: InStayHttpClient,
  zoneId: string,
  params: { is_active: boolean; reset_circuit_breaker?: boolean; reason: string }
): Promise<{ is_active?: boolean; is_halted?: boolean; detail?: string }> {
  return client.request(`/api/v1/admin/zones/${encodeURIComponent(zoneId)}/toggle`, {
    method: 'PATCH',
    body: JSON.stringify(params),
  });
}

export function fetchPendingKycPartners(
  client: InStayHttpClient
): Promise<PendingPartnerKycItem[] | { partners: PendingPartnerKycItem[] }> {
  return client.request('/api/v1/admin/partners/pending', { method: 'GET' });
}

export function verifyAdminPartnerKyc(
  client: InStayHttpClient,
  propertyId: string,
  params: { approved: boolean; reason?: string }
): Promise<{ verified?: boolean; status?: string; detail?: string }> {
  return client.request(`/api/v1/admin/partners/${encodeURIComponent(propertyId)}/verify`, {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function executeAdminCircuitBreaker(
  client: InStayHttpClient,
  params: {
    scope: 'PROPERTY' | 'CITY_ZONE' | 'GLOBAL';
    target_id: string;
    is_halted: boolean;
    reason: string;
    totp_code: string;
  }
): Promise<{ halt_id?: string; is_halted?: boolean; detail?: string }> {
  return client.request('/api/v1/admin/circuit-breaker', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function executeAdminRelocation(
  client: InStayHttpClient,
  bookingId: string,
  params: {
    backup_property_id: string;
    backup_tariff_paise: number;
    reason: string;
    totp_code: string;
  }
): Promise<{ relocated?: boolean; detail?: string }> {
  return client.request(`/api/v1/admin/bookings/${encodeURIComponent(bookingId)}/relocate`, {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function fetchAdminLedgerSummary(client: InStayHttpClient): Promise<AdminLedgerSummary> {
  return client.request<AdminLedgerSummary>('/api/v1/admin/ledger/summary', { method: 'GET' });
}

export function downloadAdminTaxExport(
  client: InStayHttpClient,
  exportType: 'gstr8' | 'form26q'
): Promise<{ text: string; contentType: string; filename?: string }> {
  return client.requestText(`/api/v1/admin/tax-exports/${exportType}`, { method: 'GET' });
}

export function fetchAdminAuditLogs(
  client: InStayHttpClient
): Promise<AdminAuditLogItem[] | { logs: AdminAuditLogItem[]; audit_logs?: AdminAuditLogItem[] }> {
  return client.request('/api/v1/admin/audit-logs', { method: 'GET' });
}
