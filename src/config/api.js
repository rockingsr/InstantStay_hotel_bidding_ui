// Central API & WebSocket configuration for instay_ui
export const API_BASE = (
  import.meta.env.VITE_API_BASE_URL || 'https://api.129.225.102.1.sslip.io'
).replace(/\/+$/, '');

export const WS_BASE = (
  import.meta.env.VITE_WS_BASE_URL || 'wss://api.129.225.102.1.sslip.io'
).replace(/\/+$/, '');

export function decodeJwtSub(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    return JSON.parse(json)?.sub || null;
  } catch {
    return null;
  }
}

export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Opens an authenticated v6.1 WebSocket connection to /ws using subprotocol 'instay-v61'.
 */
export function createAuthenticatedSocket({
  token,
  channel,
  onOpen,
  onMessage,
  onClose,
}) {
  const ws = new WebSocket(`${WS_BASE}/ws`, ['instay-v61']);
  let pingTimer = null;

  ws.onopen = () => {
    ws.send(JSON.stringify({ action: 'AUTH', token }));
  };

  ws.onmessage = (evt) => {
    try {
      const msg = JSON.parse(evt.data);
      if (msg.type === 'AUTH_OK') {
        if (channel) {
          ws.send(JSON.stringify({ action: 'SUBSCRIBE', channel }));
        }
        pingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ action: 'PING', ts: Date.now() }));
          }
        }, 25000);
        if (onOpen) onOpen(msg);
        return;
      }
      if (msg.type === 'PONG') return;
      if (onMessage) onMessage(msg);
    } catch {
      // Ignore malformed frames
    }
  };

  ws.onclose = () => {
    if (pingTimer) clearInterval(pingTimer);
    if (onClose) onClose();
  };

  ws.onerror = () => ws.close();

  return ws;
}
