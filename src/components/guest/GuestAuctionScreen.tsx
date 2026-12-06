// GuestAuctionScreen.tsx — Live auction screen with offers and re-counter
import { Radio, Sparkles, CheckCircle2, CreditCard } from 'lucide-react';
import type { LiveOffer, HexZone } from './types';

interface GuestAuctionScreenProps {
  bidPrice: number;
  setBidPrice: (price: number) => void;
  selectedHex: HexZone;
  auctionTimeLeft: number;
  liveOffers: LiveOffer[];
  recounterSentMap: Record<string, number>;
  recounterOpenForId: string | null;
  setRecounterOpenForId: (id: string | null) => void;
  recounterPrice: number | null;
  setRecounterPrice: (price: number | null) => void;
  handleInitiatePayment: (offer: LiveOffer) => Promise<void>;
  handleSendRecounter: (offer: LiveOffer) => Promise<void>;
  isProcessingPayment: boolean;
}

export default function GuestAuctionScreen({
  bidPrice,
  setBidPrice: _setBidPrice,
  selectedHex,
  auctionTimeLeft,
  liveOffers,
  recounterSentMap,
  recounterOpenForId,
  setRecounterOpenForId,
  recounterPrice,
  setRecounterPrice,
  handleInitiatePayment,
  handleSendRecounter,
  isProcessingPayment,
}: GuestAuctionScreenProps) {
  return (
    <div className="flex-1 flex flex-col justify-between p-3 space-y-3 overflow-y-auto">
      <div className="p-3 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-between">
        <div>
          <span className="text-xs font-bold text-white block">Broadcasting ₹{bidPrice.toLocaleString()}</span>
          <span className="text-[10px] text-zinc-400 font-mono">Zone: {selectedHex.name}</span>
        </div>
        <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-zinc-800 text-[#a3e635]">
          00:{String(auctionTimeLeft).padStart(2, '0')}
        </span>
      </div>

      <div className="flex-1 space-y-2.5">
        {liveOffers.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center text-center p-6 border border-dashed border-zinc-800 rounded-2xl">
            <Radio className="w-8 h-8 text-[#a3e635] mb-2 animate-pulse" />
            <h4 className="text-sm font-bold text-white">Pinging {selectedHex.hotelsCount} Hotels in H3 Zone...</h4>
            <p className="text-xs text-zinc-400 mt-1">Waiting for hotel desks to accept or counter your offer.</p>
          </div>
        ) : (
          liveOffers.map((offer) => {
            const isInstant = offer.type === 'instant';
            const ttlPercent = Math.round((offer.ttl / offer.maxTtl) * 100);
            return (
              <div
                key={offer.id}
                className={`p-3.5 rounded-2xl border transition-all ${
                  isInstant ? 'bg-gradient-to-b from-lime-950/40 to-zinc-900 border-[#a3e635]' : 'bg-zinc-900 border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`text-[10px] font-mono uppercase font-bold px-2 py-0.5 rounded ${
                    isInstant ? 'bg-[#a3e635] text-black' : 'bg-sky-500/20 text-sky-300'
                  }`}>
                    {isInstant ? '⚡ INSTANT MATCH' : '💬 HOTEL COUNTER'}
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400">TTL: {offer.ttl}s</span>
                </div>

                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-white">{offer.hotel.name}</h4>
                    <p className="text-[11px] text-zinc-400">⭐ {offer.hotel.rating} • {offer.hotel.distance} ({offer.hotel.eta})</p>
                    <span className="text-[10px] font-mono text-zinc-300 bg-zinc-800 px-1.5 py-0.5 rounded mt-1 inline-block">
                      {offer.hotel.roomType}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-xl font-black font-mono text-white">₹{offer.price.toLocaleString()}</span>
                    <span className="block text-[10px] text-zinc-500 line-through">₹{offer.hotel.basePrice}</span>
                  </div>
                </div>

                {/* Complimentary Tier Upgrade Badge */}
                {offer.is_complimentary_upgrade && (
                  <div className="mt-2.5 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-emerald-950/80 via-amber-950/40 to-emerald-950/80 border border-emerald-500/50 text-emerald-300 text-[11px] font-semibold flex items-center gap-1.5 shadow-sm">
                    <span className="text-amber-400">🚀</span>
                    <span>
                      <strong className="text-emerald-200">FREE UPGRADE:</strong> Allocated {offer.allocated_room_type ?? 'Executive'} Room at {offer.requested_room_type ?? 'Deluxe'} Price
                    </span>
                  </div>
                )}

                {offer.perk && (
                  <div className="mt-2 px-2 py-1 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{offer.perk}</span>
                  </div>
                )}

                <div className="mt-2 h-1 w-full bg-zinc-800 rounded-full overflow-hidden">
                  <div className={`h-full ${offer.ttl < 15 ? 'bg-rose-500' : 'bg-[#a3e635]'}`} style={{ width: `${ttlPercent}%` }} />
                </div>

                <div className="mt-3 space-y-2">
                  <button
                    type="button"
                    onClick={() => handleInitiatePayment(offer)}
                    disabled={isProcessingPayment}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#a3e635] to-emerald-400 hover:opacity-95 text-black font-black text-xs flex items-center justify-center gap-1.5 shadow-lg active:scale-95 cursor-pointer transition disabled:opacity-50"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>LOCK & PAY ₹{recounterSentMap[offer.id] ?? offer.price} (UPI)</span>
                  </button>

                  {!isInstant && (
                    <div>
                      {recounterSentMap[offer.id] ? (
                        <div className="p-2 rounded-xl bg-emerald-950/80 border border-emerald-600/60 text-emerald-300 text-[11px] font-mono text-center flex items-center justify-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Re-counter ₹{recounterSentMap[offer.id]} broadcasted to desk!</span>
                        </div>
                      ) : recounterOpenForId === offer.id ? (
                        <div className="p-3 bg-black/90 border border-zinc-700 rounded-xl space-y-2 animate-in fade-in">
                          <div className="flex justify-between items-center text-xs font-mono">
                            <span className="text-zinc-400">Target Middle Price:</span>
                            <strong className="text-[#a3e635] font-black text-sm">
                              ₹{recounterPrice ?? Math.round((bidPrice + offer.price) / 2)}
                            </strong>
                          </div>
                          <input
                            type="range"
                            min={bidPrice}
                            max={offer.price}
                            step="50"
                            value={recounterPrice ?? Math.round((bidPrice + offer.price) / 2)}
                            onChange={(e) => setRecounterPrice(Number(e.target.value))}
                            className="w-full accent-[#a3e635] cursor-pointer"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setRecounterOpenForId(null)}
                              className="px-3 py-1 rounded-lg bg-zinc-800 text-zinc-400 text-xs font-mono"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSendRecounter(offer)}
                              className="flex-1 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-black font-mono font-bold text-xs"
                            >
                              Send Re-counter to Desk
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setRecounterOpenForId(offer.id);
                            setRecounterPrice(Math.round((bidPrice + offer.price) / 2));
                          }}
                          className="w-full py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-mono font-bold text-xs flex items-center justify-center gap-1.5 border border-zinc-700 transition"
                        >
                          <span>🤝 Meet in the Middle (₹{Math.round((bidPrice + offer.price) / 2)})</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
