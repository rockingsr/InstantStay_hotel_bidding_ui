// src/config/api.ts — Central API & WebSocket configuration (InStay Core Engine v7.1 Pilot)

const DEFAULT_CLOUD_RUN_API =
  'https://instay-core-engine-572368392124.asia-south1.run.app';

const rawApiBase = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  DEFAULT_CLOUD_RUN_API
)
  .trim()
  .replace(/\/+$/, '');

export const API_BASE: string = rawApiBase;

function deriveWsBase(apiBase: string): string {
  const isHttpsPage =
    typeof window !== 'undefined' && window.location?.protocol === 'https:';

  if (/^https:\/\//i.test(apiBase)) {
    return apiBase.replace(/^https:\/\//i, 'wss://');
  }
  if (/^http:\/\//i.test(apiBase)) {
    // Prevent mixed-content ws:// block when frontend is served over HTTPS (Cloudflare Pages)
    const isLocalhost = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(apiBase);
    if (isHttpsPage && !isLocalhost) {
      return apiBase.replace(/^http:\/\//i, 'wss://');
    }
    return apiBase.replace(/^http:\/\//i, 'ws://');
  }
  return `wss://${apiBase.replace(/^\/+/, '')}`;
}

function normalizeWsBase(rawWs: string): string {
  let cleaned = rawWs.trim().replace(/\/+$/, '');
  // If user configured VITE_WS_URL ending in /ws, strip trailing /ws so `${WS_BASE}/ws` is always valid
  if (cleaned.endsWith('/ws')) {
    cleaned = cleaned.slice(0, -3);
  }
  const isHttpsPage =
    typeof window !== 'undefined' && window.location?.protocol === 'https:';
  const isLocalhost = /^ws:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(cleaned);
  if (isHttpsPage && /^ws:\/\//i.test(cleaned) && !isLocalhost) {
    cleaned = cleaned.replace(/^ws:\/\//i, 'wss://');
  }
  return cleaned;
}

export const WS_BASE: string = normalizeWsBase(
  import.meta.env.VITE_WS_BASE_URL ||
    import.meta.env.VITE_WS_URL ||
    deriveWsBase(API_BASE),
);

export const APP_VERSION = '7.1.0';

export type PortalIsolationMode = 'guest' | 'partner' | 'admin' | 'multi';

/**
 * Determines whether the app is running as a single isolated production portal
 * ('guest', 'partner', or 'admin') or the developer multi-portal Launch Hub ('multi').
 *
 * Isolation triggers automatically via:
 * 1. Vite build mode (`npm run build:guest`, `build:partner`, `build:admin`) or `VITE_PORTAL_MODE`
 * 2. Production subdomain (`guest.instay.in`, `partner.instay.in`, `admin.instay.in`)
 * 3. URL query override (`?portal=guest|partner|admin` or `?portal=multi` to reset)
 */
export function getPortalIsolationMode(): PortalIsolationMode {
  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      const queryPortal = params.get('portal')?.toLowerCase();
      if (queryPortal === 'guest' || queryPortal === 'partner' || queryPortal === 'admin') {
        sessionStorage.setItem('instay_portal_lock', queryPortal);
        return queryPortal;
      }
      if (queryPortal === 'multi' || queryPortal === 'hub') {
        sessionStorage.removeItem('instay_portal_lock');
        return 'multi';
      }
      const locked = sessionStorage.getItem('instay_portal_lock');
      if (locked === 'guest' || locked === 'partner' || locked === 'admin') {
        return locked;
      }
    } catch {
      /* ignore storage errors */
    }

    const host = (window.location.hostname || '').toLowerCase();
    if (host.startsWith('guest.') || host.startsWith('m.')) return 'guest';
    if (host.startsWith('partner.') || host.startsWith('desk.')) return 'partner';
    if (host.startsWith('admin.') || host.startsWith('ops.')) return 'admin';
  }

  const envMode = String(
    import.meta.env.VITE_PORTAL_MODE || import.meta.env.MODE || '',
  ).toLowerCase();
  if (envMode === 'guest' || envMode === 'partner' || envMode === 'admin') {
    return envMode;
  }

  return 'multi';
}

export function buildApiHeaders(
  token?: string | null,
  extra?: Record<string, string>,
): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-App-Version': APP_VERSION,
    ...extra,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function parseApiError(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { detail?: string; message?: string; error?: string };
    if (res.status === 429) {
      return data.detail || 'Rate limit reached. Please wait a moment and try again.';
    }
    return data.detail || data.message || data.error || fallback;
  } catch {
    if (res.status === 429) {
      return 'Rate limit reached. Please wait a moment and try again.';
    }
    return fallback;
  }
}

export interface AuthenticatedSocketOptions {
  token: string;
  channel: string;
  onOpen?: () => void;
  onClose?: () => void;
  onMessage?: (msg: Record<string, unknown>) => void;
  onError?: (err?: Event) => void;
}

/**
 * Authenticated WebSocket helper for WS /ws with `instay-v61` subprotocol.
 * Performs AUTH -> AUTH_OK -> SUBSCRIBE(channel) handshake.
 */
export function createAuthenticatedSocket({
  token,
  channel,
  onOpen,
  onClose,
  onMessage,
  onError,
}: AuthenticatedSocketOptions): WebSocket {
  const ws = new WebSocket(`${WS_BASE}/ws`, ['instay-v61']);

  ws.onopen = () => {
    ws.send(JSON.stringify({ type: 'AUTH', token }));
  };

  ws.onmessage = (event: MessageEvent) => {
    try {
      const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
      if (msg.type === 'AUTH_OK') {
        ws.send(JSON.stringify({ type: 'SUBSCRIBE', channel }));
        onOpen?.();
        return;
      }
      if (msg.type === 'AUTH_ERROR' || msg.type === 'SUB_ERROR') {
        console.warn('WS Auth/Sub failed:', msg.reason);
        ws.close();
        return;
      }
      if (msg.type === 'SUB_OK') {
        return;
      }
      onMessage?.(msg);
    } catch (e) {
      console.warn('WS message parse note:', e);
    }
  };

  ws.onerror = (err) => {
    onError?.(err);
  };

  ws.onclose = () => {
    onClose?.();
  };

  return ws;
}

export interface JwtClaims {
  sub?: string;
  role?: string;
  exp?: number;
  property_id?: string;
  phone?: string;
  [key: string]: unknown;
}

/**
 * Decode JWT payload (base64url) without external dependencies.
 */
export function decodeJwtPayload(token: string | null | undefined): JwtClaims | null {
  try {
    if (!token) return null;
    const part = token.split('.')[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    return JSON.parse(atob(padded)) as JwtClaims;
  } catch {
    return null;
  }
}

/**
 * Decode JWT payload (base64url) to extract `sub` without external dependencies.
 */
export function decodeJwtSub(token: string | null | undefined): string | null {
  const payload = decodeJwtPayload(token);
  return payload?.sub || null;
}

/**
 * Extract normalized role claim from JWT payload (e.g. 'GUEST', 'PARTNER', 'OWNER', 'STAFF', 'ADMIN').
 */
export function decodeJwtRole(token: string | null | undefined): string | null {
  const payload = decodeJwtPayload(token);
  return typeof payload?.role === 'string' ? payload.role.toUpperCase() : null;
}

/**
 * Returns true if the token is missing, malformed, or past its `exp` timestamp (with 15s clock skew buffer).
 */
export function isJwtExpired(token: string | null | undefined): boolean {
  if (!token) return true;
  const payload = decodeJwtPayload(token);
  if (!payload) return false;
  if (typeof payload.exp === 'number') {
    const nowSec = Math.floor(Date.now() / 1000);
    return payload.exp <= nowSec + 15;
  }
  return false;
}

/**
 * Returns true only if the token is non-expired and is NOT a guest-only token.
 */
export function isOperationalPartnerToken(token: string | null | undefined): boolean {
  if (!token || isJwtExpired(token)) return false;
  const role = decodeJwtRole(token);
  return role !== 'GUEST';
}

/**
 * Haversine distance in kilometers between two lat/lng coordinates.
 */
export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}
