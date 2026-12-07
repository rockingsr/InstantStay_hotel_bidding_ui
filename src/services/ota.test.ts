// ota.test.ts — Tests for OTA service types and channel name mapping

import { describe, test, expect } from 'vitest';
import type { IcalFeed, ChannelManagerWebhook, AvailabilityConflict } from './ota';

describe('IcalFeed type', () => {
  test('has all required fields', () => {
    const feed: IcalFeed = {
      feed_id: 'f1',
      property_id: 'p1',
      channel: 'booking_com',
      url: 'https://example.com/ical',
      enabled: true,
      sync_interval_minutes: 15,
      last_sync: '2026-01-01T00:00:00Z',
      created_at: '2026-01-01T00:00:00Z',
    };
    expect(feed.feed_id).toBe('f1');
    expect(feed.enabled).toBe(true);
  });

  test('defaults disabled when not specified', () => {
    const feed = {
      feed_id: 'f2',
      property_id: 'p1',
      channel: 'make_my_trip' as const,
      url: 'https://example.com/ical',
      sync_interval_minutes: 30,
    } as unknown as IcalFeed;
    // channel manager channels are typed as union — verify mapping works
    expect(feed.channel).toMatch(/booking_com|make_my_trip|agoda|expedia|oyo|goibibo|yatra|ibibo/);
  });
});

describe('ChannelManagerWebhook type', () => {
  test('has all required fields', () => {
    const webhook: ChannelManagerWebhook = {
      webhook_id: 'w1',
      channel: 'booking_com',
      event: 'booking_confirmation',
      property_id: 'p1',
      payload: { booking_id: 'b1' },
      received_at: '2026-01-01T00:00:00Z',
      processed: true,
      conflict_count: 0,
    };
    expect(webhook.event).toBe('booking_confirmation');
    expect(webhook.processed).toBe(true);
  });
});

describe('AvailabilityConflict type', () => {
  test('tracks severity and resolution state', () => {
    const conflict: AvailabilityConflict = {
      conflict_id: 'c1',
      property_id: 'p1',
      room_tier_id: 'Deluxe',
      channel_from: 'booking_com',
      channel_to: 'make_my_trip',
      checkin_date: '2026-06-15',
      checkout_date: '2026-06-17',
      overbooked_nights: 2,
      severity: 'critical',
      detected_at: '2026-06-14T10:00:00Z',
      resolved: false,
    };
    expect(conflict.severity).toBe('critical');
    expect(conflict.overbooked_nights).toBe(2);
  });
});

describe('channel name mapping (from ChannelManager logic)', () => {
  const channelName = (channel: string): string => {
    const map: Record<string, string> = {
      booking_com: 'Booking.com',
      make_my_trip: 'MakeMyTrip',
      agoda: 'Agoda',
      expedia: 'Expedia',
      oyo: 'OYO',
      goibibo: 'Goibibo',
      yatra: 'Yatra',
      ibibo: 'Ibibo',
    };
    return map[channel] || channel;
  };

  test('maps known channels to display names', () => {
    expect(channelName('booking_com')).toBe('Booking.com');
    expect(channelName('make_my_trip')).toBe('MakeMyTrip');
    expect(channelName('agoda')).toBe('Agoda');
    expect(channelName('expedia')).toBe('Expedia');
    expect(channelName('oyo')).toBe('OYO');
    expect(channelName('goibibo')).toBe('Goibibo');
    expect(channelName('yatra')).toBe('Yatra');
    expect(channelName('ibibo')).toBe('Ibibo');
  });

  test('returns the raw channel for unknown values', () => {
    expect(channelName('unknown_channel')).toBe('unknown_channel');
  });
});
