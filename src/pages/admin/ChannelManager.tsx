// ChannelManager.tsx — OTA Channel Manager & iCal Configuration Page

import { useState, useEffect, useCallback } from 'react';
import {
  Link2, Trash2, RefreshCw, Plus, CheckCircle2, AlertTriangle,
  ExternalLink, X, Globe, Loader2
} from 'lucide-react';
import { API_BASE } from '@/config/api';
import * as ota from '@/services/ota';
import type { IcalFeed, IcalSyncResult, ChannelManagerWebhook, AvailabilityConflict } from '@/services/ota';

interface ChannelManagerProps {
  token: string;
  propertyId?: string;
}

export default function ChannelManager({ token, propertyId }: ChannelManagerProps) {
  const [feeds, setFeeds] = useState<IcalFeed[]>([]);
  const [conflicts, setConflicts] = useState<AvailabilityConflict[]>([]);
  const [webhooks, setWebhooks] = useState<ChannelManagerWebhook[]>([]);
  const [loading, setLoading] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [syncingFeed, setSyncingFeed] = useState<string | null>(null);
  const [syncResult, setSyncResult] = useState<IcalSyncResult | null>(null);
  const [newFeed, setNewFeed] = useState({
    url: '',
    channel: 'booking_com',
    interval: '15',
  });

  const headers = token
    ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
    : { 'Content-Type': 'application/json' };

  const fetchData = useCallback(async () => {
    if (!propertyId) return;
    setLoading(true);
    try {
      const [feedsData, conflictsData, webhooksData] = await Promise.all([
        ota.listIcalFeeds(propertyId),
        ota.detectConflicts(propertyId),
        ota.listWebhooks(propertyId),
      ]);
      setFeeds(feedsData);
      setConflicts(conflictsData);
      setWebhooks(webhooksData);
    } catch {
      // Silently handle fetch errors
    } finally {
      setLoading(false);
    }
  }, [propertyId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleAddFeed = async () => {
    if (!propertyId || !newFeed.url.trim()) return;
    try {
      const feed = await ota.addIcalFeed(
        propertyId,
        newFeed.url.trim(),
        newFeed.channel,
        parseInt(newFeed.interval) || 15
      );
      setFeeds(prev => [...prev, feed]);
      setShowAddForm(false);
      setNewFeed({ url: '', channel: 'booking_com', interval: '15' });
    } catch {
      // Error toast would show here
    }
  };

  const handleRemoveFeed = async (feedId: string) => {
    try {
      await ota.removeIcalFeed(feedId);
      setFeeds(prev => prev.filter(f => f.feed_id !== feedId));
    } catch {
      // Error toast would show here
    }
  };

  const handleToggleFeed = async (feedId: string, enabled: boolean) => {
    try {
      await ota.toggleIcalFeed(feedId, enabled);
      setFeeds(prev => prev.map(f => f.feed_id === feedId ? { ...f, enabled } : f));
    } catch {
      // Error toast would show here
    }
  };

  const handleSyncFeed = async (feedId: string) => {
    setSyncingFeed(feedId);
    try {
      const result = await ota.syncIcalFeed(feedId);
      setSyncResult(result);
      if (result.last_sync) {
        setFeeds(prev => prev.map(f => f.feed_id === feedId ? { ...f, last_sync: result.last_sync } : f));
      }
    } catch {
      setSyncResult({ feed_id: feedId, status: 'error', bookings_imported: 0, cancellations: 0, errors: ['Sync failed'], last_sync: '' });
    } finally {
      setSyncingFeed(null);
    }
  };

  const handleResolveConflict = async (conflictId: string, resolution: 'override' | 'cancel' | 'merge') => {
    try {
      await ota.resolveConflict(conflictId, resolution);
      setConflicts(prev => prev.filter(c => c.conflict_id !== conflictId));
    } catch {
      // Error toast
    }
  };

  const channelName = (channel: string): string => {
    const map: Record<string, string> = {
      booking_com: 'Booking.com',
      make_my_trip: 'MakeMyTrip',
      agoda: 'Agoda',
      expedia: 'Expedia',
      oyo: 'OYO',
      goibibo: 'Goibibo',
      yatra: 'Yatra',
      ibibo: 'Ibibo',
    };
    return map[channel] || channel;
  };

  const unresolvedCount = conflicts.filter(c => !c.resolved).length;

  /* ── Add Feed Form ─────────────────────────────────────────────────────── */

  if (showAddForm) {
    return (
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#a3e635]" />
            Add Channel Manager Feed
          </h3>
          <button onClick={() => setShowAddForm(false)} className="text-zinc-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
              Channel Manager
            </label>
            <select
              value={newFeed.channel}
              onChange={(e) => setNewFeed({ ...newFeed, channel: e.target.value })}
              className="w-full bg-black/80 border border-zinc-700 rounded-xl p-2.5 text-white outline-none focus:ring-1 focus:ring-[#a3e635] text-xs"
            >
              <option value="booking_com">Booking.com</option>
              <option value="make_my_trip">MakeMyTrip</option>
              <option value="agoda">Agoda</option>
              <option value="expedia">Expedia</option>
              <option value="oyo">OYO</option>
              <option value="goibibo">Goibibo</option>
              <option value="yatra">Yatra</option>
              <option value="ibibo">Ibibo</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
              iCal URL
            </label>
            <input
              type="url"
              value={newFeed.url}
              onChange={(e) => setNewFeed({ ...newFeed, url: e.target.value })}
              placeholder="https://api.booking.com/ical/..."
              className="w-full bg-black/80 border border-zinc-700 rounded-xl p-2.5 text-white outline-none focus:ring-1 focus:ring-[#a3e635] text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
              Sync Interval (minutes)
            </label>
            <select
              value={newFeed.interval}
              onChange={(e) => setNewFeed({ ...newFeed, interval: e.target.value })}
              className="w-full bg-black/80 border border-zinc-700 rounded-xl p-2.5 text-white outline-none focus:ring-1 focus:ring-[#a3e635] text-xs"
            >
              <option value="5">5 minutes</option>
              <option value="15">15 minutes</option>
              <option value="30">30 minutes</option>
              <option value="60">1 hour</option>
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
            >
              Cancel
            </button>
            <button
              onClick={handleAddFeed}
              disabled={!newFeed.url.trim()}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                newFeed.url.trim()
                  ? 'bg-[#a3e635] text-black hover:bg-lime-300 shadow active:scale-95'
                  : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
              }`}
            >
              Add Feed
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ── Main Render ───────────────────────────────────────────────────────── */

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Globe className="w-5 h-5 text-sky-400" />
            Channel Manager & iCal Sync
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            Manage OTA calendar feeds, detect overbooking conflicts, and sync availability
          </p>
        </div>
        <button
          onClick={() => setShowAddForm(true)}
          className="bg-sky-500 hover:bg-sky-400 text-black font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 transition-all active:scale-95"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Feed
        </button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono text-xs">
        <div className="bg-zinc-900 border border-zinc-800 p-3 rounded-2xl">
          <span className="text-[10px] text-zinc-400 block uppercase">Active Feeds</span>
          <div className="text-lg font-bold text-[#a3e635] mt-1">{feeds.filter(f => f.enabled).length} / {feeds.length}</div>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 p-3 rounded-2xl">
          <span className="text-[10px] text-zinc-400 block uppercase">Channels</span>
          <div className="text-lg font-bold text-sky-400 mt-1">{new Set(feeds.map(f => f.channel)).size}</div>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 p-3 rounded-2xl">
          <span className="text-[10px] text-zinc-400 block uppercase">Unresolved</span>
          <div className="text-lg font-bold text-red-400 mt-1 flex items-center gap-1">
            <AlertTriangle className="w-4 h-4" />
            {unresolvedCount}
          </div>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 p-3 rounded-2xl">
          <span className="text-[10px] text-zinc-400 block uppercase">Webhooks</span>
          <div className="text-lg font-bold text-amber-400 mt-1">{webhooks.length}</div>
        </div>
      </div>

      {/* iCal Feeds */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-800">
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <Link2 className="w-4 h-4 text-emerald-400" />
            iCal Calendar Feeds
          </h4>
        </div>

        {loading ? (
          <div className="p-8 text-center">
            <Loader2 className="w-8 h-8 mx-auto text-zinc-600 animate-spin" />
            <p className="text-xs text-zinc-500 mt-2">Loading feeds...</p>
          </div>
        ) : feeds.length === 0 ? (
          <div className="p-8 text-center text-zinc-500">
            <Globe className="w-10 h-10 mx-auto mb-3 text-zinc-700" />
            <p className="font-bold text-zinc-300 text-sm">No channel manager feeds configured</p>
            <p className="text-xs mt-1">Add an iCal URL from Booking.com, MakeMyTrip, Agoda, etc.</p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/60">
            {feeds.map((feed) => (
              <div key={feed.feed_id} className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${feed.enabled ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
                    <span className="text-sm font-bold text-white">{channelName(feed.channel)}</span>
                  </div>
                  <p className="text-[10px] text-zinc-500 font-mono mt-1 truncate">{feed.url}</p>
                  <div className="flex items-center gap-3 mt-1 text-[10px] text-zinc-500">
                    <span>Sync every {feed.sync_interval_minutes}m</span>
                    {feed.last_sync && (
                      <span>Last: {new Date(feed.last_sync).toLocaleDateString()}</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {/* Toggle */}
                  <button
                    onClick={() => handleToggleFeed(feed.feed_id, !feed.enabled)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                      feed.enabled
                        ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                        : 'bg-zinc-800 text-zinc-500 border border-zinc-700'
                    }`}
                  >
                    {feed.enabled ? 'Active' : 'Paused'}
                  </button>

                  {/* Manual Sync */}
                  <button
                    onClick={() => handleSyncFeed(feed.feed_id)}
                    disabled={syncingFeed === feed.feed_id}
                    className="p-2 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white transition-colors disabled:opacity-50"
                    title="Sync now"
                  >
                    {syncingFeed === feed.feed_id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RefreshCw className="w-4 h-4" />
                    )}
                  </button>

                  {/* Remove */}
                  <button
                    onClick={() => handleRemoveFeed(feed.feed_id)}
                    className="p-2 rounded-lg bg-red-950 text-red-400 hover:text-red-300 transition-colors border border-red-900"
                    title="Remove feed"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Conflict Detection */}
      {conflicts.length > 0 && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400" />
              Overbooking Conflicts ({unresolvedCount} unresolved)
            </h4>
          </div>
          <div className="divide-y divide-zinc-800/60">
            {conflicts.slice(0, 10).map((c) => (
              <div key={c.conflict_id} className="p-4 flex flex-col sm:flex-row items-start sm:items-center gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      c.severity === 'critical'
                        ? 'bg-red-950 text-red-400 border border-red-800'
                        : 'bg-amber-950 text-amber-400 border border-amber-800'
                    }`}>
                      {c.severity.toUpperCase()}
                    </span>
                    <span className="text-xs font-mono text-zinc-400">
                      {c.checkin_date} → {c.checkout_date}
                    </span>
                  </div>
                  <p className="text-[10px] text-zinc-500 mt-1">
                    {c.channel_from} ↔ {c.channel_to} · {c.overbooked_nights} night(s) overbooked
                  </p>
                </div>
                {!c.resolved && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleResolveConflict(c.conflict_id, 'override')}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-emerald-950 text-emerald-400 border border-emerald-800 hover:bg-emerald-900 transition-colors"
                    >
                      Override
                    </button>
                    <button
                      onClick={() => handleResolveConflict(c.conflict_id, 'cancel')}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-red-950 text-red-400 border border-red-800 hover:bg-red-900 transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                )}
                {c.resolved && (
                  <span className="text-[10px] text-zinc-500 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Resolved
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sync Result Toast */}
      {syncResult && (
        <div className={`p-4 rounded-2xl border text-xs font-mono ${
          syncResult.status === 'success'
            ? 'bg-emerald-950/50 border-emerald-800 text-emerald-300'
            : syncResult.status === 'partial'
            ? 'bg-amber-950/50 border-amber-800 text-amber-300'
            : 'bg-red-950/50 border-red-800 text-red-300'
        }`}>
          <div className="flex items-center justify-between">
            <span>
              {syncResult.status === 'success' ? '✓' : syncResult.status === 'partial' ? '⚠' : '✗'} Synced {syncResult.bookings_imported} bookings, {syncResult.cancellations} cancellations
            </span>
            <button
              onClick={() => setSyncResult(null)}
              className="text-zinc-500 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {syncResult.errors.length > 0 && (
            <div className="mt-2 text-red-300 text-[10px]">
              Errors: {syncResult.errors.join(', ')}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
