// packages/auction-client/src/http-client.ts
import { syncServerClock } from '@instay/shared-types/business-date';

export const DEFAULT_APP_VERSION = '7.0.0';

export interface InStayHttpClientOptions {
  baseUrl: string;
  getAccessToken: (forceRefresh: boolean) => Promise<string | null>;
  getDeviceIntegrityToken?: () => Promise<string | null>;
  appVersion?: string;
  fetchImpl?: typeof fetch;
}

export function deriveWebSocketBaseUrl(apiBaseUrl: string): string {
  const trimmed = apiBaseUrl.trim().replace(/\/+$/, '');
  if (trimmed.startsWith('https://')) {
    return `wss://${trimmed.slice(8)}`;
  }
  if (trimmed.startsWith('http://')) {
    return `ws://${trimmed.slice(7)}`;
  }
  if (trimmed.startsWith('wss://') || trimmed.startsWith('ws://')) {
    return trimmed;
  }
  return `ws://${trimmed}`;
}

export class InStayHttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'InStayHttpError';
  }
}

export class InStayHttpClient {
  private refreshPromise: Promise<string | null> | null = null;
  private readonly fetchFn: typeof fetch;
  private readonly appVersion: string;

  constructor(private readonly options: InStayHttpClientOptions) {
    this.fetchFn = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.appVersion = options.appVersion ?? DEFAULT_APP_VERSION;
  }

  public async request<T>(
    path: string,
    init: RequestInit & { requireIntegrity?: boolean } = {}
  ): Promise<T> {
    const response = await this.executeFetch(path, init, false);
    if (response.status === 401) {
      // Single-flight token refresh and retry once
      const retryResponse = await this.executeFetch(path, init, true);
      return this.parseResponse<T>(retryResponse);
    }
    return this.parseResponse<T>(response);
  }

  public async requestText(
    path: string,
    init: RequestInit & { requireIntegrity?: boolean } = {}
  ): Promise<{ text: string; contentType: string; filename?: string }> {
    let response = await this.executeFetch(path, init, false);
    if (response.status === 401) {
      response = await this.executeFetch(path, init, true);
    }
    if (!response.ok) {
      await this.throwParsedError(response);
    }
    const text = await response.text();
    const contentType = response.headers.get('content-type') ?? 'text/plain';
    const disposition = response.headers.get('content-disposition') ?? '';
    const match = /filename="?([^";]+)"?/i.exec(disposition);
    return {
      text,
      contentType,
      filename: match?.[1],
    };
  }

  private async executeFetch(
    path: string,
    init: RequestInit & { requireIntegrity?: boolean },
    forceRefresh: boolean
  ): Promise<Response> {
    let token: string | null = null;
    if (forceRefresh) {
      if (!this.refreshPromise) {
        this.refreshPromise = this.options.getAccessToken(true).finally(() => {
          this.refreshPromise = null;
        });
      }
      token = await this.refreshPromise;
    } else {
      token = await this.options.getAccessToken(false);
    }

    const headers = new Headers(init.headers);
    if (!headers.has('Content-Type') && init.body) {
      headers.set('Content-Type', 'application/json');
    }
    if (!headers.has('X-App-Version')) {
      headers.set('X-App-Version', this.appVersion);
    }
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    if (init.requireIntegrity && this.options.getDeviceIntegrityToken) {
      const integrityToken = await this.options.getDeviceIntegrityToken();
      if (integrityToken) {
        headers.set('X-Device-Integrity-Token', integrityToken);
      }
    }

    const cleanBaseUrl = this.options.baseUrl.replace(/\/+$/, '');
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const res = await this.fetchFn(`${cleanBaseUrl}${cleanPath}`, {
      ...init,
      headers,
    });

    // Synchronize client clock offset whenever X-Server-Epoch-Ms header is present
    const serverEpochHeader = res.headers.get('x-server-epoch-ms');
    if (serverEpochHeader) {
      const parsedEpoch = Number(serverEpochHeader);
      if (Number.isSafeInteger(parsedEpoch) && parsedEpoch > 0) {
        syncServerClock(parsedEpoch);
      }
    }

    return res;
  }

  private async throwParsedError(res: Response): Promise<never> {
    let errorCode = res.status === 429 ? 'RATE_LIMIT_EXCEEDED' : `HTTP_${res.status}`;
    let errorMessage =
      res.status === 429
        ? 'Too many requests or API quota reached. Please wait a moment and try again.'
        : res.statusText || 'Request failed';

    const retryAfterRaw = res.headers.get('retry-after');
    const parsedRetry = retryAfterRaw ? Number(retryAfterRaw) : undefined;
    const retryAfterSeconds =
      typeof parsedRetry === 'number' && Number.isFinite(parsedRetry) && parsedRetry > 0
        ? Math.ceil(parsedRetry)
        : undefined;

    try {
      const errBody = (await res.json()) as Record<string, unknown>;
      if (typeof errBody.code === 'string') errorCode = errBody.code;
      if (typeof errBody.detail === 'string' && errBody.detail.trim().length > 0) {
        errorMessage = errBody.detail;
      } else if (typeof errBody.message === 'string' && errBody.message.trim().length > 0) {
        errorMessage = errBody.message;
      }
    } catch {
      // Fallback to status text
    }

    throw new InStayHttpError(res.status, errorCode, errorMessage, retryAfterSeconds);
  }

  private async parseResponse<T>(res: Response): Promise<T> {
    if (!res.ok) {
      await this.throwParsedError(res);
    }
    if (res.status === 204) {
      return undefined as T;
    }
    return (await res.json()) as T;
  }
}
