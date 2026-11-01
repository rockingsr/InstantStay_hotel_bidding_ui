// packages/auction-client/src/__tests__/http-client.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { InStayHttpClient, InStayHttpError } from '../http-client';
import { nowServerMs } from '@instay/shared-types/business-date';

describe('InStayHttpClient', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('synchronizes server clock when x-server-epoch-ms header is present', async () => {
    const mockServerEpoch = 1800000000000;
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: 'ok' }), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'x-server-epoch-ms': String(mockServerEpoch),
        },
      })
    );

    const client = new InStayHttpClient({
      baseUrl: 'https://api.instay.in',
      getAccessToken: vi.fn().mockResolvedValue('token_123'),
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const data = await client.request<{ status: string }>('/api/v1/health');
    expect(data).toEqual({ status: 'ok' });
    // Verify server clock synchronization
    expect(Math.abs(nowServerMs() - mockServerEpoch)).toBeLessThan(100);
  });

  it('performs single-flight 401 refresh and retries successfully', async () => {
    let callCount = 0;
    const mockFetch = vi.fn().mockImplementation(async (url: string, init: RequestInit) => {
      callCount++;
      const auth = (init.headers as Headers).get('Authorization');
      if (auth === 'Bearer expired_token') {
        return new Response(JSON.stringify({ detail: 'Token expired' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ data: 'success_with_refreshed_token' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const getAccessToken = vi.fn().mockImplementation(async (forceRefresh: boolean) => {
      if (forceRefresh) {
        return 'fresh_token_456';
      }
      return 'expired_token';
    });

    const client = new InStayHttpClient({
      baseUrl: 'https://api.instay.in',
      getAccessToken,
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const result = await client.request<{ data: string }>('/api/v1/auctions/active');
    expect(result.data).toBe('success_with_refreshed_token');
    expect(getAccessToken).toHaveBeenCalledWith(false);
    expect(getAccessToken).toHaveBeenCalledWith(true);
    expect(callCount).toBe(2);
  });

  it('deduplicates concurrent 401 token refresh calls (single-flight)', async () => {
    let refreshCalls = 0;
    const getAccessToken = vi.fn().mockImplementation(async (forceRefresh: boolean) => {
      if (forceRefresh) {
        refreshCalls++;
        await new Promise((resolve) => setTimeout(resolve, 50));
        return 'single_fresh_token';
      }
      return 'expired_token';
    });

    const mockFetch = vi.fn().mockImplementation(async (url: string, init: RequestInit) => {
      const auth = (init.headers as Headers).get('Authorization');
      if (auth === 'Bearer expired_token') {
        return new Response(JSON.stringify({ detail: 'Token expired' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ result: 'ok' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const client = new InStayHttpClient({
      baseUrl: 'https://api.instay.in',
      getAccessToken,
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    // Fire 3 concurrent requests simultaneously
    const [res1, res2, res3] = await Promise.all([
      client.request<{ result: string }>('/api/v1/test1'),
      client.request<{ result: string }>('/api/v1/test2'),
      client.request<{ result: string }>('/api/v1/test3'),
    ]);

    expect(res1.result).toBe('ok');
    expect(res2.result).toBe('ok');
    expect(res3.result).toBe('ok');
    // Only 1 forced refresh occurred despite 3 concurrent 401s
    expect(refreshCalls).toBe(1);
  });

  it('injects X-Device-Integrity-Token when requireIntegrity is set', async () => {
    let capturedHeaders: Headers | null = null;
    const mockFetch = vi.fn().mockImplementation(async (url: string, init: RequestInit) => {
      capturedHeaders = init.headers as Headers;
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const client = new InStayHttpClient({
      baseUrl: 'https://api.instay.in',
      getAccessToken: vi.fn().mockResolvedValue('token'),
      getDeviceIntegrityToken: vi.fn().mockResolvedValue('hardware_integrity_attestation_jwt'),
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    await client.request('/api/v1/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ phone: '+919999900001' }),
      requireIntegrity: true,
    });

    expect(capturedHeaders).not.toBeNull();
    expect(capturedHeaders!.get('X-Device-Integrity-Token')).toBe(
      'hardware_integrity_attestation_jwt'
    );
  });

  it('throws InStayHttpError with status, code, and message on failure', async () => {
    const mockFetch = vi.fn().mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            code: 'BID_OUT_OF_BOUNDS',
            detail: 'Bid 100000 paise is below minimum 120000 paise',
          }),
          {
            status: 400,
            statusText: 'Bad Request',
            headers: { 'Content-Type': 'application/json' },
          }
        )
    );

    const client = new InStayHttpClient({
      baseUrl: 'https://api.instay.in',
      getAccessToken: vi.fn().mockResolvedValue('token'),
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    await expect(client.request('/api/v1/auctions/broadcast')).rejects.toThrow(InStayHttpError);

    try {
      await client.request('/api/v1/auctions/broadcast');
    } catch (err) {
      const httpErr = err as InStayHttpError;
      expect(httpErr.status).toBe(400);
      expect(httpErr.code).toBe('BID_OUT_OF_BOUNDS');
      expect(httpErr.message).toBe('Bid 100000 paise is below minimum 120000 paise');
    }
  });
});
