// packages/auction-client/src/http-client.ts
import { syncServerClock } from '@instay/shared-types/business-date';

export interface InStayHttpClientOptions {
  baseUrl: string;
  getAccessToken: (forceRefresh: boolean) => Promise<string | null>;
  getDeviceIntegrityToken?: () => Promise<string | null>;
  fetchImpl?: typeof fetch;
}

export class InStayHttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'InStayHttpError';
  }
}

export class InStayHttpClient {
  private refreshPromise: Promise<string | null> | null = null;
  private readonly fetchFn: typeof fetch;

  constructor(private readonly options: InStayHttpClientOptions) {
    this.fetchFn = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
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

  private async parseResponse<T>(res: Response): Promise<T> {
    if (!res.ok) {
      let errorCode = `HTTP_${res.status}`;
      let errorMessage = res.statusText || 'Request failed';
      try {
        const errBody = (await res.json()) as Record<string, unknown>;
        if (typeof errBody.code === 'string') errorCode = errBody.code;
        if (typeof errBody.detail === 'string') errorMessage = errBody.detail;
      } catch {
        // Fallback to status text
      }
      throw new InStayHttpError(res.status, errorCode, errorMessage);
    }
    return (await res.json()) as T;
  }
}
