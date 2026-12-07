// PartnerOrderBook.jsx — Live incoming guest bids queue + OTA sync logs (Warm Luxury Light Theme)
import React from 'react';
import {
  Radar,
  Clock,
  CheckCircle2,
  XCircle,
  TrendingUp,
  Gift,
  ShieldAlert,
} from 'lucide-react';
import CounterOfferModal from './CounterOfferModal';

export default function PartnerOrderBook({
  activeTab,
  setActiveTab,
  bids,
  setBids,
  propertyId,
  otaConflicts,
  autopilot,
  selectedBidForCounter,
  setSelectedBidForCounter,
  handleAction,
  handleSendCounterOffer,
}) {
  return (
    <div className="lg:col-span-2 space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3 bg-white border border-[#E7E0D5] px-4 py-3.5 rounded-2xl shadow-xs">
        <div className="flex items-center gap-2.5">
          <Radar className="h-4 w-4 text-[#C25E3A]" />
          <h2 className="font-serif text-lg font-semibold text-[#1C1917]">
            Live Incoming Bids ({bids.length})
          </h2>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('yield')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition border ${
              activeTab === 'yield'
                ? 'bg-[#C25E3A] text-white border-[#C25E3A]'
                : 'bg-[#FAF7F2] text-[#57534E] border-[#E7E0D5] hover:text-[#1C1917]'
            }`}
          >
            Order Book
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('conflicts')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition border relative ${
              activeTab === 'conflicts'
                ? 'bg-[#1C1917] text-white border-[#1C1917]'
                : 'bg-[#FAF7F2] text-[#57534E] border-[#E7E0D5] hover:text-[#1C1917]'
            }`}
          >
            OTA Sync Logs ({otaConflicts.length})
            {otaConflicts.length > 0 && (
              <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-[#B45309]" />
            )}
          </button>
        </div>
      </div>

      {/* Tab 1: Live Bids Queue */}
      {activeTab === 'yield' && (
        <div className="space-y-3">
          {bids.length === 0 ? (
            <div className="bg-white border border-[#E7E0D5] rounded-2xl p-12 text-center shadow-xs">
              <Clock className="h-10 w-10 mx-auto mb-3 text-[#A8A29E]" />
              <p className="font-serif text-lg font-semibold text-[#1C1917]">
                Listening for live guest bids nearby...
              </p>
              <p className="text-xs mt-1 text-[#57534E] max-w-md mx-auto leading-relaxed">
                When travelers broadcast room offers within your city radius, they appear here in real time with 60-second countdown timers.
              </p>
            </div>
          ) : (
            bids.map((bid) => (
              <div
                key={bid.auction_id}
                className="bg-white border border-[#E7E0D5] hover:border-[#C25E3A]/60 rounded-2xl p-4 shadow-xs transition"
              >
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-[#1C1917] text-sm">{bid.guest_name}</h3>
                      <span className="text-[11px] bg-amber-50 border border-amber-200 text-[#B45309] px-2 py-0.5 rounded-md font-mono font-semibold tabular-nums">
                        ★ {bid.guest_rating}
                      </span>
                      {bid.is_upgrade && (
                        <span className="text-[10px] bg-[#1F6F54]/10 text-[#1F6F54] border border-[#1F6F54]/20 px-2 py-0.5 rounded-md font-semibold">
                          Complimentary Upgrade → {bid.allocated_room}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#57534E] mt-1">
                      {bid.distance_km} km away • Arriving ~{bid.eta_mins} mins • Requested{' '}
                      <strong className="text-[#1C1917]">{bid.requested_room}</strong>
                    </p>
                  </div>

                  <div className="text-right font-mono tabular-nums">
                    <div className="text-2xl font-bold text-[#1F6F54]">
                      ₹{Number(bid.bid_amount || 0).toLocaleString('en-IN')}
                    </div>
                    <div className="text-[11px] text-[#78716C]">
                      Market Avg: ₹{Number(bid.market_avg || 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                {/* TTL Progress Bar */}
                <div className="mb-4">
                  <div className="flex justify-between text-[11px] font-mono text-[#57534E] mb-1 tabular-nums">
                    <span>Auction Window</span>
                    <span className="text-[#B45309] font-semibold">
                      {bid.ttl_remaining}s remaining
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#F3EDE3] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#C25E3A] transition-all duration-1000"
                      style={{ width: `${Math.min(100, (bid.ttl_remaining / 60) * 100)}%` }}
                    />
                  </div>
                </div>

                {/* Front Desk Action Buttons (44px+ touch targets) */}
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#F3EDE3]">
                  <button
                    type="button"
                    onClick={() => handleAction(bid.auction_id, 'ACCEPT', bid.bid_amount, null, bid)}
                    className="flex-1 min-h-[44px] bg-[#1F6F54] hover:bg-[#175742] text-white py-2.5 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition tabular-nums"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Accept ₹{Number(bid.bid_amount || 0).toLocaleString('en-IN')}
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedBidForCounter(bid)}
                    className="flex-1 min-h-[44px] bg-[#C25E3A] hover:bg-[#A64B2A] text-white py-2.5 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
                  >
                    <TrendingUp className="h-4 w-4" />
                    Custom Counter
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleAction(
                        bid.auction_id,
                        'ACCEPT',
                        bid.bid_amount,
                        'Complimentary Buffet Breakfast',
                        bid
                      )
                    }
                    className="min-h-[44px] bg-[#FAF7F2] hover:border-[#C25E3A] text-[#1C1917] py-2.5 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border border-[#E7E0D5] transition"
                  >
                    <Gift className="h-4 w-4 text-[#B45309]" />
                    + Breakfast
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setBids?.((prev) => prev.filter((b) => b.auction_id !== bid.auction_id))
                    }
                    className="min-h-[44px] min-w-[44px] bg-white hover:bg-red-50 text-[#78716C] hover:text-red-700 p-2.5 rounded-xl border border-[#E7E0D5] hover:border-red-200 inline-flex items-center justify-center transition"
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
        <div className="bg-white border border-[#E7E0D5] rounded-2xl overflow-hidden shadow-xs">
          <div className="p-4 border-b border-[#E7E0D5] flex justify-between items-center bg-[#FAF7F2]/70">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[#B45309]" />
              <h3 className="font-semibold text-[#1C1917] text-xs">
                Two-Way Channel Manager Collision Logs
              </h3>
            </div>
            <span className="text-[10px] bg-amber-50 text-[#B45309] border border-amber-200 px-2.5 py-0.5 rounded-md font-semibold">
              Active
            </span>
          </div>

          {otaConflicts.length === 0 ? (
            <div className="p-10 text-center text-[#57534E] text-xs">
              <CheckCircle2 className="h-8 w-8 mx-auto mb-2 text-[#1F6F54]" />
              No inventory collisions detected with external channels.
            </div>
          ) : (
            <div className="divide-y divide-[#F3EDE3] text-xs">
              {otaConflicts.map((c, i) => (
                <div key={c.event_id || i} className="p-4 space-y-1.5">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] bg-[#FAF7F2] text-[#1C1917] px-2 py-0.5 rounded border border-[#E7E0D5] font-mono font-semibold">
                      {c.channel}
                    </span>
                    <span className="text-[11px] font-mono text-[#78716C]">
                      {new Date(c.timestamp).toLocaleTimeString('en-IN')}
                    </span>
                  </div>
                  <p className="text-[#1C1917] text-xs">{c.detail}</p>
                  <div className="flex items-center gap-1.5 text-[11px] text-[#1F6F54]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>
                      Resolution: <code className="font-mono">{c.collision_resolution}</code>
                    </span>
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
        propertyId={propertyId || ''}
        autopilotRules={autopilot}
        onSubmitCounter={handleSendCounterOffer}
      />
    </div>
  );
}
