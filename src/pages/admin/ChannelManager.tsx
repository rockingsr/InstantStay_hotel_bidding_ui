// ChannelManager.tsx — OTA Channel Manager & iCal Configuration (Warm Luxury Hospitality Light Theme)
import { useState, useEffect, useCallback } from 'react';
import {
  Link2,
  Trash2,
  RefreshCw,
  Plus,
  CheckCircle2,
  AlertTriangle,
  X,
  Globe,
  Loader2,
} from 'lucide-react';
import * as ota from '@/services/ota';
import type {
  IcalFeed,
  IcalSyncResult,
  ChannelManagerWebhook,
  AvailabilityConflict,
} from '@/services/ota';

interface ChannelManagerProps {
  token: string;
  propertyId?: string;
}

export default function ChannelManager({ propertyId }: ChannelManagerProps) {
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
      /* ignore transient fetch error */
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
        parseInt(newFeed.interval, 10) || 15
      );
      setFeeds((prev) => [...prev, feed]);
      setShowAddForm(false);
      setNewFeed({ url: '', channel: 'booking_com', interval: '15' });
    } catch {
      /* ignore */
    }
  };

  const handleRemoveFeed = async (feedId: string) => {
    try {
      await ota.removeIcalFeed(feedId);
      setFeeds((prev) => prev.filter((f) => f.feed_id !== feedId));
    } catch {
      /* ignore */
    }
  };

  const handleToggleFeed = async (feedId: string, enabled: boolean) => {
    try {
      await ota.toggleIcalFeed(feedId, enabled);
      setFeeds((prev) => prev.map((f) => (f.feed_id === feedId ? { ...f, enabled } : f)));
    } catch {
      /* ignore */
    }
  };

  const handleSyncFeed = async (feedId: string) => {
    setSyncingFeed(feedId);
    try {
      const result = await ota.syncIcalFeed(feedId);
      setSyncResult(result);
      if (result.last_sync) {
        setFeeds((prev) =>
          prev.map((f) => (f.feed_id === feedId ? { ...f, last_sync: result.last_sync } : f))
        );
      }
    } catch {
      setSyncResult({
        feed_id: feedId,
        status: 'error',
        bookings_imported: 0,
        cancellations: 0,
        errors: ['Sync failed'],
        last_sync: '',
      });
    } finally {
      setSyncingFeed(null);
    }
  };

  const handleResolveConflict = async (
    conflictId: string,
    resolution: 'override' | 'cancel' | 'merge'
  ) => {
    try {
      await ota.resolveConflict(conflictId, resolution);
      setConflicts((prev) => prev.filter((c) => c.conflict_id !== conflictId));
    } catch {
      /* ignore */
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

  const unresolvedCount = conflicts.filter((c) => !c.resolved).length;

  if (showAddForm) {
    return (
      <div className="bg-white border border-[#E7E0D5] rounded-2xl p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-serif text-lg font-semibold text-[#1C1917] flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#C25E3A]" />
            Add Channel Manager Feed
          </h3>
          <button
            type="button"
            onClick={() => setShowAddForm(false)}
            className="text-[#57534E] hover:text-[#1C1917]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#57534E] mb-1">
              Channel Manager
            </label>
            <select
              value={newFeed.channel}
              onChange={(e) => setNewFeed({ ...newFeed, channel: e.target.value })}
              className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-2.5 text-[#1C1917] outline-none focus:border-[#C25E3A] text-xs"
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
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#57534E] mb-1">
              iCal URL
            </label>
            <input
              type="url"
              value={newFeed.url}
              onChange={(e) => setNewFeed({ ...newFeed, url: e.target.value })}
              placeholder="https://api.booking.com/ical/..."
              className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-2.5 text-[#1C1917] outline-none focus:border-[#C25E3A] text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#57534E] mb-1">
              Sync Interval
            </label>
            <select
              value={newFeed.interval}
              onChange={(e) => setNewFeed({ ...newFeed, interval: e.target.value })}
              className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-2.5 text-[#1C1917] outline-none focus:border-[#C25E3A] text-xs"
            >
              <option value="5">5 minutes</option>
              <option value="15">15 minutes</option>
              <option value="30">30 minutes</option>
              <option value="60">1 hour</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#FAF7F2] border border-[#E7E0D5] text-[#57534E]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleAddFeed}
              disabled={!newFeed.url.trim()}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                newFeed.url.trim()
                  ? 'bg-[#C25E3A] text-white hover:bg-[#A64B2A]'
                  : 'bg-[#E7E0D5] text-[#78716C] cursor-not-allowed'
              }`}
            >
              Add Feed
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-serif text-2xl font-semibold text-[#1C1917] flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#C25E3A]" />
            Channel Manager &amp; iCal Sync
          </h3>
          <p className="text-xs text-[#57534E] mt-0.5">
            Manage OTA calendar feeds, detect overbooking conflicts, and sync availability.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm(true)}
          className="bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold px-3.5 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 transition"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Feed
        </button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono text-xs tabular-nums">
        <div className="bg-white border border-[#E7E0D5] p-3.5 rounded-2xl shadow-xs">
          <span className="text-[10px] text-[#78716C] block uppercase font-sans font-semibold">
            Active Feeds
          </span>
          <div className="text-lg font-bold text-[#1F6F54] mt-1">
            {feeds.filter((f) => f.enabled).length} / {feeds.length}
          </div>
        </div>
        <div className="bg-white border border-[#E7E0D5] p-3.5 rounded-2xl shadow-xs">
          <span className="text-[10px] text-[#78716C] block uppercase font-sans font-semibold">
            Channels
          </span>
          <div className="text-lg font-bold text-[#1C1917] mt-1">
            {new Set(feeds.map((f) => f.channel)).size}
          </div>
        </div>
        <div className="bg-white border border-[#E7E0D5] p-3.5 rounded-2xl shadow-xs">
          <span className="text-[10px] text-[#78716C] block uppercase font-sans font-semibold">
            Unresolved Conflicts
          </span>
          <div className="text-lg font-bold text-red-700 mt-1 flex items-center gap-1">
            <AlertTriangle className="w-4 h-4" />
            {unresolvedCount}
          </div>
        </div>
        <div className="bg-white border border-[#E7E0D5] p-3.5 rounded-2xl shadow-xs">
          <span className="text-[10px] text-[#78716C] block uppercase font-sans font-semibold">
            Webhooks
          </span>
          <div className="text-lg font-bold text-[#B45309] mt-1">{webhooks.length}</div>
        </div>
      </div>

      {/* iCal Feeds */}
      <div className="bg-white border border-[#E7E0D5] rounded-2xl overflow-hidden shadow-xs">
        <div className="px-5 py-3.5 border-b border-[#E7E0D5] bg-[#FAF7F2]/70">
          <h4 className="text-sm font-semibold text-[#1C1917] flex items-center gap-2">
            <Link2 className="w-4 h-4 text-[#1F6F54]" />
            iCal Calendar Feeds
          </h4>
        </div>

        {loading ? (
          <div className="p-8 text-center">
            <Loader2 className="w-6 h-6 mx-auto text-[#C25E3A] animate-spin" />
            <p className="text-xs text-[#57534E] mt-2">Loading feeds...</p>
          </div>
        ) : feeds.length === 0 ? (
          <div className="p-10 text-center text-[#57534E]">
            <Globe className="w-10 h-10 mx-auto mb-3 text-[#A8A29E]" />
            <p className="font-semibold text-[#1C1917] text-sm">
              No channel manager feeds configured
            </p>
            <p className="text-xs mt-1">
              Add an iCal URL from Booking.com, MakeMyTrip, Agoda, or Expedia.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#F3EDE3]">
            {feeds.map((feed) => (
              <div
                key={feed.feed_id}
                className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        feed.enabled ? 'bg-[#1F6F54]' : 'bg-[#A8A29E]'
                      }`}
                    />
                    <span className="text-sm font-semibold text-[#1C1917]">
                      {channelName(feed.channel)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#78716C] font-mono mt-1 truncate">{feed.url}</p>
                  <div className="flex items-center gap-3 mt-1 text-[11px] text-[#78716C]">
                    <span>Sync every {feed.sync_interval_minutes}m</span>
                    {feed.last_sync && (
                      <span>Last: {new Date(feed.last_sync).toLocaleDateString('en-IN')}</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleFeed(feed.feed_id, !feed.enabled)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                      feed.enabled
                        ? 'bg-[#1F6F54]/10 text-[#1F6F54] border-[#1F6F54]/20'
                        : 'bg-[#FAF7F2] text-[#57534E] border-[#E7E0D5]'
                    }`}
                  >
                    {feed.enabled ? 'Active' : 'Paused'}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSyncFeed(feed.feed_id)}
                    disabled={syncingFeed === feed.feed_id}
                    className="p-2 rounded-lg bg-[#FAF7F2] border border-[#E7E0D5] text-[#57534E] hover:text-[#1C1917] disabled:opacity-50"
                    title="Sync now"
                  >
                    {syncingFeed === feed.feed_id ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#C25E3A]" />
                    ) : (
                      <RefreshCw className="w-4 h-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRemoveFeed(feed.feed_id)}
                    className="p-2 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 border border-red-200"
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
        <div className="bg-white border border-[#E7E0D5] rounded-2xl overflow-hidden shadow-xs">
          <div className="px-5 py-3.5 border-b border-[#E7E0D5] bg-[#FAF7F2]/70">
            <h4 className="text-sm font-semibold text-[#1C1917] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600" />
              Overbooking Conflicts ({unresolvedCount} unresolved)
            </h4>
          </div>
          <div className="divide-y divide-[#F3EDE3]">
            {conflicts.slice(0, 10).map((c) => (
              <div
                key={c.conflict_id}
                className="p-4 flex flex-col sm:flex-row items-start sm:items-center gap-3"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                        c.severity === 'critical'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-amber-50 text-[#B45309] border-amber-200'
                      }`}
                    >
                      {c.severity.toUpperCase()}
                    </span>
                    <span className="text-xs font-mono text-[#57534E]">
                      {c.checkin_date} → {c.checkout_date}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#78716C] mt-1">
                    {c.channel_from} ↔ {c.channel_to} · {c.overbooked_nights} night(s) overbooked
                  </p>
                </div>
                {!c.resolved ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleResolveConflict(c.conflict_id, 'override')}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#1F6F54]/10 text-[#1F6F54] border border-[#1F6F54]/20"
                    >
                      Override
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveConflict(c.conflict_id, 'cancel')}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <span className="text-[11px] text-[#1F6F54] inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Resolved
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {syncResult && (
        <div
          className={`p-4 rounded-2xl border text-xs font-mono ${
            syncResult.status === 'success'
              ? 'bg-[#1F6F54]/10 border-[#1F6F54]/25 text-[#1F6F54]'
              : syncResult.status === 'partial'
              ? 'bg-amber-50 border-amber-200 text-[#B45309]'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span>
              Synced {syncResult.bookings_imported} bookings, {syncResult.cancellations} cancellations
            </span>
            <button
              type="button"
              onClick={() => setSyncResult(null)}
              className="opacity-70 hover:opacity-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {syncResult.errors.length > 0 && (
            <div className="mt-1.5 text-[11px]">Errors: {syncResult.errors.join(', ')}</div>
          )}
        </div>
      )}
    </div>
  );
}
