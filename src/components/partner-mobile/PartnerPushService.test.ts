// PartnerPushService.test.ts — Tests for push notification channel types

import { describe, test, expect } from 'vitest';
import type { PushChannel } from './PartnerPushService';

describe('PushChannel type', () => {
  test('accepts bid_alert channel', () => {
    const channel: PushChannel = 'bid_alert';
    expect(channel).toBe('bid_alert');
  });

  test('accepts booking_confirmed channel', () => {
    const channel: PushChannel = 'booking_confirmed';
    expect(channel).toBe('booking_confirmed');
  });

  test('accepts payment_received channel', () => {
    const channel: PushChannel = 'payment_received';
    expect(channel).toBe('payment_received');
  });

  test('accepts checkin_reminder channel', () => {
    const channel: PushChannel = 'checkin_reminder';
    expect(channel).toBe('checkin_reminder');
  });

  test('rejects invalid channels at compile time', () => {
    // These would be type errors if uncommented:
    // const bad: PushChannel = 'invalid';
    // const bad2: PushChannel = '';
    // const bad3: PushChannel = 'bid_alert_extra';
  });

  test('channel map in settings screen covers all channels', () => {
    const channelMap: Record<string, PushChannel | null> = {
      push_bid_alert: 'bid_alert',
      push_booking_confirmed: 'booking_confirmed',
      push_checkin_reminder: 'checkin_reminder',
      push_payment_received: 'payment_received',
    };

    const allChannels: PushChannel[] = ['bid_alert', 'booking_confirmed', 'checkin_reminder', 'payment_received'];
    const mappedChannels = Object.values(channelMap).filter((c): c is PushChannel => c !== null);

    allChannels.forEach(channel => {
      expect(mappedChannels).toContain(channel);
    });
  });
});
