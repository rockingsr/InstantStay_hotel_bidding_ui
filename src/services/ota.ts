// ota.ts — OTA Integration Service Layer
// Handles iCal synchronization, channel manager webhooks, conflict detection, and rate parity monitoring

import { API_BASE } from '@/config/api';

/* ── Types ────────────────────────────────────────────────────────────────── */

export interface IcalFeed {
  feed_id: string;
  property_id: string;
  url: string;
  channel: string; // 'booking_com', 'make_my_trip', 'agoda', 'expedia', etc.
  enabled: boolean;
  last_sync?: string;
  sync_interval_minutes: number;
  created_at: string;
}

export interface ChannelManagerWebhook {
  webhook_id: string;
  channel: string;
  event: string; // 'rate_change', 'availability_change', 'booking_confirmation', 'cancellation'
  property_id: string;
  payload: Record<string, unknown>;
  received_at: string;
  processed: boolean;
  conflict_count: number;
}

export interface AvailabilityConflict {
  conflict_id: string;
  property_id: string;
  checkin_date: string;
  checkout_date: string;
  room_tier_id: string;
  channel_from: string;
  channel_to: string;
  overbooked_nights: number;
  severity: 'warning' | 'critical';
  detected_at: string;
  resolved: boolean;
}

export interface RateParityCheck {
  property_id: string;
  room_tier_id: string;
  channel: string;
  listed_price_paise: number;
  instay_price_paise: number;
  parity_deviation_pct: number;
  checked_at: string;
}

export interface IcalSyncResult {
  feed_id: string;
  status: 'success' | 'error' | 'partial';
  bookings_imported: number;
  cancellations: number;
  errors: string[];
  last_sync: string;
}

/* ── iCal Sync ────────────────────────────────────────────────────────────── */

export async function addIcalFeed(
  propertyId: string,
  url: string,
  channel: string,
  intervalMinutes = 15
): Promise<IcalFeed> {
  const res = await fetch(`${API_BASE}/api/v1/ota/ical-feeds`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ property_id: propertyId, url, channel, sync_interval_minutes: intervalMinutes }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Failed to add iCal feed' }));
    throw new Error(err.detail || err.message || 'Failed to add iCal feed');
  }

  return res.json();
}

export async function removeIcalFeed(feedId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/v1/ota/ical-feeds/${feedId}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Failed to remove feed' }));
    throw new Error(err.detail || 'Failed to remove feed');
  }
}

export async function toggleIcalFeed(feedId: string, enabled: boolean): Promise<void> {
  const res = await fetch(`${API_BASE}/api/v1/ota/ical-feeds/${feedId}/toggle`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Failed to toggle feed' }));
    throw new Error(err.detail || 'Failed to toggle feed');
  }
}

export async function syncIcalFeed(feedId: string): Promise<IcalSyncResult> {
  const res = await fetch(`${API_BASE}/api/v1/ota/ical-feeds/${feedId}/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Sync failed' }));
    throw new Error(err.detail || 'Sync failed');
  }

  return res.json();
}

export async function listIcalFeeds(propertyId: string): Promise<IcalFeed[]> {
  const res = await fetch(`${API_BASE}/api/v1/ota/ical-feeds?property_id=${propertyId}`, {
    headers: { 'Content-Type': 'application/json' },
  });

  if (!res.ok) return [];
  const data = await res.json();
  return data.feeds || [];
}

/* ── Channel Manager Webhooks ─────────────────────────────────────────────── */

export async function listWebhooks(
  propertyId: string,
  limit = 50
): Promise<ChannelManagerWebhook[]> {
  const res = await fetch(`${API_BASE}/api/v1/ota/webhooks?property_id=${propertyId}&limit=${limit}`, {
    headers: { 'Content-Type': 'application/json' },
  });

  if (!res.ok) return [];
  const data = await res.json();
  return data.webhooks || [];
}

export async function retryWebhook(webhookId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/v1/ota/webhooks/${webhookId}/retry`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Retry failed' }));
    throw new Error(err.detail || 'Retry failed');
  }
}

/* ── Conflict Detection ───────────────────────────────────────────────────── */

export async function detectConflicts(
  propertyId: string,
  daysAhead = 30
): Promise<AvailabilityConflict[]> {
  const res = await fetch(
    `${API_BASE}/api/v1/ota/conflicts?property_id=${propertyId}&days_ahead=${daysAhead}`,
    { headers: { 'Content-Type': 'application/json' } }
  );

  if (!res.ok) return [];
  const data = await res.json();
  return data.conflicts || [];
}

export async function resolveConflict(
  conflictId: string,
  resolution: 'override' | 'cancel' | 'merge'
): Promise<void> {
  const res = await fetch(`${API_BASE}/api/v1/ota/conflicts/${conflictId}/resolve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ resolution }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Resolve failed' }));
    throw new Error(err.detail || 'Resolve failed');
  }
}

export async function listUnresolvedConflicts(propertyId: string): Promise<AvailabilityConflict[]> {
  const res = await fetch(
    `${API_BASE}/api/v1/ota/conflicts/unresolved?property_id=${propertyId}`,
    { headers: { 'Content-Type': 'application/json' } }
  );

  if (!res.ok) return [];
  const data = await res.json();
  return data.conflicts || [];
}

/* ── Rate Parity ──────────────────────────────────────────────────────────── */

export async function checkRateParity(propertyId: string): Promise<RateParityCheck[]> {
  const res = await fetch(
    `${API_BASE}/api/v1/ota/rate-parity?property_id=${propertyId}`,
    { headers: { 'Content-Type': 'application/json' } }
  );

  if (!res.ok) return [];
  const data = await res.json();
  return data.checks || [];
}

export async function listChannels(): Promise<{ id: string; name: string }[]> {
  const res = await fetch(`${API_BASE}/api/v1/ota/channels`, {
    headers: { 'Content-Type': 'application/json' },
  });

  if (!res.ok) return [];
  const data = await res.json();
  return data.channels || [];
}

/* ── Availability Sync ────────────────────────────────────────────────────── */

export async function syncAvailability(
  propertyId: string,
  roomTierId: string,
  dates: { checkin: string; checkout: string }[],
  baseFloorPaise: number
): Promise<{ success: boolean; synced_count: number }> {
  const res = await fetch(`${API_BASE}/api/v1/ota/availability`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ property_id: propertyId, room_tier_id: roomTierId, dates, base_floor_paise: baseFloorPaise }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Sync failed' }));
    throw new Error(err.detail || 'Sync failed');
  }

  return res.json();
}
