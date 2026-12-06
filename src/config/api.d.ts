export const API_BASE: string;
export const WS_BASE: string;
export function createAuthenticatedSocket(opts: {
  token: string;
  channel: string;
  onOpen: () => void;
  onClose: () => void;
  onMessage: (msg: Record<string, unknown>) => void;
  onError: () => void;
}): WebSocket;
export function decodeJwtSub(token: string): string | null;
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number;
