// src/config/api.ts — Central API & WebSocket configuration (InStay Core Engine v7.1)

const rawApiBase = (
  import.meta.env.VITE_API_BASE_URL ||
  'https://api.instay.in'
).replace(/\/+$/, '');

export const API_BASE: string = rawApiBase;

function deriveWsBase(apiBase: string): string {
  if (/^https:\/\//i.test(apiBase)) {
    return apiBase.replace(/^https:\/\//i, 'wss://');
  }
  if (/^http:\/\//i.test(apiBase)) {
    return apiBase.replace(/^http:\/\//i, 'ws://');
  }
  return `wss://${apiBase.replace(/^\/+/, '')}`;
}

export const WS_BASE: string = (
  import.meta.env.VITE_WS_BASE_URL ||
  deriveWsBase(API_BASE)
).replace(/\/+$/, '');

export const APP_VERSION = '7.1.0';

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

/**
 * Decode JWT payload (base64url) to extract `sub` without external dependencies.
 */
export function decodeJwtSub(token: string | null | undefined): string | null {
  try {
    if (!token) return null;
    const part = token.split('.')[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(atob(base64)) as { sub?: string };
    return json.sub || null;
  } catch {
    return null;
  }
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
