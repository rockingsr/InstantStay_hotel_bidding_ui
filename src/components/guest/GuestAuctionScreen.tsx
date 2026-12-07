// GuestAuctionScreen.tsx — 60-second live reverse-auction offer feed (Warm Luxury Hospitality Theme)
import { Clock, Star, Gift, Sparkles, CheckCircle2, ShieldCheck, MapPin } from 'lucide-react';
import type { DiscoveryLocation, LiveOffer } from './types';

interface GuestAuctionScreenProps {
  bidPrice: number;
  setBidPrice: (p: number) => void;
  selectedLocation: DiscoveryLocation;
  auctionTimeLeft: number;
  liveOffers: LiveOffer[];
  recounterSentMap: Record<string, number>;
  recounterOpenForId: string | null;
  setRecounterOpenForId: (id: string | null) => void;
  recounterPrice: string;
  setRecounterPrice: (p: string) => void;
  handleInitiatePayment: (offer: LiveOffer) => Promise<void>;
  handleSendRecounter: (offer: LiveOffer) => Promise<void>;
  isProcessingPayment: boolean;
}

export default function GuestAuctionScreen({
  bidPrice,
  selectedLocation,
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
    <div className="flex-1 flex flex-col p-3.5 space-y-3.5 overflow-y-auto bg-[#FAF7F2]">
      {/* Live Auction Status Card */}
      <div className="p-4 rounded-2xl bg-white border border-[#E7E0D5] flex items-center justify-between shadow-xs">
        <div className="min-w-0 pr-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#1F6F54]">
            <span className="w-2 h-2 rounded-full bg-[#1F6F54]" />
            <span>Reverse Auction Active</span>
          </div>
          <div className="text-lg font-bold text-[#1C1917] font-mono tabular-nums mt-0.5">
            Your Bid: ₹{bidPrice.toLocaleString('en-IN')}
          </div>
          <p className="text-xs text-[#57534E] truncate">
            {selectedLocation.name} · {selectedLocation.radiusKm} km radius
          </p>
        </div>

        <div className="text-right shrink-0 pl-3 border-l border-[#E7E0D5]">
          <div className="flex items-center justify-end gap-1 text-2xl font-bold font-mono tabular-nums text-[#C25E3A]">
            <Clock className="w-4 h-4" />
            <span>{auctionTimeLeft}s</span>
          </div>
          <span className="text-[11px] text-[#57534E] font-mono tabular-nums">
            {liveOffers.length} {liveOffers.length === 1 ? 'offer' : 'offers'}
          </span>
        </div>
      </div>

      {/* Live Offers Stack */}
      <div className="space-y-3 flex-1">
        {liveOffers.length === 0 ? (
          <div className="bg-white border border-[#E7E0D5] rounded-2xl p-8 text-center space-y-2.5">
            <div className="w-10 h-10 border-2 border-[#C25E3A] border-t-transparent rounded-full animate-spin mx-auto" />
            <h3 className="font-serif-display text-lg font-bold text-[#1C1917]">
              Notifying nearby hotel front desks
            </h3>
            <p className="text-xs text-[#57534E] max-w-xs mx-auto leading-relaxed">
              Partner properties within {selectedLocation.radiusKm} km are reviewing your offer. Live acceptances and counter-offers stream here in real time.
            </p>
          </div>
        ) : (
          liveOffers.map((offer) => {
            const isInstant = offer.type === 'instant';
            const isUpgraded = Boolean(offer.auto_upgraded || offer.is_complimentary_upgrade);
            const distText =
              typeof offer.distance_km === 'number'
                ? `${offer.distance_km.toFixed(1)} km`
                : offer.hotel.distance;
            const perks = offer.perks?.length ? offer.perks : offer.perk ? [offer.perk] : [];

            return (
              <div
                key={offer.id}
                className="bg-white border border-[#E7E0D5] rounded-2xl p-4 space-y-3 shadow-xs"
              >
                {/* Top Row: Offer Type & Hotel Identity */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                          isInstant
                            ? 'bg-[#1F6F54]/10 text-[#1F6F54]'
                            : 'bg-[#B45309]/10 text-[#B45309]'
                        }`}
                      >
                        {isInstant ? 'Bid Accepted' : 'Counter Offer'}
                      </span>

                      {isUpgraded && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#C25E3A]/10 text-[#C25E3A]">
                          <Sparkles className="w-3 h-3" />
                          Complimentary Upgrade
                          {offer.allocated_room_type ? ` → ${offer.allocated_room_type}` : ''}
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-[#1C1917] leading-snug">
                      {offer.hotel.name}
                    </h3>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                      <span className="inline-flex items-center gap-0.5 text-[#B45309] font-semibold">
                        <Star className="w-3.5 h-3.5 fill-[#B45309]" />
                        {offer.hotel.rating.toFixed(1)}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <MapPin className="w-3 h-3 text-[#C25E3A]" />
                        {distText}
                      </span>
                      <span>·</span>
                      <span>{offer.allocated_room_type || offer.hotel.roomType}</span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-2xl font-bold font-mono tabular-nums text-[#1C1917]">
                      ₹{offer.price.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-[#57534E]">
                      {offer.ttl}s left
                    </div>
                  </div>
                </div>

                {/* Complimentary Perks */}
                {perks.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] flex items-start gap-2 text-xs text-[#1C1917]">
                    <Gift className="w-3.5 h-3.5 text-[#C25E3A] shrink-0 mt-0.5" />
                    <span className="leading-snug">{perks.join(' · ')}</span>
                  </div>
                )}

                {/* Offer TTL bar */}
                <div className="h-1 w-full bg-[#F3EDE2] rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-1000 ${
                      isInstant ? 'bg-[#1F6F54]' : 'bg-[#C25E3A]'
                    }`}
                    style={{ width: `${Math.min(100, (offer.ttl / offer.maxTtl) * 100)}%` }}
                  />
                </div>

                {/* Action Row */}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isProcessingPayment}
                    onClick={() => handleInitiatePayment(offer)}
                    className="flex-1 min-h-[44px] py-2.5 px-3.5 rounded-xl bg-[#C25E3A] hover:bg-[#A64B2A] disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs active:scale-[0.99] transition cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span className="font-mono tabular-nums">
                      Lock Room · ₹{offer.price.toLocaleString('en-IN')}
                    </span>
                  </button>

                  {!isInstant && (
                    <button
                      type="button"
                      onClick={() => {
                        setRecounterOpenForId(recounterOpenForId === offer.id ? null : offer.id);
                        setRecounterPrice(String(Math.max(1200, offer.price - 150)));
                      }}
                      className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] hover:bg-[#F3EDE2] border border-[#E7E0D5] text-[#1C1917] font-semibold text-xs transition cursor-pointer"
                    >
                      Counter
                    </button>
                  )}
                </div>

                {/* Recounter Drawer */}
                {recounterOpenForId === offer.id && (
                  <div className="pt-2 border-t border-[#E7E0D5] flex items-center gap-2">
                    <input
                      type="number"
                      min={1200}
                      max={7800}
                      value={recounterPrice}
                      onChange={(e) => setRecounterPrice(e.target.value)}
                      placeholder="Your counter (₹)"
                      className="flex-1 h-10 bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl px-3 text-sm font-mono tabular-nums text-[#1C1917] outline-none focus:border-[#C25E3A]"
                    />
                    <button
                      type="button"
                      onClick={() => handleSendRecounter(offer)}
                      className="h-10 px-4 rounded-xl bg-[#1C1917] text-white text-xs font-bold hover:bg-[#292524] cursor-pointer"
                    >
                      Send
                    </button>
                  </div>
                )}

                {recounterSentMap[offer.hotel.id] && (
                  <div className="flex items-center gap-1.5 text-xs text-[#1F6F54] font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span className="font-mono tabular-nums">
                      Counter ₹{recounterSentMap[offer.hotel.id].toLocaleString('en-IN')} sent to front desk
                    </span>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
