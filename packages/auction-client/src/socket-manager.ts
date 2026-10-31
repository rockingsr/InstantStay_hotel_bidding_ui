// packages/auction-client/src/socket-manager.ts
import { syncServerClock } from '@instay/shared-types/business-date';

export type ChannelSubscription =
  | `guest:${string}`
  | `hotel:${string}`
  | `zone:${string}`
  | 'admin:control';

export const MAX_OUTBOUND_QUEUE_SIZE = 100;

export interface SocketManagerOptions {
  WebSocketClass?: typeof WebSocket;
  authTimeoutMs?: number;
  heartbeatIntervalMs?: number;
  pongTimeoutMs?: number;
  maxBackoffMs?: number;
}

export function getCryptoJitterMs(maxMs: number): number {
  if (maxMs <= 0) return 0;
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const array = new Uint32Array(1);
    globalThis.crypto.getRandomValues(array);
    const val = array[0] ?? 0;
    return val % maxMs;
  }
  return ((Date.now() * 1664525 + 1013904223) >>> 0) % maxMs;
}

export class InStaySocketManager {
  private ws: WebSocket | null = null;
  private isAuthenticated = false;
  private reconnectAttempts = 0;
  private authTimeout: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private pongTimeout: ReturnType<typeof setTimeout> | null = null;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  private outboundQueue: string[] = [];
  private subscriptions = new Set<ChannelSubscription>();
  private isExplicitlyClosed = false;

  constructor(
    private readonly baseUrl: string,
    private readonly getAccessToken: (forceRefresh: boolean) => Promise<string | null>,
    private readonly onStateHydrateRequired: () => Promise<void>,
    private readonly onEvent: (event: { type: string; payload?: unknown }) => void,
    private readonly options: SocketManagerOptions = {}
  ) {}

  public subscribe(channel: ChannelSubscription): void {
    this.subscriptions.add(channel);
    if (this.ws?.readyState === WebSocket.OPEN && this.isAuthenticated) {
      this.ws.send(JSON.stringify({ action: 'SUBSCRIBE', channel }));
    }
  }

  public unsubscribe(channel: ChannelSubscription): void {
    this.subscriptions.delete(channel);
    if (this.ws?.readyState === WebSocket.OPEN && this.isAuthenticated) {
      this.ws.send(JSON.stringify({ action: 'UNSUBSCRIBE', channel }));
    }
  }

  public send(payload: Record<string, unknown>): void {
    const serialized = JSON.stringify(payload);
    if (this.ws?.readyState === WebSocket.OPEN && this.isAuthenticated) {
      this.ws.send(serialized);
    } else {
      if (this.outboundQueue.length >= MAX_OUTBOUND_QUEUE_SIZE) {
        this.outboundQueue.shift(); // Drop oldest frame to ensure constant bounded memory
      }
      this.outboundQueue.push(serialized);
    }
  }

  private normalizeUrl(): string {
    let url = this.baseUrl.trim();
    if (url.startsWith('http://')) {
      url = 'ws://' + url.slice(7);
    } else if (url.startsWith('https://')) {
      url = 'wss://' + url.slice(8);
    }
    url = url.replace(/\/+$/, '');
    if (!url.endsWith('/ws')) {
      url += '/ws';
    }
    return url;
  }

