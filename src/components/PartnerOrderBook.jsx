// PartnerOrderBook.jsx — Live bids queue + OTA conflicts tabs
import React from 'react';
import {
  Radar, Clock, CheckCircle2, XCircle, TrendingUp, Gift,
  ShieldAlert
} from 'lucide-react';
import CounterOfferModal from './CounterOfferModal';

export default function PartnerOrderBook({
  activeTab,
  setActiveTab,
  bids,
  otaConflicts,
  autopilot,
  selectedBidForCounter,
  setSelectedBidForCounter,
  handleAction,
  handleSendCounterOffer,
}) {
  return (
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
                        {bid.guest_rating}
                      </span>
                      {bid.is_upgrade && (
                        <span className="text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-800 px-2 py-0.5 rounded font-mono font-bold">
                          Free Upgrade to {bid.allocated_room}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-1">
                      {bid.distance_km} km away • Arriving ~{bid.eta_mins} mins • Requested <strong className="text-zinc-200">{bid.requested_room}</strong>
                    </p>
                  </div>

                  <div className="text-right font-mono">
                    <div className="text-2xl font-black text-[#a3e635]">Rs.{bid.bid_amount}</div>
                    <div className="text-[10px] text-zinc-500">Market Avg: Rs.{bid.market_avg}</div>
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
                    onClick={() => handleAction(bid.auction_id, 'ACCEPT', bid.bid_amount, null, bid)}
                    className="flex-1 bg-[#a3e635] hover:bg-lime-300 text-black py-2.5 px-3 rounded-xl text-xs font-mono font-bold flex items-center justify-center gap-1.5 shadow active:scale-95 transition-all"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Accept Rs.{bid.bid_amount}
                  </button>

                  <button
                    onClick={() => setSelectedBidForCounter(bid)}
                    className="flex-1 bg-sky-500 hover:bg-sky-400 text-black py-2.5 px-3 rounded-xl text-xs font-mono font-bold flex items-center justify-center gap-1.5 shadow active:scale-95 transition-all"
                  >
                    <TrendingUp className="h-4 w-4" />
                    Custom Counter Tariff
                  </button>

                  <button
                    onClick={() => handleAction(bid.auction_id, 'ACCEPT', bid.bid_amount, 'Complimentary Buffet Breakfast', bid)}
                    className="bg-zinc-800 hover:bg-zinc-700 text-zinc-200 py-2.5 px-3 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 border border-zinc-700 active:scale-95 transition-all"
                  >
                    <Gift className="h-4 w-4 text-amber-400" />
                    + Free Breakfast
                  </button>

                  <button
                    onClick={() => setBids(prev => prev.filter(b => b.auction_id !== bid.auction_id))}
                    className="bg-zinc-900 hover:bg-red-950 text-zinc-400 hover:text-red-300 p-2.5 rounded-xl text-xs font-mono font-bold border border-zinc-800 hover:border-red-800 active:scale-95 transition-all"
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

      {/* Custom Counter Offer Modal */}
      <CounterOfferModal
        isOpen={Boolean(selectedBidForCounter)}
        onClose={() => setSelectedBidForCounter(null)}
        bid={selectedBidForCounter}
        propertyId={''}
        autopilotRules={autopilot}
        onSubmitCounter={handleSendCounterOffer}
      />
    </div>
  );
}
