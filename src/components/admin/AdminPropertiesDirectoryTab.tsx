// AdminPropertiesDirectoryTab.tsx — Global Hotels Directory with instant Enable/Pause and Place Data Refresh
import { useState, useEffect, useCallback } from 'react';
import {
  Building2,
  Search,
  RefreshCw,
  Power,
  MapPin,
  Star,
  Loader2,
  CheckCircle2,
  PauseCircle,
  Sparkles,
} from 'lucide-react';
import { API_BASE, buildApiHeaders, parseApiError } from '@/config/api';

export interface AdminPropertyItem {
  property_id: string;
  name: string;
  city?: string;
  state?: string;
  zone_id?: string;
  address?: string;
  star_rating?: number;
  is_active: boolean;
  onboarding_status?: string;
  google_place_id?: string | null;
  rooms_available?: number;
}

interface AdminPropertiesDirectoryTabProps {
  adminToken: string;
  refreshSignal?: number;
  onNotify: (message: string, type?: 'success' | 'error' | 'info') => void;
  onCountChange?: (activeCount: number, totalCount: number) => void;
}

export default function AdminPropertiesDirectoryTab({
  adminToken,
  refreshSignal = 0,
  onNotify,
  onCountChange,
}: AdminPropertiesDirectoryTabProps) {
  const [properties, setProperties] = useState<AdminPropertyItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [zoneFilter, setZoneFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'true' | 'false'>('all');
  const [statusFilter, setStatusFilter] = useState('');

  // Action busy states
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshingPlaceId, setRefreshingPlaceId] = useState<string | null>(null);

  // Toggle confirmation dialog
  const [toggleTarget, setToggleTarget] = useState<{
    property: AdminPropertyItem;
    nextActive: boolean;
    reason: string;
  } | null>(null);

  const fetchProperties = useCallback(async () => {
    if (!adminToken) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (cityFilter.trim()) qs.set('city', cityFilter.trim());
      if (zoneFilter.trim()) qs.set('zone_id', zoneFilter.trim());
      if (activeFilter !== 'all') qs.set('is_active', activeFilter);
      if (statusFilter) qs.set('onboarding_status', statusFilter);

      const queryStr = qs.toString();
      const res = await fetch(
        `${API_BASE}/api/v1/admin/properties${queryStr ? `?${queryStr}` : ''}`,
        { headers: buildApiHeaders(adminToken) }
      );
      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Failed to load properties'));
      }
      const data = await res.json();
      const list: AdminPropertyItem[] =
        data.properties || data.items || (Array.isArray(data) ? data : []);
      setProperties(list);
      onCountChange?.(list.filter((p) => p.is_active).length, list.length);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load directory', 'error');
    } finally {
      setLoading(false);
    }
  }, [adminToken, search, cityFilter, zoneFilter, activeFilter, statusFilter, onNotify, onCountChange]);

  useEffect(() => {
    fetchProperties();
  }, [fetchProperties, refreshSignal]);

  const executeToggle = async () => {
    if (!toggleTarget) return;
    const { property, nextActive, reason } = toggleTarget;
    setBusyId(property.property_id);
    try {
      const res = await fetch(
        `${API_BASE}/api/v1/admin/properties/${encodeURIComponent(property.property_id)}/toggle`,
        {
          method: 'PATCH',
          headers: buildApiHeaders(adminToken),
          body: JSON.stringify({
            is_active: nextActive,
            reason: reason.trim() || (nextActive ? 'Activated by Super Admin' : 'Paused by Super Admin'),
          }),
        }
      );
      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Failed to update hotel status'));
      }
      setProperties((prev) => {
        const next = prev.map((p) =>
          p.property_id === property.property_id ? { ...p, is_active: nextActive } : p
        );
        onCountChange?.(next.filter((p) => p.is_active).length, next.length);
        return next;
      });
      onNotify(
        `${property.name} is now ${nextActive ? 'ACTIVE' : 'PAUSED'}`,
        nextActive ? 'success' : 'info'
      );
      setToggleTarget(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Toggle failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRefreshPlace = async (property: AdminPropertyItem) => {
    setRefreshingPlaceId(property.property_id);
    try {
      const res = await fetch(
        `${API_BASE}/api/v1/admin/properties/${encodeURIComponent(property.property_id)}/refresh-place`,
        {
          method: 'POST',
          headers: buildApiHeaders(adminToken),
        }
      );
      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Failed to refresh Google Place metadata'));
      }
      onNotify(`Refreshed Google Place data for ${property.name}`, 'success');
      fetchProperties();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Place refresh failed', 'error');
    } finally {
      setRefreshingPlaceId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="bg-white border border-[#E7E0D5] rounded-2xl p-4 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search hotel name or ID..."
              className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl pl-9 pr-3 py-2 text-xs text-[#1C1917] outline-none focus:border-[#C25E3A]"
            />
          </div>
          <input
            type="text"
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            placeholder="Filter by city..."
            className="bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2 text-xs text-[#1C1917] outline-none focus:border-[#C25E3A]"
          />
          <input
            type="text"
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            placeholder="Zone ID..."
            className="bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2 text-xs font-mono text-[#1C1917] outline-none focus:border-[#C25E3A]"
          />
          <select
            value={activeFilter}
            onChange={(e) => setActiveFilter(e.target.value as 'all' | 'true' | 'false')}
            className="bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2 text-xs text-[#1C1917] outline-none focus:border-[#C25E3A]"
          >
            <option value="all">All Statuses</option>
            <option value="true">Active Only</option>
            <option value="false">Paused Only</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 py-2 text-xs text-[#1C1917] outline-none focus:border-[#C25E3A]"
          >
            <option value="">All KYC States</option>
            <option value="VERIFIED_PARTNER">Verified Partner</option>
            <option value="KYC_VERIFIED">KYC Verified</option>
            <option value="PENDING_KYC">Pending KYC</option>
            <option value="REJECTED_KYC">Rejected</option>
          </select>
        </div>
      </div>

      {/* Directory Table */}
      <div className="bg-white border border-[#E7E0D5] rounded-2xl overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-[#E7E0D5] flex items-center justify-between bg-[#FAF7F2]/70">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#C25E3A]" />
            <h3 className="text-sm font-semibold text-[#1C1917]">
              Partner Hotels Directory ({properties.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={fetchProperties}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#E7E0D5] text-xs font-semibold text-[#57534E] hover:text-[#1C1917]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#C25E3A]' : ''}`} />
            Refresh
          </button>
        </div>

        {loading && properties.length === 0 ? (
          <div className="p-12 text-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#C25E3A] mx-auto" />
            <p className="text-xs text-[#57534E] mt-2">Loading properties directory...</p>
          </div>
        ) : properties.length === 0 ? (
          <div className="p-12 text-center text-[#57534E]">
            <Building2 className="w-10 h-10 text-[#A8A29E] mx-auto mb-2" />
            <p className="font-semibold text-[#1C1917] text-sm">No partner properties found</p>
            <p className="text-xs mt-1">
              Use the Global Discovery tab to search Google Places and onboard hotels anywhere.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF7F2] text-[#57534E] text-[10px] uppercase tracking-wider border-b border-[#E7E0D5]">
                <tr>
                  <th className="py-3 px-4">Property</th>
                  <th className="py-3 px-4">City / Zone</th>
                  <th className="py-3 px-4">KYC Status</th>
                  <th className="py-3 px-4">Live Status</th>
                  <th className="py-3 px-4 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EDE3]">
                {properties.map((prop) => (
                  <tr key={prop.property_id} className="hover:bg-[#FAF7F2]/60 transition">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#1C1917] flex items-center gap-2">
                        <span>{prop.name}</span>
                        {prop.star_rating !== undefined && prop.star_rating > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[#B45309] text-[11px] tabular-nums">
                            <Star className="w-3 h-3 fill-[#B45309]" />
                            {Number(prop.star_rating).toFixed(1)}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#78716C] font-mono mt-0.5">
                        {prop.property_id}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-[#1C1917] font-medium flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#C25E3A]" />
                        <span>{prop.city || '—'}</span>
                      </div>
                      {prop.zone_id && (
                        <span className="text-[10px] font-mono text-[#78716C]">{prop.zone_id}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-md bg-[#FAF7F2] border border-[#E7E0D5] text-[#57534E] font-mono text-[10px] font-semibold">
                        {prop.onboarding_status || 'VERIFIED_PARTNER'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {prop.is_active ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1F6F54]/10 border border-[#1F6F54]/20 text-[#1F6F54] text-[10px] font-semibold">
                          <CheckCircle2 className="w-3 h-3" /> ACTIVE
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-[#B45309] text-[10px] font-semibold">
                          <PauseCircle className="w-3 h-3" /> PAUSED
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {prop.google_place_id && (
                          <button
                            type="button"
                            disabled={refreshingPlaceId === prop.property_id}
                            onClick={() => handleRefreshPlace(prop)}
                            className="px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] text-[#1C1917] hover:border-[#C25E3A] text-[11px] font-semibold inline-flex items-center gap-1 transition disabled:opacity-50"
                            title="Refresh rating, photos, and metadata from Google Places"
                          >
                            <Sparkles
                              className={`w-3.5 h-3.5 text-[#C25E3A] ${
                                refreshingPlaceId === prop.property_id ? 'animate-spin' : ''
                              }`}
                            />
                            Refresh Place
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === prop.property_id}
                          onClick={() =>
                            setToggleTarget({
                              property: prop,
                              nextActive: !prop.is_active,
                              reason: !prop.is_active
                                ? 'Reactivated by Super Admin'
                                : 'Temporarily paused by Super Admin',
                            })
                          }
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1 transition ${
                            prop.is_active
                              ? 'bg-red-50 border border-red-200 text-red-700 hover:bg-red-100'
                              : 'bg-[#1F6F54] text-white hover:bg-[#175742]'
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                          {prop.is_active ? 'Pause' : 'Enable'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Toggle Reason Modal */}
      {toggleTarget && (
        <div className="fixed inset-0 z-50 bg-[#1C1917]/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E7E0D5] rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3 border-b border-[#E7E0D5] pb-3">
              <Power
                className={`w-5 h-5 ${
                  toggleTarget.nextActive ? 'text-[#1F6F54]' : 'text-red-600'
                }`}
              />
              <div>
                <h3 className="font-serif text-lg font-semibold text-[#1C1917]">
                  {toggleTarget.nextActive ? 'Enable Hotel Property' : 'Pause Hotel Property'}
                </h3>
                <p className="text-xs text-[#57534E]">{toggleTarget.property.name}</p>
              </div>
            </div>

            <p className="text-xs text-[#57534E] leading-relaxed">
              {toggleTarget.nextActive
                ? 'Enabling this hotel immediately includes it in nearby guest discovery and live reverse auctions, and notifies the front-desk console via WebSocket.'
                : 'Pausing this hotel immediately removes it from live discovery and alerts the front-desk console in real time.'}
            </p>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534E] mb-1">
                Audit Reason
              </label>
              <textarea
                rows={2}
                value={toggleTarget.reason}
                onChange={(e) =>
                  setToggleTarget({ ...toggleTarget, reason: e.target.value })
                }
                className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-2.5 text-xs text-[#1C1917] outline-none focus:border-[#C25E3A] resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E7E0D5]">
              <button
                type="button"
                onClick={() => setToggleTarget(null)}
                className="px-4 py-2 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] text-xs font-semibold text-[#57534E]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === toggleTarget.property.property_id}
                onClick={executeToggle}
                className={`px-4 py-2 rounded-xl text-xs font-semibold text-white transition ${
                  toggleTarget.nextActive
                    ? 'bg-[#1F6F54] hover:bg-[#175742]'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                Confirm {toggleTarget.nextActive ? 'Enable' : 'Pause'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
