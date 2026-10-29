// PartnerConsole.jsx
import React, { useState, useEffect, useRef } from 'react';
import {
  Radar,
  Sliders,
  Zap,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Wifi,
  Building2,
  TrendingUp,
  ShieldAlert,
  ArrowUpRight,
  RefreshCw,
  Gift,
  Layers,
  ChevronDown,
  Volume2,
  VolumeX,
  ExternalLink,
  ArrowLeft
} from 'lucide-react';

const API_BASE = 'http://' + (window.location.hostname || 'localhost') + ':8000';
const WS_BASE = 'ws://' + (window.location.hostname || 'localhost') + ':8000';

export default function PartnerConsole({ onBackToHub = null }) {
  const [propertyId, setPropertyId] = useState('gmap_y6yjvxp2_1'); // Hotel Diplomat Residency Bareilly
  const [propertyName, setPropertyName] = useState('Hotel Diplomat Residency');
  const [allProperties, setAllProperties] = useState([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [activeTab, setActiveTab] = useState('yield'); // 'yield' | 'conflicts'
  const [audioChime, setAudioChime] = useState(true);

  // Live Occupancy & Yield Status
  const [occupancy, setOccupancy] = useState({
    occupancy_ratio: 0.55,
    total_capacity: 27,
    total_allocated: 15,
    regime: 'STANDARD_YIELD'
  });

  // Live Bids Order Book Queue (100% Real, Empty on fresh start)
  const [bids, setBids] = useState([]);

  // Auto-Pilot Rules
  const [autopilot, setAutopilot] = useState({
    enabled: true,
    baseAcceptFloor: 2600,
    baseCounterFloor: 2200,
    absoluteMinFloor: 1850,
    allowTierUpgrade: true,
    defaultPerk: 'Complimentary Buffet Breakfast'
  });

  // OTA Conflicts Log (Channel Manager Inbound Collisions)
  const [otaConflicts, setOtaConflicts] = useState([]);
  const [notification, setNotification] = useState(null);
  const [counterPriceInput, setCounterPriceInput] = useState({});

  const showNotification = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  // 1. Fetch all properties for the dropdown selector
  useEffect(() => {
    fetch(`${API_BASE}/api/v1/properties`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          setAllProperties(data);
          const found = data.find(p => p.property_id === propertyId);
          if (found) setPropertyName(found.name);
        }
      })
      .catch(e => console.warn('Properties fetch notice:', e));
  }, []);

  // 2. Hydrate property live state and establish persistent WebSocket to /ws/hotel/{propertyId}
  useEffect(() => {
    let ws;
    let reconnectTimer;

    const hydrateAndConnect = async () => {
      try {
        const [stateRes, conflictsRes] = await Promise.all([
          fetch(`${API_BASE}/api/v3/partner/${propertyId}/live-state`),
          fetch(`${API_BASE}/api/v3/partner/${propertyId}/ota-conflicts`)
        ]);

        if (stateRes.ok) {
          const stateData = await stateRes.json();
          setPropertyName(stateData.property_name);
          setOccupancy(stateData.occupancy);
          setAutopilot(stateData.autopilot_rules);
          setBids(stateData.active_bids || []);
        }

        if (conflictsRes.ok) {
          const cData = await conflictsRes.json();
          setOtaConflicts(cData.conflicts || []);
        }
      } catch (err) {
        console.warn('Backend hydration note:', err);
      }

      // Connect to Hotel WebSocket Channel
      try {
        ws = new WebSocket(`${WS_BASE}/ws/hotel/${propertyId}`);

        ws.onopen = () => {
          setWsConnected(true);
        };

        ws.onclose = () => {
          setWsConnected(false);
          reconnectTimer = setTimeout(hydrateAndConnect, 3000);
        };

        ws.onerror = () => ws.close();

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            const eventType = msg.event || (msg.data && msg.data.event);
            const data = msg.data || msg;

            if (eventType === 'NEW_GUEST_BID' || eventType === 'INCOMING_GUEST_BID') {
              const newBid = {
                auction_id: data.auction_id,
                guest_id: data.guest_id,
                guest_name: `Traveler #${(data.guest_id || '9988').slice(-4)}`,
                guest_rating: 4.8,
                distance_km: data.distance_km || 1.8,
                eta_mins: Math.max(3, Math.round((data.distance_km || 1.8) * 2.5)),
                requested_room: data.room_type || 'Deluxe',
                allocated_room: data.room_type || 'Deluxe',
                is_upgrade: false,
                bid_amount: Number(data.guest_offer_price || data.bid_amount || 2500),
                market_avg: Math.round(Number(data.guest_offer_price || 2500) * 1.25),
                ttl_remaining: data.expires_in_seconds || 60,
                status: 'PENDING'
              };

              setBids(prev => [newBid, ...prev.filter(b => b.auction_id !== newBid.auction_id)]);
              showNotification(`⚡ Incoming Bid: ₹${newBid.bid_amount} for ${newBid.requested_room}`, 'info');

              if (audioChime && typeof window !== 'undefined' && window.AudioContext) {
                try {
                  const ctx = new (window.AudioContext || window.webkitAudioContext)();
                  const osc = ctx.createOscillator();
                  const gain = ctx.createGain();
                  osc.connect(gain);
                  gain.connect(ctx.destination);
                  osc.frequency.setValueAtTime(880, ctx.currentTime);
                  gain.gain.setValueAtTime(0.15, ctx.currentTime);
                  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
                  osc.start();
                  osc.stop(ctx.currentTime + 0.35);
                } catch (e) {}
              }
            } else if (eventType === 'AUCTION_CLOSED' || eventType === 'DEAL_CONFIRMED' || eventType === 'HOLD_COMMITTED') {
              setBids(prev => prev.filter(b => b.auction_id !== data.auction_id));
              showNotification(`Deal Confirmed for auction ${data.auction_id}! Booking Escrow Locked.`, 'success');
            } else if (eventType === 'CHANNEL_INVENTORY_SYNCED') {
              setOtaConflicts(prev => [data, ...prev]);
              showNotification(`External OTA Sync: ${data.channel} ${data.action}`, 'info');
            } else if (eventType === 'EMERGENCY_CIRCUIT_BREAKER') {
              setBids([]);
              showNotification(`🚨 Emergency Circuit Breaker Triggered: ${data.reason}`, 'error');
            }
          } catch (e) {
            console.warn('WS message parse error:', e);
          }
        };
      } catch (err) {
        console.warn('WebSocket init error:', err);
      }
    };

    hydrateAndConnect();
    return () => {
      if (ws) ws.close();
      clearTimeout(reconnectTimer);
    };
  }, [propertyId]);

  // Live TTL Countdown Timer ticker
  useEffect(() => {
    const timer = setInterval(() => {
      setBids(prev => prev.map(b => ({
        ...b,
        ttl_remaining: Math.max(0, b.ttl_remaining - 1)
      })).filter(b => b.ttl_remaining > 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Action: Front-Desk Manual Response (Accept, Counter, Perk, Pass)
  const handleAction = async (auctionId, actionType, customPrice = null, perk = null) => {
    try {
      const res = await fetch(`${API_BASE}/api/v3/partner/${propertyId}/auctions/${auctionId}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: actionType,
          offered_price: customPrice,
          perk: perk
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Action rejected by inventory manager');

      showNotification(`Response dispatched: ${actionType} • Hold: ${data.hold_id || 'PASSED'}`);
      setBids(prev => prev.filter(b => b.auction_id !== auctionId));
    } catch (err) {
      showNotification(err.message, 'error');
    }
  };

  // Action: Save Auto-Pilot Rules
  const handleSaveAutopilot = async (updatedRules) => {
    setAutopilot(updatedRules);
    try {
      await fetch(`${API_BASE}/api/v3/partner/${propertyId}/autopilot-rules`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedRules)
      });
      showNotification('Auto-Pilot Yield Rules Saved to SQLite WAL', 'success');
    } catch (err) {
      showNotification('Failed to update Auto-Pilot rules', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-[#07090e] text-zinc-100 font-sans p-4 sm:p-6 flex flex-col">
      {/* Top Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-zinc-800 pb-5 mb-6 gap-4">
        <div>
          <div className="flex items-center gap-3">
            {onBackToHub && (
              <button
                onClick={onBackToHub}
                className="text-xs font-mono text-zinc-400 hover:text-white px-2.5 py-1 rounded-lg bg-zinc-800 flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Launchpad
              </button>
            )}
            <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-400/40 flex items-center justify-center text-sky-400">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">{propertyName}</h1>

                {/* Property Selector Dropdown */}
                {allProperties.length > 0 && (
                  <select
                    value={propertyId}
                    onChange={(e) => setPropertyId(e.target.value)}
                    className="bg-zinc-900 border border-zinc-700 text-xs font-mono text-[#a3e635] px-2 py-1 rounded-lg outline-none"
                  >
                    {allProperties.map(p => (
                      <option key={p.property_id} value={p.property_id}>
                        {p.name} ({p.property_id})
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <p className="text-xs text-zinc-400 mt-0.5">
                Front-Desk Live Trading Desk • Real-Time Order Book & PMS Channel Switch
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setAudioChime(!audioChime)}
            className={`p-2 rounded-xl text-xs font-mono border transition-all ${
              audioChime
                ? 'bg-zinc-900 text-[#a3e635] border-[#a3e635]/40'
                : 'bg-zinc-900 text-zinc-500 border-zinc-800'
            }`}
            title="Toggle Audio Bid Chime"
          >
            {audioChime ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 px-3 py-1.5 rounded-xl text-xs font-mono">
            <span className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-emerald-400 animate-ping' : 'bg-red-400'}`} />
            <span className={wsConnected ? 'text-emerald-400' : 'text-red-400'}>
              {wsConnected ? 'Radar Connected' : 'Reconnecting...'}
            </span>
          </div>

          <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 px-3 py-1.5 rounded-xl">
            <span className="text-xs text-zinc-400 font-mono">Auto-Pilot:</span>
            <button
              onClick={() => handleSaveAutopilot({ ...autopilot, enabled: !autopilot.enabled })}
              className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                autopilot.enabled ? 'bg-[#a3e635]' : 'bg-zinc-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-black shadow ring-0 transition duration-200 ease-in-out ${
                  autopilot.enabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification Banner */}
      {notification && (
        <div className={`mb-6 p-3.5 rounded-xl border flex items-center justify-between text-xs font-mono font-bold animate-in fade-in ${
          notification.type === 'error'
            ? 'bg-red-950/80 border-red-800 text-red-200'
            : notification.type === 'info'
            ? 'bg-sky-950/80 border-sky-800 text-sky-200'
            : 'bg-emerald-950/80 border-emerald-800 text-emerald-200'
        }`}>
          <span>{notification.message}</span>
          <button onClick={() => setNotification(null)} className="text-zinc-400 hover:text-white">✕</button>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Left Column (2 Spans): Order Book Queue */}
        <div className="lg:col-span-2 space-y-5">
          <div className="flex justify-between items-center bg-zinc-900 border border-zinc-800 px-4 py-3 rounded-2xl shadow-md">
            <div className="flex items-center gap-2">
              <Radar className="h-4 w-4 text-[#a3e635] animate-spin" style={{ animationDuration: '5s' }} />
              <h2 className="font-bold text-white text-sm">Live Incoming Bids Order Book ({bids.length})</h2>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setActiveTab('yield')}
                className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-colors ${
                  activeTab === 'yield' ? 'bg-[#a3e635] text-black' : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                }`}
              >
                Order Book
              </button>
              <button
                onClick={() => setActiveTab('conflicts')}
                className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-colors relative ${
                  activeTab === 'conflicts' ? 'bg-sky-400 text-black' : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                }`}
              >
                OTA Sync Logs ({otaConflicts.length})
                {otaConflicts.length > 0 && (
                  <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-amber-400 animate-ping" />
                )}
              </button>
            </div>
          </div>

          {/* Tab 1: Live Bids Queue */}
          {activeTab === 'yield' && (
            <div className="space-y-3">
              {bids.length === 0 ? (
                <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-12 text-center text-zinc-500">
                  <Clock className="h-10 w-10 mx-auto mb-3 text-zinc-700" />
                  <p className="font-bold text-zinc-300 text-sm">Listening for live guest bids in Bareilly...</p>
                  <p className="text-xs mt-1 text-zinc-500">
                    When travelers broadcast offers from the mobile app, they appear here instantly with sub-second TTL countdowns.
                  </p>
                </div>
              ) : (
                bids.map((bid) => (
                  <div
                    key={bid.auction_id}
                    className="bg-zinc-900 border border-zinc-800 hover:border-[#a3e635]/60 rounded-2xl p-4 shadow-xl transition-all"
                  >
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-white text-sm">{bid.guest_name}</h3>
                          <span className="text-[10px] bg-zinc-800 text-amber-300 px-2 py-0.5 rounded font-mono font-bold">
                            ⭐ {bid.guest_rating}
                          </span>
                          {bid.is_upgrade && (
                            <span className="text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-800 px-2 py-0.5 rounded font-mono font-bold">
                              🚀 Free Upgrade to {bid.allocated_room}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-1">
                          📍 {bid.distance_km} km away • Arriving ~{bid.eta_mins} mins • Requested <strong className="text-zinc-200">{bid.requested_room}</strong>
                        </p>
                      </div>

                      <div className="text-right font-mono">
                        <div className="text-2xl font-black text-[#a3e635]">₹{bid.bid_amount}</div>
                        <div className="text-[10px] text-zinc-500">Market Avg: ₹{bid.market_avg}</div>
                      </div>
                    </div>

                    {/* TTL Progress Bar */}
                    <div className="mb-3">
                      <div className="flex justify-between text-[10px] font-mono text-zinc-400 mb-1">
                        <span>Auction Expiration</span>
                        <span className="text-amber-400 font-bold">{bid.ttl_remaining}s remaining</span>
                      </div>
                      <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-400 transition-all duration-1000"
                          style={{ width: `${(bid.ttl_remaining / 60) * 100}%` }}
                        />
                      </div>
                    </div>

                    {/* Front Desk Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-800">
                      <button
                        onClick={() => handleAction(bid.auction_id, 'ACCEPT')}
                        className="flex-1 bg-[#a3e635] hover:bg-lime-300 text-black py-2 px-3 rounded-xl text-xs font-mono font-bold flex items-center justify-center gap-1.5 shadow active:scale-95 transition-all"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Accept ₹{bid.bid_amount}
                      </button>

                      <button
                        onClick={() => handleAction(bid.auction_id, 'COUNTER', bid.bid_amount + 200)}
                        className="bg-sky-500 hover:bg-sky-400 text-black py-2 px-3 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 shadow active:scale-95 transition-all"
                      >
                        <TrendingUp className="h-4 w-4" />
                        Counter ₹{bid.bid_amount + 200}
                      </button>

                      <button
                        onClick={() => handleAction(bid.auction_id, 'PERK', bid.bid_amount, 'Complimentary Buffet Breakfast')}
                        className="bg-zinc-800 hover:bg-zinc-700 text-zinc-200 py-2 px-3 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 border border-zinc-700 active:scale-95 transition-all"
                      >
                        <Gift className="h-4 w-4 text-amber-400" />
                        + Free Breakfast
                      </button>

                      <button
                        onClick={() => handleAction(bid.auction_id, 'PASS')}
                        className="bg-zinc-900 hover:bg-red-950 text-zinc-400 hover:text-red-300 p-2 rounded-xl text-xs font-mono font-bold border border-zinc-800 hover:border-red-800 active:scale-95 transition-all"
                        title="Pass Offer"
                      >
                        <XCircle className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Tab 2: OTA Conflicts Log */}
          {activeTab === 'conflicts' && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="p-4 border-b border-zinc-800 flex justify-between items-center bg-black/30">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-amber-400" />
                  <h3 className="font-bold text-white text-xs">Two-Way Channel Manager Collision Logs</h3>
                </div>
                <span className="text-[10px] bg-amber-950 text-amber-300 border border-amber-800 px-2 py-0.5 rounded-full font-mono font-bold">
                  Active
                </span>
              </div>

              {otaConflicts.length === 0 ? (
                <div className="p-10 text-center text-zinc-500 text-xs font-mono">
                  <CheckCircle2 className="h-8 w-8 mx-auto mb-2 text-emerald-400/50" />
                  No inventory collisions detected with external channels.
                </div>
              ) : (
                <div className="divide-y divide-zinc-800 font-mono text-xs">
                  {otaConflicts.map((c, i) => (
                    <div key={c.event_id || i} className="p-3.5 space-y-1.5">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] bg-sky-950 text-sky-300 px-2 py-0.5 rounded border border-sky-800 font-bold">
                          {c.channel}
                        </span>
                        <span className="text-[10px] text-zinc-500">
                          {new Date(c.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <p className="text-zinc-200 font-sans text-xs">{c.detail}</p>
                      <div className="flex items-center gap-1.5 text-[10px] text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" />
                        <span>Resolution: <code>{c.collision_resolution}</code></span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Auto-Pilot Yield & PMS Occupancy */}
        <div className="space-y-5">
          {/* Occupancy Card */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 shadow-xl">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-bold text-white text-xs flex items-center gap-1.5">
                <Zap className="h-4 w-4 text-amber-400" />
                Live Occupancy & Yield Curve
              </h3>
              <span className="text-[10px] font-mono font-bold bg-[#a3e635]/20 text-[#a3e635] border border-[#a3e635]/40 px-2 py-0.5 rounded-full">
                {occupancy.regime}
              </span>
            </div>

            <div className="space-y-2 text-xs font-mono text-zinc-400 my-3">
              <div className="flex justify-between">
                <span>Occupancy Ratio:</span>
                <span className="font-bold text-white">
                  {Math.round(occupancy.occupancy_ratio * 100)}% ({occupancy.total_allocated}/{occupancy.total_capacity} rooms)
                </span>
              </div>
              <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-all duration-500"
                  style={{ width: `${occupancy.occupancy_ratio * 100}%` }}
                />
              </div>
              <p className="text-[10px] text-zinc-500 pt-1 font-sans">
                Time-Decay dynamically lowers pricing after 9:30 PM if empty rooms remain.
              </p>
            </div>
          </div>

          {/* Auto-Pilot Rules Drawer */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 shadow-xl space-y-4">
            <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
              <h3 className="font-bold text-white text-xs flex items-center gap-1.5">
                <Sliders className="h-4 w-4 text-sky-400" />
                Auto-Pilot Night Rules
              </h3>
              <span className="text-[10px] text-zinc-400 font-mono">SQLite WAL Engine</span>
            </div>

            <div className="space-y-3 font-mono text-xs">
              <div>
                <div className="flex justify-between text-[11px] font-bold text-zinc-300 mb-1">
                  <span>Base Accept Floor</span>
                  <span className="text-[#a3e635]">₹{autopilot.baseAcceptFloor}</span>
                </div>
                <input
                  type="range"
                  min="1800"
                  max="4500"
                  step="50"
                  value={autopilot.baseAcceptFloor}
                  onChange={(e) => setAutopilot({ ...autopilot, baseAcceptFloor: Number(e.target.value) })}
                  onMouseUp={() => handleSaveAutopilot(autopilot)}
                  className="w-full accent-[#a3e635] cursor-pointer"
                />
                <span className="text-[9px] text-zinc-500 font-sans block">Bids at or above this lock instantly 24/7.</span>
              </div>

              <div>
                <div className="flex justify-between text-[11px] font-bold text-zinc-300 mb-1">
                  <span>Base Counter Floor</span>
                  <span className="text-sky-400">₹{autopilot.baseCounterFloor}</span>
                </div>
                <input
                  type="range"
                  min="1400"
                  max="3500"
                  step="50"
                  value={autopilot.baseCounterFloor}
                  onChange={(e) => setAutopilot({ ...autopilot, baseCounterFloor: Number(e.target.value) })}
                  onMouseUp={() => handleSaveAutopilot(autopilot)}
                  className="w-full accent-sky-400 cursor-pointer"
                />
                <span className="text-[9px] text-zinc-500 font-sans block">Automated counter-offers sent for bids between counter and accept floor.</span>
              </div>

              <div className="pt-2 border-t border-zinc-800 space-y-2">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-[11px] text-zinc-300 font-bold">Auto Higher-Tier Upgrades</span>
                  <input
                    type="checkbox"
                    checked={autopilot.allowTierUpgrade}
                    onChange={(e) => handleSaveAutopilot({ ...autopilot, allowTierUpgrade: e.target.checked })}
                    className="h-4 w-4 rounded bg-black border-zinc-700 text-[#a3e635] focus:ring-0"
                  />
                </label>
                <p className="text-[9px] text-zinc-500 font-sans">
                  Automatically upgrades traveler to Deluxe/Executive if Standard is sold out and vacancy {'>'} 40%.
                </p>
              </div>

              <div className="pt-2 border-t border-zinc-800">
                <label className="block text-[11px] font-bold text-zinc-300 mb-1">Default Counter Perk</label>
                <select
                  value={autopilot.defaultPerk}
                  onChange={(e) => handleSaveAutopilot({ ...autopilot, defaultPerk: e.target.value })}
                  className="w-full bg-black/80 border border-zinc-700 rounded-xl p-2 text-xs text-white outline-none"
                >
                  <option value="Complimentary Buffet Breakfast">Complimentary Buffet Breakfast</option>
                  <option value="Free Late Checkout (2 PM)">Free Late Checkout (2 PM)</option>
                  <option value="Welcome Drink & High-Speed WiFi">Welcome Drink & High-Speed WiFi</option>
                </select>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
