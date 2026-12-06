import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  SlidersHorizontal,
  QrCode,
  RefreshCw,
  LogOut,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  calculateV61Breakdown,
  formatPaiseToINR,
  MAX_BID_PAISE,
  MIN_BID_PAISE,
} from '@instay/shared-types/financials';
import {
  createRoleHttpClient,
  formatApiError,
  loadRoleSession,
  parseEpochMs,
  saveRoleSession,
  type PartnerSession,
} from '../config';
import {
  confirmPartnerAllotment,
  fetchPartnerBookings,
  fetchPartnerLiveState,
  loginPartnerStaffPin,
  partnerCheckInBooking,
  respondPartnerAuction,
  savePartnerAutopilotRules,
  V7WebSocketClient,
  type WsConnectionState,
} from '../api/v7-client';
import type {
  AutoPilotRulePayload,
  PartnerBookingItem,
  PartnerIncomingBid,
  PartnerLiveStateResponse,
  PartnerRoomTierState,
} from '../api/types';
import { CountdownBar } from '../components/CountdownBar';

type PartnerTab = 'bids' | 'allotment' | 'bookings';

interface PartnerViewProps {
  apiBaseUrl: string;
}

export function PartnerView({ apiBaseUrl }: PartnerViewProps) {
  const [activeTab, setActiveTab] = useState<PartnerTab>('bids');
  const [session, setSession] = useState<PartnerSession | null>(() =>
    loadRoleSession<PartnerSession>('partner')
  );

  // Terminal PIN login inputs
  const [propertyIdInput, setPropertyIdInput] = useState(session?.propertyId ?? '');
  const [deviceIdInput, setDeviceIdInput] = useState(session?.deviceId ?? 'front-desk-terminal-01');
  const [staffNameInput, setStaffNameInput] = useState(session?.staffName ?? '');
  const [pinInput, setPinInput] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);

  // Live desk state
  const [liveState, setLiveState] = useState<PartnerLiveStateResponse | null>(null);
  const [incomingBids, setIncomingBids] = useState<PartnerIncomingBid[]>([]);
  const [bookings, setBookings] = useState<PartnerBookingItem[]>([]);
  const [counterDrafts, setCounterDrafts] = useState<Record<string, { priceRupees: string; perk: string }>>({});
  const [allotmentDrafts, setAllotmentDrafts] = useState<Record<string, number>>({});
  const [autopilotDrafts, setAutopilotDrafts] = useState<Record<string, AutoPilotRulePayload>>({});
  const [checkInBookingId, setCheckInBookingId] = useState('');
  const [passTokenInput, setPassTokenInput] = useState('');

  // Status & real-time WS
  const [loading, setLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [wsState, setWsState] = useState<WsConnectionState>('DISCONNECTED');
  const [freezeAlert, setFreezeAlert] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const wsRef = useRef<V7WebSocketClient | null>(null);

  const client = useMemo(
    () => createRoleHttpClient(apiBaseUrl, () => session?.token ?? null),
    [apiBaseUrl, session?.token]
  );

  const seedTierDrafts = useCallback((tiers: PartnerRoomTierState[]) => {
    const nextAllotments: Record<string, number> = {};
    const nextRules: Record<string, AutoPilotRulePayload> = {};
    for (const tier of tiers) {
      nextAllotments[tier.room_tier_id] = tier.total_rooms ?? 0;
      nextRules[tier.room_tier_id] = {
        room_tier_id: tier.room_tier_id,
        autopilot_enabled: Boolean(tier.autopilot_enabled),
        absolute_min_floor_paise: tier.absolute_min_floor_paise ?? MIN_BID_PAISE,
        auto_accept_floor_paise: tier.auto_accept_floor_paise ?? 250_000,
        auto_counter_floor_paise: tier.auto_counter_floor_paise ?? 180_000,
        auto_counter_price_paise: tier.auto_counter_price_paise ?? 220_000,
        auto_perk_text: tier.auto_perk_text ?? '',
        allow_auto_upgrade: Boolean(tier.allow_auto_upgrade),
      };
    }
    setAllotmentDrafts(nextAllotments);
    setAutopilotDrafts(nextRules);
  }, []);

  const hydrateDesk = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [stateRes, bookingsRes] = await Promise.all([
        fetchPartnerLiveState(client, session.propertyId),
        fetchPartnerBookings(client, session.propertyId),
      ]);
      setLiveState(stateRes);
      setIncomingBids(stateRes.active_bids ?? stateRes.incoming_bids ?? []);
      if (stateRes.is_frozen) {
        setFreezeAlert(stateRes.freeze_reason ?? 'Emergency property freeze is active.');
      } else {
        setFreezeAlert(null);
      }
      seedTierDrafts(stateRes.room_tiers ?? []);
      const bList = Array.isArray(bookingsRes) ? bookingsRes : (bookingsRes?.bookings ?? []);
      setBookings(bList);
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setLoading(false);
    }
  }, [client, session, seedTierDrafts]);

  // Connect WS /ws/hotel/{propertyId}?token={JWT}
  useEffect(() => {
    if (!session) {
      wsRef.current?.disconnect();
      wsRef.current = null;
      setWsState('DISCONNECTED');
      return;
    }

    void hydrateDesk();

    const socket = new V7WebSocketClient(
      apiBaseUrl,
      `/ws/hotel/${encodeURIComponent(session.propertyId)}`,
      session.token,
      (evt) => {
        if (evt.type === 'NEW_GUEST_BID' && evt.payload) {
          const bid = evt.payload as unknown as PartnerIncomingBid;
          setIncomingBids((prev) => [bid, ...prev.filter((b) => b.auction_id !== bid.auction_id)]);
          setSuccessMsg(`New guest bid received (${formatPaiseToINR(bid.bid_amount_paise)}).`);
        } else if (evt.type === 'ROOM_HOLD_CREATED') {
          setSuccessMsg('A guest locked a room offer. Refreshing bookings & holds.');
          void hydrateDesk();
        } else if (evt.type === 'PROPERTY_STATUS_CHANGED') {
          void hydrateDesk();
        } else if (evt.type === 'EMERGENCY_PROPERTY_FREEZE') {
          const reason =
            typeof evt.payload?.reason === 'string'
              ? evt.payload.reason
              : 'Emergency freeze activated by Super Admin.';
          setFreezeAlert(reason);
          void hydrateDesk();
        }
      },
      setWsState
    );

    wsRef.current = socket;
    socket.connect();

    return () => {
      socket.disconnect();
    };
  }, [apiBaseUrl, session, hydrateDesk]);

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!propertyIdInput.trim() || !pinInput.trim() || !staffNameInput.trim()) return;
    setLoginBusy(true);
    setErrorMsg(null);
    try {
      const res = await loginPartnerStaffPin(client, {
        device_id: deviceIdInput.trim() || 'front-desk-terminal-01',
        property_id: propertyIdInput.trim(),
        pin: pinInput.trim(),
        staff_name: staffNameInput.trim(),
      });
      const nextSession: PartnerSession = {
        token: res.access_token || res.token || '',
        propertyId: res.property_id || propertyIdInput.trim(),
        propertyName: res.property_name,
        staffName: res.staff_name || staffNameInput.trim(),
        deviceId: deviceIdInput.trim() || 'front-desk-terminal-01',
      };
      if (!nextSession.token) {
        throw new Error('Backend did not return a staff JWT.');
      }
      saveRoleSession('partner', nextSession);
      setSession(nextSession);
      setPinInput('');
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = () => {
    saveRoleSession('partner', null);
    setSession(null);
    setLiveState(null);
    setIncomingBids([]);
    setBookings([]);
    setFreezeAlert(null);
  };

  const handleRespondBid = async (bid: PartnerIncomingBid, action: 'ACCEPT' | 'COUNTER') => {
    if (!session) return;
    setActionBusy(`${bid.auction_id}-${action}`);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const draft = counterDrafts[bid.auction_id];
      const counterRupees = draft ? Number(draft.priceRupees) : Math.round(bid.bid_amount_paise / 100);
      const counterPaise = Math.round(counterRupees * 100);
      if (action === 'COUNTER' && (counterPaise < MIN_BID_PAISE || counterPaise > MAX_BID_PAISE)) {
        throw new Error('Counter rate must be between ₹1,200 and ₹7,800.');
      }
      await respondPartnerAuction(client, bid.auction_id, {
        property_id: session.propertyId,
        room_tier_id: bid.room_tier_id,
        action,
        counter_price_paise: action === 'COUNTER' ? counterPaise : undefined,
        perk_text: draft?.perk?.trim() || undefined,
      });
      setIncomingBids((prev) => prev.filter((b) => b.auction_id !== bid.auction_id));
      setSuccessMsg(
        action === 'ACCEPT'
          ? `Accepted bid ${bid.auction_id} at ${formatPaiseToINR(bid.bid_amount_paise)}.`
          : `Sent counter offer ${formatPaiseToINR(counterPaise)} for ${bid.auction_id}.`
      );
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setActionBusy(null);
    }
  };

  const handleConfirmAllotment = async (roomTierId: string) => {
    if (!session) return;
    const totalRooms = allotmentDrafts[roomTierId] ?? 0;
    setActionBusy(`allot-${roomTierId}`);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await confirmPartnerAllotment(client, session.propertyId, {
        room_tier_id: roomTierId,
        total_rooms: totalRooms,
      });
      setSuccessMsg(`Confirmed tonight's allotment (${totalRooms} rooms).`);
      void hydrateDesk();
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setActionBusy(null);
    }
  };

  const handleSaveAutopilot = async (roomTierId: string) => {
    if (!session) return;
    const rule = autopilotDrafts[roomTierId];
    if (!rule) return;
    setActionBusy(`auto-${roomTierId}`);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await savePartnerAutopilotRules(client, session.propertyId, rule);
      setSuccessMsg('Auto-Pilot yield rules saved.');
      void hydrateDesk();
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setActionBusy(null);
    }
  };

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInBookingId.trim() || !passTokenInput.trim()) return;
    setActionBusy('checkin');
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await partnerCheckInBooking(client, checkInBookingId.trim(), passTokenInput.trim());
      setSuccessMsg(res.detail ?? `Guest checked in for booking ${checkInBookingId.trim()}.`);
      setPassTokenInput('');
      void hydrateDesk();
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setActionBusy(null);
    }
  };

  if (!session) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-[#E4D9C9] bg-white p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#78716C]">Partner Front-Desk Terminal</p>
            <h1 className="text-2xl font-semibold text-[#1C1917]">Sign in with Property PIN</h1>
            <p className="text-sm text-[#57534E]">
              Enter your assigned Property ID and receptionist PIN to receive live reverse-auction
              bids and scan guest passes.
            </p>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-[#B91C1C]/30 bg-[#B91C1C]/5 p-3 text-xs text-[#991B1B]">
              {errorMsg}
            </div>
          )}

          <form onSubmit={(e) => void handleStaffLogin(e)} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57534E]">Property ID</label>
              <input
                type="text"
                required
                value={propertyIdInput}
                onChange={(e) => setPropertyIdInput(e.target.value)}
                placeholder="e.g. prop_..."
                className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3.5 py-2.5 font-mono-tabular text-sm focus:border-[#B85032] focus:bg-white focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#57534E]">Staff Name</label>
                <input
                  type="text"
                  required
                  value={staffNameInput}
                  onChange={(e) => setStaffNameInput(e.target.value)}
                  placeholder="Receptionist Name"
                  className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3.5 py-2.5 text-sm focus:border-[#B85032] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#57534E]">Device ID</label>
                <input
                  type="text"
                  required
                  value={deviceIdInput}
                  onChange={(e) => setDeviceIdInput(e.target.value)}
                  className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3.5 py-2.5 font-mono-tabular text-sm focus:border-[#B85032] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57534E]">Terminal PIN</label>
              <input
                type="password"
                inputMode="numeric"
                required
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="4 to 6 digit PIN"
                className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3.5 py-2.5 font-mono-tabular text-sm focus:border-[#B85032] focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loginBusy}
              className="w-full min-h-[48px] rounded-xl bg-[#B85032] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#9A3F24] disabled:opacity-50"
            >
              {loginBusy ? 'Signing In…' : 'Open Front Desk'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6 lg:pb-12">
      {/* Header */}
      <section className="flex flex-col gap-4 border-b border-[#E4D9C9] pb-5 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1">
          <p className="text-xs text-[#78716C]">
            Front Desk · <span className="font-mono-tabular text-[#1C1917]">{session.propertyId}</span> ·{' '}
            {session.staffName} · Socket <span className="font-mono-tabular text-[#1C1917]">{wsState}</span>
          </p>
          <h1 className="text-2xl font-semibold text-[#1C1917] sm:text-3xl">
            {liveState?.property_name ?? session.propertyName ?? 'Partner Operations Desk'}
          </h1>
          {liveState?.city && (
            <p className="text-xs text-[#57534E]">
              {liveState.city}
              {liveState.business_date ? ` · Business Date ${liveState.business_date}` : ''}
              {typeof liveState.active_holds_count === 'number'
                ? ` · ${liveState.active_holds_count} active holds`
                : ''}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void hydrateDesk()}
            disabled={loading}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E4D9C9] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#F3EDE3]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Sync Desk
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E4D9C9] bg-white px-3.5 py-2 text-xs font-medium text-[#57534E] hover:text-[#B91C1C]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Lock Terminal
          </button>
        </div>
      </section>

      {freezeAlert && (
        <div className="mt-4 flex items-center gap-3 rounded-xl border border-[#B91C1C] bg-[#B91C1C]/10 px-4 py-3 text-sm font-medium text-[#991B1B]">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          <span>Emergency Property Freeze Active: {freezeAlert}</span>
        </div>
      )}

      {errorMsg && (
        <div className="mt-4 flex items-start justify-between gap-2 rounded-xl border border-[#B91C1C]/30 bg-[#B91C1C]/5 px-4 py-3 text-sm text-[#991B1B]">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => setErrorMsg(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {successMsg && (
        <div className="mt-4 flex items-start justify-between gap-2 rounded-xl border border-[#15803D]/30 bg-[#15803D]/5 px-4 py-3 text-sm text-[#14532D]">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {successMsg}
          </span>
          <button type="button" onClick={() => setSuccessMsg(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Tablet/Desktop Segmented Sub-Nav */}
      <div className="mt-5 hidden items-center gap-1 rounded-xl border border-[#E4D9C9] bg-[#F3EDE3] p-1 md:inline-flex">
        {(
          [
            { id: 'bids', label: `Live Bids (${incomingBids.length})` },
            { id: 'allotment', label: 'Allotment & Auto-Pilot' },
            { id: 'bookings', label: `Bookings & QR Check-In (${bookings.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[40px] rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === tab.id ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* LIVE BIDS TAB */}
      {activeTab === 'bids' && (
        <div className="mt-6 space-y-4">
          {incomingBids.length === 0 ? (
            <div className="rounded-2xl border border-[#E4D9C9] bg-white p-10 text-center space-y-2">
              <BellRing className="mx-auto h-7 w-7 text-[#78716C]" />
              <h2 className="text-lg font-semibold text-[#1C1917]">Standing by for guest bids</h2>
              <p className="text-sm text-[#57534E]">
                Incoming 60-second reverse auctions will appear here in real time over{' '}
                <code className="font-mono-tabular">/ws/hotel/{session.propertyId}</code>.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {incomingBids.map((bid) => {
                const expMs =
                  parseEpochMs(bid.expires_at_epoch_ms ?? bid.expires_at) ?? Date.now() + 60_000;
                const payout =
                  bid.bid_amount_paise >= MIN_BID_PAISE && bid.bid_amount_paise <= MAX_BID_PAISE
                    ? calculateV61Breakdown(bid.bid_amount_paise, false)
                    : null;
                const draft = counterDrafts[bid.auction_id] ?? {
                  priceRupees: String(Math.round(bid.bid_amount_paise / 100)),
                  perk: '',
                };

                return (
                  <article
                    key={bid.auction_id}
                    className="rounded-2xl border border-[#E4D9C9] bg-white p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#78716C]">
                          {bid.room_tier} · <span className="font-mono-tabular">{bid.auction_id}</span>
                        </p>
                        <p className="font-mono-tabular text-2xl font-semibold text-[#1C1917]">
                          {formatPaiseToINR(bid.bid_amount_paise)}
                        </p>
                        {payout && (
                          <p className="text-xs text-[#15803D] font-mono-tabular">
                            Est. Net Hotel Payout: {formatPaiseToINR(payout.netHotelPayoutPaise)}
                          </p>
                        )}
                      </div>
                      <span className="text-xs font-mono-tabular text-[#57534E]">
                        {typeof bid.distance_km === 'number'
                          ? `${bid.distance_km.toFixed(1)} km`
                          : typeof bid.guest_distance_m === 'number'
                            ? `${(bid.guest_distance_m / 1000).toFixed(1)} km`
                            : 'Nearby'}
                      </span>
                    </div>

                    <CountdownBar expiresAtEpochMs={expMs} totalWindowMs={60_000} label="Response Window" />

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="number"
                        min={1200}
                        max={7800}
                        step={100}
                        value={draft.priceRupees}
                        onChange={(e) =>
                          setCounterDrafts((prev) => ({
                            ...prev,
                            [bid.auction_id]: { ...draft, priceRupees: e.target.value },
                          }))
                        }
                        placeholder="Counter INR"
                        className="rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2 font-mono-tabular text-sm focus:border-[#B85032] focus:bg-white focus:outline-none"
                      />
                      <input
                        type="text"
                        value={draft.perk}
                        onChange={(e) =>
                          setCounterDrafts((prev) => ({
                            ...prev,
                            [bid.auction_id]: { ...draft, perk: e.target.value },
                          }))
                        }
                        placeholder="Optional perk (e.g. Breakfast)"
                        className="rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2 text-sm focus:border-[#B85032] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        disabled={actionBusy !== null}
                        onClick={() => void handleRespondBid(bid, 'ACCEPT')}
                        className="min-h-[48px] rounded-xl bg-[#15803D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
                      >
                        Accept Bid
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy !== null}
                        onClick={() => void handleRespondBid(bid, 'COUNTER')}
                        className="min-h-[48px] rounded-xl bg-[#B85032] px-4 py-2 text-sm font-semibold text-white hover:bg-[#9A3F24] disabled:opacity-50"
                      >
                        Send Counter
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ALLOTMENT & AUTO-PILOT TAB */}
      {activeTab === 'allotment' && (
        <div className="mt-6 space-y-5">
          {(liveState?.room_tiers ?? []).length === 0 ? (
            <div className="rounded-2xl border border-[#E4D9C9] bg-white p-8 text-center text-sm text-[#57534E]">
              No room tiers returned by <code className="font-mono-tabular">live-state</code> yet.
            </div>
          ) : (
            (liveState?.room_tiers ?? []).map((tier) => {
              const rule = autopilotDrafts[tier.room_tier_id];
              const roomsCount = allotmentDrafts[tier.room_tier_id] ?? tier.total_rooms ?? 0;

              return (
                <div
                  key={tier.room_tier_id}
                  className="rounded-2xl border border-[#E4D9C9] bg-white p-5 sm:p-6 space-y-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3EDE3] pb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-[#1C1917]">
                        {tier.name ?? tier.room_tier}
                      </h3>
                      <p className="text-xs text-[#78716C]">
                        Tier ID: <span className="font-mono-tabular">{tier.room_tier_id}</span> ·{' '}
                        {tier.allotment_confirmed ? 'Allotment Confirmed' : 'Pending Confirmation'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={500}
                        value={roomsCount}
                        onChange={(e) =>
                          setAllotmentDrafts((prev) => ({
                            ...prev,
                            [tier.room_tier_id]: Math.max(0, Number(e.target.value)),
                          }))
                        }
                        className="w-24 rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2 font-mono-tabular text-sm text-center"
                      />
                      <button
                        type="button"
                        disabled={actionBusy !== null}
                        onClick={() => void handleConfirmAllotment(tier.room_tier_id)}
                        className="min-h-[44px] rounded-xl bg-[#1C1917] px-4 py-2 text-xs font-medium text-white hover:bg-[#B85032] whitespace-nowrap"
                      >
                        Confirm Tonight&apos;s Rooms
                      </button>
                    </div>
                  </div>

                  {rule && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <label className="inline-flex items-center gap-2.5 text-sm font-medium text-[#1C1917]">
                          <input
                            type="checkbox"
                            checked={rule.autopilot_enabled}
                            onChange={(e) =>
                              setAutopilotDrafts((prev) => ({
                                ...prev,
                                [tier.room_tier_id]: {
                                  ...rule,
                                  autopilot_enabled: e.target.checked,
                                },
                              }))
                            }
                            className="h-4 w-4 accent-[#B85032]"
                          />
                          Enable Auto-Pilot Yield Engine
                        </label>
                        <label className="inline-flex items-center gap-2 text-xs font-medium text-[#57534E]">
                          <input
                            type="checkbox"
                            checked={rule.allow_auto_upgrade}
                            onChange={(e) =>
                              setAutopilotDrafts((prev) => ({
                                ...prev,
                                [tier.room_tier_id]: {
                                  ...rule,
                                  allow_auto_upgrade: e.target.checked,
                                },
                              }))
                            }
                            className="h-4 w-4 accent-[#B85032]"
                          />
                          Allow Complimentary Auto-Upgrade
                        </label>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        {(
                          [
                            ['absolute_min_floor_paise', 'Absolute Min Floor (INR)'],
                            ['auto_accept_floor_paise', 'Auto-Accept Floor (INR)'],
                            ['auto_counter_floor_paise', 'Auto-Counter Trigger (INR)'],
                            ['auto_counter_price_paise', 'Auto-Counter Price (INR)'],
                          ] as const
                        ).map(([field, label]) => (
                          <div key={field}>
                            <label className="mb-1 block text-xs text-[#57534E]">{label}</label>
                            <input
                              type="number"
                              min={1200}
                              max={7800}
                              step={50}
                              value={Math.round(rule[field] / 100)}
                              onChange={(e) =>
                                setAutopilotDrafts((prev) => ({
                                  ...prev,
                                  [tier.room_tier_id]: {
                                    ...rule,
                                    [field]: Math.round(Number(e.target.value) * 100),
                                  },
                                }))
                              }
                              className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2 font-mono-tabular text-sm"
                            />
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                        <div className="flex-1">
                          <label className="mb-1 block text-xs text-[#57534E]">Auto-Offer Perk Text</label>
                          <input
                            type="text"
                            value={rule.auto_perk_text}
                            onChange={(e) =>
                              setAutopilotDrafts((prev) => ({
                                ...prev,
                                [tier.room_tier_id]: {
                                  ...rule,
                                  auto_perk_text: e.target.value,
                                },
                              }))
                            }
                            placeholder="e.g. Complimentary Breakfast & Late Checkout"
                            className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2 text-sm"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={actionBusy !== null}
                          onClick={() => void handleSaveAutopilot(tier.room_tier_id)}
                          className="min-h-[44px] rounded-xl bg-[#B85032] px-5 py-2 text-sm font-medium text-white hover:bg-[#9A3F24] whitespace-nowrap"
                        >
                          Save Auto-Pilot Rules
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* BOOKINGS & QR CHECK-IN TAB */}
      {activeTab === 'bookings' && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-[#E4D9C9] bg-white p-5 space-y-4 lg:col-span-5">
            <div>
              <h2 className="text-lg font-semibold text-[#1C1917]">QR Check-In Scanner</h2>
              <p className="text-xs text-[#78716C]">
                Scan or paste the guest&apos;s Ed25519 pass token to verify and complete check-in.
              </p>
            </div>
            <form onSubmit={(e) => void handleCheckIn(e)} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#57534E]">Booking ID</label>
                <input
                  type="text"
                  required
                  value={checkInBookingId}
                  onChange={(e) => setCheckInBookingId(e.target.value)}
                  placeholder="Select from list or enter ID"
                  className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3.5 py-2.5 font-mono-tabular text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#57534E]">
                  Ed25519 Pass Token
                </label>
                <textarea
                  rows={4}
                  required
                  value={passTokenInput}
                  onChange={(e) => setPassTokenInput(e.target.value)}
                  placeholder="Paste scanned payload.signature token"
                  className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] p-3 font-mono-tabular text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={actionBusy === 'checkin'}
                className="w-full min-h-[48px] rounded-xl bg-[#B85032] px-4 py-2 text-sm font-semibold text-white hover:bg-[#9A3F24] disabled:opacity-50"
              >
                {actionBusy === 'checkin' ? 'Verifying Pass…' : 'Verify & Check In Guest'}
              </button>
            </form>
          </div>

          <div className="space-y-3 lg:col-span-7">
            <h2 className="text-lg font-semibold text-[#1C1917]">Property Bookings</h2>
            {bookings.length === 0 ? (
              <div className="rounded-2xl border border-[#E4D9C9] bg-white p-8 text-center text-sm text-[#57534E]">
                No bookings recorded for this property yet.
              </div>
            ) : (
              bookings.map((b) => {
                const amount = b.agreed_price_paise ?? b.gross_paise;
                return (
                  <div
                    key={b.booking_id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4D9C9] bg-white p-4"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-[#1C1917]">
                        {b.guest_name ?? b.guest_phone ?? 'Guest'} · {b.room_tier}
                      </p>
                      <p className="text-xs text-[#78716C]">
                        <span className="font-mono-tabular">{b.booking_id}</span> · {b.status}
                        {b.arrived ? ' · Guest Arrived' : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      {typeof amount === 'number' && (
                        <span className="font-mono-tabular text-sm font-semibold text-[#1C1917]">
                          {formatPaiseToINR(amount)}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setCheckInBookingId(b.booking_id)}
                        className="min-h-[40px] rounded-lg border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#F3EDE3]"
                      >
                        Select for Check-In
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Partner navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-3 items-center border-t border-[#E4D9C9] bg-[#FAF7F2]/95 backdrop-blur-md md:hidden"
      >
        {(
          [
            { id: 'bids', label: 'Live Bids', icon: BellRing },
            { id: 'allotment', label: 'Yield & Rooms', icon: SlidersHorizontal },
            { id: 'bookings', label: 'Check-In', icon: QrCode },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                active ? 'text-[#B85032]' : 'text-[#78716C]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