  public async connect(forceTokenRefresh = false): Promise<void> {
    if (
      this.ws?.readyState === WebSocket.OPEN ||
      this.ws?.readyState === WebSocket.CONNECTING
    ) {
      return;
    }
    this.isExplicitlyClosed = false;
    this.isAuthenticated = false;

    const token = await this.getAccessToken(forceTokenRefresh);
    if (!token) {
      this.scheduleReconnect(true);
      return;
    }

    const WS = this.options.WebSocketClass ?? globalThis.WebSocket;
    if (!WS) {
      throw new Error('WebSocket implementation not available');
    }

    this.ws = new WS(this.normalizeUrl(), ['instay-v61']);

    this.ws.onopen = () => {
      this.ws?.send(JSON.stringify({ action: 'AUTH', token }));
      // Guard against half-open unauthenticated deadlock if AUTH_OK never arrives
      if (this.authTimeout) {
        clearTimeout(this.authTimeout);
      }
      const timeoutMs = this.options.authTimeoutMs ?? 5000;
      this.authTimeout = setTimeout(() => {
        if (!this.isAuthenticated) {
          this.ws?.close(4001, 'AUTH_OK handshake timeout');
        }
      }, timeoutMs);
    };

    this.ws.onmessage = async (evt: MessageEvent | { data: string }) => {
      try {
        const rawData = typeof evt.data === 'string' ? evt.data : evt.data.toString();
        const data = JSON.parse(rawData);

        if (data.type === 'AUTH_OK') {
          if (this.authTimeout) {
            clearTimeout(this.authTimeout);
            this.authTimeout = null;
          }
          this.isAuthenticated = true;
          this.reconnectAttempts = 0;
          if (typeof data.server_epoch_ms === 'number') {
            syncServerClock(data.server_epoch_ms);
          }
          this.startHeartbeat();

          for (const sub of this.subscriptions) {
            this.ws?.send(JSON.stringify({ action: 'SUBSCRIBE', channel: sub }));
          }

          while (this.outboundQueue.length > 0) {
            const msg = this.outboundQueue.shift();
            if (msg) this.ws?.send(msg);
          }

          await this.onStateHydrateRequired();
          return;
        }

        if (data.type === 'PONG') {
          if (this.pongTimeout) {
            clearTimeout(this.pongTimeout);
            this.pongTimeout = null;
          }
          return;
        }

        this.onEvent(data);
      } catch {
        // Ignore malformed JSON frames safely
      }
    };

    this.ws.onclose = (evt: CloseEvent | { code: number; reason?: string }) => {
      this.isAuthenticated = false;
      this.stopHeartbeat();
      if (this.isExplicitlyClosed) return;
      this.scheduleReconnect(evt.code === 4401);
    };

    this.ws.onerror = () => {
      // Reconnection handled via onclose
    };
  }

  public disconnect(): void {
    this.isExplicitlyClosed = true;
    this.isAuthenticated = false;
    this.stopHeartbeat();
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    if (this.ws) {
      try {
        this.ws.close(1000, 'Client initiated disconnect');
      } catch {
        // Safe ignore
      }
      this.ws = null;
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    const intervalMs = this.options.heartbeatIntervalMs ?? 30_000;
    const pongTimeoutMs = this.options.pongTimeoutMs ?? 5000;

    this.heartbeatTimer = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN && this.isAuthenticated) {
        this.ws.send(JSON.stringify({ action: 'PING', ts: Date.now() }));
        this.pongTimeout = setTimeout(() => {
          this.ws?.close(4000, 'Heartbeat zombie timeout');
        }, pongTimeoutMs);
      }
    }, intervalMs);
  }

  private stopHeartbeat(): void {
    if (this.authTimeout) {
      clearTimeout(this.authTimeout);
      this.authTimeout = null;
    }
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.pongTimeout) {
      clearTimeout(this.pongTimeout);
      this.pongTimeout = null;
    }
  }

  private scheduleReconnect(forceTokenRefresh: boolean): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    const maxBackoff = this.options.maxBackoffMs ?? 15_000;
    const baseDelay = Math.min(maxBackoff, 1000 * Math.pow(2, this.reconnectAttempts));
    const jitter = getCryptoJitterMs(500);
    this.reconnectAttempts++;
    this.reconnectTimeout = setTimeout(() => {
      void this.connect(forceTokenRefresh);
    }, baseDelay + jitter);
  }

  public getIsAuthenticated(): boolean {
    return this.isAuthenticated;
  }

  public getReadyState(): number {
    return this.ws ? this.ws.readyState : (WebSocket.CLOSED ?? 3);
  }

  public getOutboundQueueLength(): number {
    return this.outboundQueue.length;
  }

  public getSubscriptions(): ReadonlySet<ChannelSubscription> {
    return this.subscriptions;
  }
}
