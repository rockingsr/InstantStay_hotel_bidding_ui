import { InStayHttpClient, deriveWebSocketBaseUrl } from '@instay/auction-client';

export type AppRole = 'guest' | 'partner' | 'admin';

const API_URL_STORAGE_KEY = 'instay_v7_api_base_url';
const SESSION_STORAGE_KEYS: Record<AppRole, string> = {
  guest: 'instay_v7_guest_session',
  partner: 'instay_v7_partner_session',
  admin: 'instay_v7_admin_session',
};

export interface GuestSession {
  token: string;
  guestId: string;
  phone: string;
}

export interface PartnerSession {
  token: string;
  propertyId: string;
  propertyName?: string;
  staffName: string;
  deviceId: string;
}

export interface AdminSession {
  token: string;
  email: string;
  adminId?: string;
}

export function getDefaultApiBaseUrl(): string {
  const fromEnv = import.meta.env.VITE_API_BASE_URL;
  if (typeof fromEnv === 'string' && fromEnv.trim().length > 0) {
    return fromEnv.trim().replace(/\/+$/, '');
  }
  return 'http://localhost:8000';
}

export function getConfiguredApiBaseUrl(): string {
  try {
    const saved = window.localStorage.getItem(API_URL_STORAGE_KEY);
    if (saved && saved.trim().length > 0) {
      return saved.trim().replace(/\/+$/, '');
    }
  } catch {
    // Ignore storage read failures in restricted contexts
  }
  return getDefaultApiBaseUrl();
}

export function setConfiguredApiBaseUrl(url: string): string {
  const normalized = url.trim().replace(/\/+$/, '') || getDefaultApiBaseUrl();
  try {
    window.localStorage.setItem(API_URL_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage write failures
  }
  return normalized;
}

export function resetConfiguredApiBaseUrl(): string {
  try {
    window.localStorage.removeItem(API_URL_STORAGE_KEY);
  } catch {
    // Ignore storage failures
  }
  return getDefaultApiBaseUrl();
}

export function getDerivedWsBaseUrl(apiBaseUrl: string): string {
  return deriveWebSocketBaseUrl(apiBaseUrl);
}

export function loadRoleSession<T>(role: AppRole): T | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEYS[role]);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function saveRoleSession<T>(role: AppRole, session: T | null): void {
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_STORAGE_KEYS[role]);
    } else {
      window.localStorage.setItem(SESSION_STORAGE_KEYS[role], JSON.stringify(session));
    }
  } catch {
    // Ignore storage failures
  }
}

export function createRoleHttpClient(
  apiBaseUrl: string,
  getToken: () => string | null
): InStayHttpClient {
  return new InStayHttpClient({
    baseUrl: apiBaseUrl,
    appVersion: '7.0.0',
    getAccessToken: async () => getToken(),
  });
}

export function parseEpochMs(value?: string | number | null): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value < 10_000_000_000 ? value * 1000 : value;
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const asNumber = Number(value);
    if (Number.isFinite(asNumber)) {
      return asNumber < 10_000_000_000 ? asNumber * 1000 : asNumber;
    }
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function formatApiError(err: unknown): string {
  if (err && typeof err === 'object' && 'status' in err && 'message' in err) {
    const httpErr = err as { status: number; message: string; retryAfterSeconds?: number };
    if (httpErr.status === 429) {
      const waitHint = httpErr.retryAfterSeconds
        ? ` Retry in ${httpErr.retryAfterSeconds}s.`
        : '';
      return `Rate limit / quota reached (429): ${httpErr.message}${waitHint}`;
    }
    return `${httpErr.message} (HTTP ${httpErr.status})`;
  }
  if (err instanceof TypeError && err.message.toLowerCase().includes('fetch')) {
    return 'Unable to reach the InStay backend. Check VITE_API_BASE_URL or CORS in Backend Settings.';
  }
  if (err instanceof Error) {
    return err.message;
  }
  return 'An unexpected error occurred.';
}
