// PartnerPushService.ts — Push notification service for Partner Mobile App

/* ── Capacitor Push Notifications ─────────────────────────────────────────── */

/**
 * Check if push notifications are enabled on the device.
 * Works with both Capacitor (native) and Web Push (browser).
 */
export async function getPushPermission(): Promise<boolean> {
  // Capacitor: use @capacitor/push-notifications if available
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const PushNotifications = (window as any).Capacitor?.Plugins?.PushNotifications;
    if (PushNotifications) {
      const result = await PushNotifications.checkPermissions();
      return result.display === 'granted';
    }
  } catch {
    // Capacitor not available — fall through to Web Push
  }

  // Web Push: use Notification API
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;

  return false;
}

/**
 * Request push notification permission from the user.
 */
export async function requestPushPermission(): Promise<boolean> {
  try {
    const PushNotifications = (window as any).Capacitor?.Plugins?.PushNotifications;
    if (PushNotifications) {
      await PushNotifications.requestPermissions();
      const result = await PushNotifications.checkPermissions();
      return result.display === 'granted';
    }
  } catch {
    // Fall through to Web Push
  }

  if (!('Notification' in window)) return false;

  const permission = await Notification.requestPermission();
  return permission === 'granted';
}

/**
 * Register the device token with the InStay backend.
 * Called after push permission is granted.
 */
export async function registerPushToken(token: string, partnerToken: string): Promise<void> {
  const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'https://api.129.225.102.1.sslip.io').replace(/\/+$/, '');

  await fetch(`${API_BASE}/api/v1/partner/push-token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${partnerToken}`,
    },
    body: JSON.stringify({ token, platform: navigator.userAgent.includes('Capacitor') ? 'capacitor' : 'web' }),
  });
}

/**
 * Subscribe to partner-specific push notification channels.
 * - bid_alert: New reverse-auction bid received
 * - booking_confirmed: Guest booking confirmed
 * - payment_received: Payment received for booking
 * - checkin_reminder: Guest check-in reminder
 */
export type PushChannel = 'bid_alert' | 'booking_confirmed' | 'payment_received' | 'checkin_reminder';

export async function subscribePushChannel(channel: PushChannel): Promise<void> {
  const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'https://api.129.225.102.1.sslip.io').replace(/\/+$/, '');
  const token = sessionStorage.getItem('instay_partner_token') || '';

  await fetch(`${API_BASE}/api/v1/partner/push-subscriptions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ channel }),
  });
}

/**
 * Unsubscribe from a push notification channel.
 */
export async function unsubscribePushChannel(channel: PushChannel): Promise<void> {
  const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'https://api.129.225.102.1.sslip.io').replace(/\/+$/, '');
  const token = sessionStorage.getItem('instay_partner_token') || '';

  await fetch(`${API_BASE}/api/v1/partner/push-subscriptions`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ channel }),
  });
}

/**
 * Handle incoming push notification events.
 * Returns a callback that processes push payload data.
 */
export function onPushNotification(callback: (data: Record<string, unknown>) => void): () => void {
  // Capacitor: listen to PushNotifications.addListener
  try {
    const PushNotifications = (window as any).Capacitor?.Plugins?.PushNotifications;
    if (PushNotifications) {
      const listener = PushNotifications.addListener('pushNotification', (notification: Record<string, unknown>) => {
        callback(notification.data || notification);
      });
      return () => listener.then(({ remove }: { remove: () => void }) => remove());
    }
  } catch {
    // Capacitor not available
  }

  // Web Push: listen to 'notification' event from service worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data?.type === 'push-notification') {
        callback(event.data.payload || {});
      }
    });
  }

  return () => {}; // no-op cleanup
}
