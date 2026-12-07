// GuestScreenSwitcher.tsx — Navigation switcher for guest portal (Warm Luxury Light Theme)
import { Link } from 'react-router-dom';
import { Search, Compass, Radio, Navigation, Calendar } from 'lucide-react';
import type { LiveOffer, GuestScreenType } from './types';

interface GuestScreenSwitcherProps {
  guestScreen: GuestScreenType;
  setGuestScreen: (screen: GuestScreenType) => void;
  liveOffers: LiveOffer[];
}

const SCREEN_ROUTES: Record<GuestScreenType, string> = {
  home: '/guest/home',
  bookings: '/guest/bookings',
  map: '/guest',
  auction: '/guest/auction',
  enroute: '/guest/enroute',
  hotel_detail: '/guest/home',
};

export default function GuestScreenSwitcher({
  guestScreen,
  setGuestScreen,
  liveOffers,
}: GuestScreenSwitcherProps) {
  const primaryTabs: { key: GuestScreenType; label: string; icon: typeof Search }[] = [
    { key: 'home', label: 'Search', icon: Search },
    { key: 'bookings', label: 'Bookings', icon: Calendar },
  ];

  const auctionTabs: { key: GuestScreenType; label: string; icon: typeof Compass }[] = [
    { key: 'map', label: 'Map & Bid', icon: Compass },
    { key: 'auction', label: 'Live Auction', icon: Radio },
    { key: 'enroute', label: 'En-Route', icon: Navigation },
  ];

  const isAuctionFlow = ['map', 'auction', 'enroute'].includes(guestScreen);

  return (
    <div className="bg-white border-b border-[#E7E0D5]">
      {/* Primary nav — Search & Bookings */}
      <div className="flex">
        {primaryTabs.map((tab) => (
          <Link
            key={tab.key}
            to={SCREEN_ROUTES[tab.key]}
            onClick={(e) => {
              e.preventDefault();
              setGuestScreen(tab.key);
            }}
            className={`flex-1 py-2.5 px-3 text-xs font-semibold flex items-center justify-center gap-1.5 transition border-b-2 ${
              guestScreen === tab.key
                ? 'border-[#C25E3A] text-[#C25E3A]'
                : 'border-transparent text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <tab.icon className="w-3.5 h-3.5" />
            <span>{tab.label}</span>
          </Link>
        ))}
      </div>

      {/* Auction sub-tabs */}
      {isAuctionFlow && (
        <div className="flex px-3 py-2 gap-1.5 bg-[#FAF7F2] border-t border-[#E7E0D5]">
          {auctionTabs.map((tab) => (
            <Link
              key={tab.key}
              to={SCREEN_ROUTES[tab.key]}
              onClick={(e) => {
                e.preventDefault();
                setGuestScreen(tab.key);
              }}
              className={`flex-1 py-2 px-2 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 transition ${
                guestScreen === tab.key
                  ? 'bg-white text-[#C25E3A] border border-[#E7E0D5] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              <tab.icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {tab.key === 'auction' && liveOffers.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#C25E3A] text-white text-[9px] font-mono tabular-nums font-bold">
                  {liveOffers.length}
                </span>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
