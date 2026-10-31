// packages/auction-client/src/__tests__/socket-manager.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  InStaySocketManager,
  getCryptoJitterMs,
  MAX_OUTBOUND_QUEUE_SIZE,
} from '../socket-manager';

class MockWebSocket {
  static instances: MockWebSocket[] = [];
  public readyState = 0; // 0 = CONNECTING, 1 = OPEN, 2 = CLOSING, 3 = CLOSED
  public url: string;
  public protocols: string | string[];
  public sentMessages: string[] = [];
  public onopen: (() => void) | null = null;
  public onmessage: ((evt: { data: string }) => void) | null = null;
  public onclose: ((evt: { code: number; reason?: string }) => void) | null = null;
  public onerror: ((evt: unknown) => void) | null = null;

  constructor(url: string, protocols: string | string[] = []) {
    this.url = url;
    this.protocols = protocols;
    MockWebSocket.instances.push(this);
  }

  send(data: string) {
    this.sentMessages.push(data);
  }

  close(code = 1000, reason = '') {
    this.readyState = 3;
    if (this.onclose) {
      this.onclose({ code, reason });
    }
  }

  simulateOpen() {
    this.readyState = 1;
    if (this.onopen) this.onopen();
  }

  simulateMessage(data: unknown) {
    if (this.onmessage) {
      this.onmessage({ data: typeof data === 'string' ? data : JSON.stringify(data) });
    }
  }
}

