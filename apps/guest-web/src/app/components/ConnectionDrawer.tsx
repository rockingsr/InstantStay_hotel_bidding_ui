import { useState } from 'react';
import { X, RefreshCw, RotateCcw, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  createRoleHttpClient,
  formatApiError,
  getDefaultApiBaseUrl,
  getDerivedWsBaseUrl,
  resetConfiguredApiBaseUrl,
  setConfiguredApiBaseUrl,
} from '../config';
import { probeOpenApiSchema } from '../api/v7-client';
import type { OpenApiProbeResult } from '../api/types';

interface ConnectionDrawerProps {
  open: boolean;
  apiBaseUrl: string;
  onApiBaseUrlChange: (nextUrl: string) => void;
  onClose: () => void;
}

export function ConnectionDrawer({
  open,
  apiBaseUrl,
  onApiBaseUrlChange,
  onClose,
}: ConnectionDrawerProps) {
  const [draftUrl, setDraftUrl] = useState(apiBaseUrl);
  const [probing, setProbing] = useState(false);
  const [probeResult, setProbeResult] = useState<OpenApiProbeResult | null>(null);
  const [probeError, setProbeError] = useState<string | null>(null);

  if (!open) return null;

  const derivedWs = getDerivedWsBaseUrl(draftUrl || apiBaseUrl);

  const handleSave = () => {
    const saved = setConfiguredApiBaseUrl(draftUrl);
    setDraftUrl(saved);
    onApiBaseUrlChange(saved);
    setProbeResult(null);
    setProbeError(null);
  };

  const handleReset = () => {
    const fallback = resetConfiguredApiBaseUrl();
    setDraftUrl(fallback);
    onApiBaseUrlChange(fallback);
    setProbeResult(null);
    setProbeError(null);
  };

  const handleProbeOpenApi = async () => {
    const targetUrl = setConfiguredApiBaseUrl(draftUrl);
    onApiBaseUrlChange(targetUrl);
    setProbing(true);
    setProbeError(null);
    try {
      const client = createRoleHttpClient(targetUrl, () => null);
      const result = await probeOpenApiSchema(client);
      setProbeResult(result);
    } catch (err) {
      setProbeResult(null);
      setProbeError(formatApiError(err));
    } finally {
      setProbing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#1C1917]/35 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Backend Connection Settings"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#E4D9C9] bg-[#FAF7F2] text-[#1C1917]">
        <div className="flex items-center justify-between border-b border-[#E4D9C9] px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-[#1C1917]">Backend Connection</h2>
            <p className="text-xs text-[#78716C]">InStay Production Core Engine v7.0.0</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#57534E] hover:bg-[#F3EDE3] hover:text-[#1C1917]"
            aria-label="Close connection settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          <div className="space-y-2">
            <label htmlFor="api-base-url" className="block text-sm font-medium text-[#1C1917]">
              API Base URL
            </label>
            <input
              id="api-base-url"
              type="url"
              value={draftUrl}
              onChange={(e) => setDraftUrl(e.target.value)}
              placeholder={getDefaultApiBaseUrl()}
              className="w-full rounded-xl border border-[#E4D9C9] bg-white px-3.5 py-2.5 font-mono-tabular text-sm text-[#1C1917] focus:border-[#B85032] focus:outline-none"
            />
            <p className="text-xs text-[#78716C]">
              Default from <code className="font-mono-tabular">VITE_API_BASE_URL</code>:{' '}
              <span className="font-mono-tabular text-[#57534E]">{getDefaultApiBaseUrl()}</span>
            </p>
          </div>

          <div className="rounded-xl border border-[#E4D9C9] bg-[#F3EDE3] p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#57534E]">Derived WebSocket Base</span>
              <span className="font-mono-tabular font-medium text-[#1C1917] truncate max-w-[210px]">
                {derivedWs}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#57534E]">Client Version Header</span>
              <span className="font-mono-tabular text-[#1C1917]">X-App-Version: 7.0.0</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#57534E]">OpenAPI Contract</span>
              <span className="font-mono-tabular text-[#1C1917]">GET /openapi.json</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSave}
              className="flex-1 min-h-[44px] rounded-xl bg-[#B85032] px-4 py-2 text-sm font-medium text-white hover:bg-[#9A3F24] transition-colors whitespace-nowrap"
            >
              Apply Endpoint
            </button>
            <button
              type="button"
              onClick={handleProbeOpenApi}
              disabled={probing}
              className="flex items-center justify-center gap-2 min-h-[44px] rounded-xl border border-[#E4D9C9] bg-white px-4 py-2 text-sm font-medium text-[#1C1917] hover:bg-[#F3EDE3] disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw className={`h-4 w-4 ${probing ? 'animate-spin' : ''}`} />
              Test /openapi.json
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="flex items-center justify-center gap-1.5 min-h-[44px] rounded-xl border border-[#E4D9C9] bg-white px-3 py-2 text-sm text-[#57534E] hover:bg-[#F3EDE3]"
              title="Reset to default VITE_API_BASE_URL"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          {probeResult && (
            <div className="rounded-xl border border-[#15803D]/30 bg-[#15803D]/5 p-4 text-sm space-y-1">
              <div className="flex items-center gap-2 font-medium text-[#15803D]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Connected to {probeResult.title ?? 'InStay Core Engine'}</span>
              </div>
              <p className="text-xs text-[#57534E] font-mono-tabular">
                OpenAPI {probeResult.version ?? '7.0.0'} · {probeResult.endpointCount} paths discovered
              </p>
            </div>
          )}

          {probeError && (
            <div className="rounded-xl border border-[#B91C1C]/30 bg-[#B91C1C]/5 p-4 text-sm space-y-1">
              <div className="flex items-center gap-2 font-medium text-[#B91C1C]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>Connection check failed</span>
              </div>
              <p className="text-xs text-[#57534E]">{probeError}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
