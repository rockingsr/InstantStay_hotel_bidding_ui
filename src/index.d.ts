// Root-level type declarations — required for TypeScript 7 bundler resolution
declare module 'qrcode' {
  function toDataURL(text: string, opts?: Record<string, unknown>): Promise<string>;
  const qrcode: typeof toDataURL & { toDataURL: typeof toDataURL };
  export default qrcode;
  export { toDataURL };
}

// Physical-path declarations for .js/.jsx files
declare module './utils/haptics.js' {
  export function triggerHaptic(type: string): void;
}
declare module './config/api.js' {
  export const API_BASE: string;
  export const WS_BASE: string;
  export function createAuthenticatedSocket(opts: {
    token: string;
    channel: string;
    onOpen: () => void;
    onClose: () => void;
    onMessage: (msg: Record<string, unknown>) => void;
    onError?: () => void;
  }): WebSocket;
  export function decodeJwtSub(token: string): string | null;
  export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number;
}
declare module './components/guest/H3_ZONES.js' {
  export const H3_ZONES: { id: string; name: string; lat: number; lng: number; recBid: number; hotelsCount: number }[];
}
declare module '@/components/BareillyInteractiveMap' {
  import type { ComponentType } from 'react';
  const BareillyInteractiveMap: ComponentType<Record<string, unknown>>;
  export default BareillyInteractiveMap;
}
declare module '@/components/usePartnerAppLogic' {
  export function usePartnerAppLogic(): Record<string, any>;
}
declare module '@/components/PartnerOperationalStrip' {
  import type { ComponentType } from 'react';
  const PartnerOperationalStrip: ComponentType<Record<string, unknown>>;
  export default PartnerOperationalStrip;
}
declare module '@/components/PartnerOrderBook' {
  import type { ComponentType } from 'react';
  const PartnerOrderBook: ComponentType<Record<string, unknown>>;
  export default PartnerOrderBook;
}
declare module '@/components/PartnerRightColumn' {
  import type { ComponentType } from 'react';
  const PartnerRightColumn: ComponentType<Record<string, unknown>>;
  export default PartnerRightColumn;
}
declare module '@/components/PartnerPinModal' {
  import type { ComponentType } from 'react';
  const PartnerPinModal: ComponentType<Record<string, unknown>>;
  export default PartnerPinModal;
}
declare module './components/GuestApp.tsx' {}
declare module './components/PartnerConsole.tsx' {}
declare module './components/LaunchHub.tsx' {}

declare module '*.css' {
  const content: Record<string, string>;
  export default content;
}
// Explicit side-effect CSS declarations (TS7 bundler mode)
declare module './index.css' {
  const content: Record<string, string>;
  export default content;
}

interface RazorpayOptions {
  key: string;
  amount: string | number;
  name: string;
  description: string;
  image?: string;
  order_id?: string;
  handler: (response: Record<string, unknown>) => void;
  prefill?: { name?: string; email?: string; contact?: string };
  notes?: Record<string, string>;
  theme?: { color: string };
  modal?: { ondismiss: () => void };
}

declare global {
  interface Window {
    Razorpay: {
      open: (opts: RazorpayOptions) => void;
    };
  }
}

export {};