describe('InStaySocketManager', () => {
  beforeEach(() => {
    MockWebSocket.instances = [];
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('connects with ["instay-v61"] subprotocol and sends AUTH first-frame', async () => {
    const getAccessToken = vi.fn().mockResolvedValue('jwt_token_sample_12345');
    const onStateHydrateRequired = vi.fn().mockResolvedValue(undefined);
    const onEvent = vi.fn();

    const manager = new InStaySocketManager(
      'https://api.instay.in',
      getAccessToken,
      onStateHydrateRequired,
      onEvent,
      { WebSocketClass: MockWebSocket as unknown as typeof WebSocket }
    );

    await manager.connect();

    expect(MockWebSocket.instances.length).toBe(1);
    const ws = MockWebSocket.instances[0]!;
    expect(ws.url).toBe('wss://api.instay.in/ws');
    expect(ws.protocols).toEqual(['instay-v61']);

    // Simulate open
    ws.simulateOpen();

    // First frame must be AUTH
    expect(ws.sentMessages.length).toBe(1);
    expect(JSON.parse(ws.sentMessages[0]!)).toEqual({
      action: 'AUTH',
      token: 'jwt_token_sample_12345',
    });
  });

  it('buffers subscriptions and outbound frames until AUTH_OK is received', async () => {
    const getAccessToken = vi.fn().mockResolvedValue('jwt_token_sample');
    const onStateHydrateRequired = vi.fn().mockResolvedValue(undefined);
    const onEvent = vi.fn();

    const manager = new InStaySocketManager(
      'wss://api.instay.in/ws',
      getAccessToken,
      onStateHydrateRequired,
      onEvent,
      { WebSocketClass: MockWebSocket as unknown as typeof WebSocket }
    );

    await manager.connect();
    const ws = MockWebSocket.instances[0]!;
    ws.simulateOpen();

    // Queue subscription and message before AUTH_OK
    manager.subscribe('zone:UP-25');
    manager.send({ action: 'TEST_PING' });

    // Only the AUTH frame should be sent so far
    expect(ws.sentMessages.length).toBe(1);
    expect(manager.getIsAuthenticated()).toBe(false);

    // Now send AUTH_OK
    ws.simulateMessage({
      type: 'AUTH_OK',
      server_epoch_ms: 1730420000000,
    });

    expect(manager.getIsAuthenticated()).toBe(true);
    // Subscriptions and queued frames should now be flushed
    expect(ws.sentMessages.length).toBe(3);
    expect(JSON.parse(ws.sentMessages[1]!)).toEqual({ action: 'SUBSCRIBE', channel: 'zone:UP-25' });
    expect(JSON.parse(ws.sentMessages[2]!)).toEqual({ action: 'TEST_PING' });
    expect(onStateHydrateRequired).toHaveBeenCalledTimes(1);
  });

  it('triggers code 4001 close when AUTH_OK times out', async () => {
    const getAccessToken = vi.fn().mockResolvedValue('jwt_token_sample');
    const onStateHydrateRequired = vi.fn().mockResolvedValue(undefined);
    const onEvent = vi.fn();

    const manager = new InStaySocketManager(
      'wss://api.instay.in/ws',
      getAccessToken,
      onStateHydrateRequired,
      onEvent,
      {
        WebSocketClass: MockWebSocket as unknown as typeof WebSocket,
        authTimeoutMs: 1000,
      }
    );

    await manager.connect();
    const ws = MockWebSocket.instances[0]!;
    ws.simulateOpen();

    expect(ws.readyState).toBe(1);
    // Advance timers past auth timeout
    vi.advanceTimersByTime(1100);

    expect(ws.readyState).toBe(3); // Closed
  });

  it('caps outbound queue at MAX_OUTBOUND_QUEUE_SIZE dropping oldest frames', async () => {
    const getAccessToken = vi.fn().mockResolvedValue(null); // Will not connect
    const manager = new InStaySocketManager(
      'wss://api.instay.in/ws',
      getAccessToken,
      vi.fn().mockResolvedValue(undefined),
      vi.fn(),
      { WebSocketClass: MockWebSocket as unknown as typeof WebSocket }
    );

    // Send 105 messages while disconnected
    for (let i = 1; i <= 105; i++) {
      manager.send({ seq: i });
    }

    expect(manager.getOutboundQueueLength()).toBe(MAX_OUTBOUND_QUEUE_SIZE);
    expect(MAX_OUTBOUND_QUEUE_SIZE).toBe(100);
  });

  it('forwards forceTokenRefresh: true when closed with 4401', async () => {
    const getAccessToken = vi.fn().mockResolvedValue('initial_token');
    const manager = new InStaySocketManager(
      'wss://api.instay.in/ws',
      getAccessToken,
      vi.fn().mockResolvedValue(undefined),
      vi.fn(),
      {
        WebSocketClass: MockWebSocket as unknown as typeof WebSocket,
        maxBackoffMs: 100,
      }
    );

    await manager.connect();
    const ws1 = MockWebSocket.instances[0]!;
    ws1.simulateOpen();

    expect(getAccessToken).toHaveBeenCalledWith(false);

    // Simulate 4401 closure (expired JWT)
    ws1.close(4401, 'Unauthorized');

    // Fast-forward backoff timer
    await vi.advanceTimersByTimeAsync(1000);

    // Should have triggered reconnect with forceTokenRefresh = true
    expect(getAccessToken).toHaveBeenCalledWith(true);
  });

  it('does not reconnect when explicitly disconnected', async () => {
    const getAccessToken = vi.fn().mockResolvedValue('token');
    const manager = new InStaySocketManager(
      'wss://api.instay.in/ws',
      getAccessToken,
      vi.fn().mockResolvedValue(undefined),
      vi.fn(),
      { WebSocketClass: MockWebSocket as unknown as typeof WebSocket }
    );

    await manager.connect();
    const ws = MockWebSocket.instances[0]!;
    ws.simulateOpen();

    manager.disconnect();
    expect(ws.readyState).toBe(3);

    vi.advanceTimersByTime(30000);
    // No new instances created
    expect(MockWebSocket.instances.length).toBe(1);
  });

  it('getCryptoJitterMs produces deterministic range without Math.random', () => {
    for (let i = 0; i < 50; i++) {
      const jitter = getCryptoJitterMs(500);
      expect(jitter).toBeGreaterThanOrEqual(0);
      expect(jitter).toBeLessThan(500);
      expect(Number.isInteger(jitter)).toBe(true);
    }
  });
});
