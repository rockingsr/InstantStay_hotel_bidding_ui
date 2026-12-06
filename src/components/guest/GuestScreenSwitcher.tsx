// GuestScreenSwitcher.tsx — Navigation switcher for guest portal
import { Link } from 'react-router-dom';
import { Search, Compass, Radio, Navigation, CalendarX } from 'lucide-react';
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
  // Discovery/booking screens (always visible)
  const primaryTabs: { key: GuestScreenType; label: string; icon: typeof Search }[] = [
    { key: 'home', label: 'Search', icon: Search },
    { key: 'bookings', label: 'Bookings', icon: CalendarX },
  ];

  // Auction flow screens (only show when on map or auction)
  const auctionTabs: { key: GuestScreenType; label: string; icon: typeof Compass }[] = [
    { key: 'map', label: 'Map & Bid', icon: Compass },
    { key: 'auction', label: 'Live Auction', icon: Radio },
    { key: 'enroute', label: 'En-Route', icon: Navigation },
  ];

  // Show auction tabs only when the user is on a map/auction/enroute screen
  const isAuctionFlow = ['map', 'auction', 'enroute'].includes(guestScreen);

  return (
    <div className="bg-[#0a0d14] border-b border-zinc-800/80">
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
            className={`flex-1 py-2 px-3 text-[10px] font-semibold flex items-center justify-center gap-1 transition border-b-2 ${
              guestScreen === tab.key
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <tab.icon className="w-3.5 h-3.5" />
            <span>{tab.label}</span>
          </Link>
        ))}
      </div>

      {/* Auction sub-tabs — only visible on map/auction/enroute */}
      {isAuctionFlow && (
        <div className="flex px-2 pt-1 pb-1.5 gap-1">
          {auctionTabs.map((tab) => (
            <Link
              key={tab.key}
              to={SCREEN_ROUTES[tab.key]}
              onClick={(e) => {
                e.preventDefault();
                setGuestScreen(tab.key);
              }}
              className={`flex-1 py-1 px-1.5 rounded-lg text-[10px] font-semibold flex items-center justify-center gap-0.5 transition ${
                guestScreen === tab.key
                  ? 'bg-zinc-800 text-[#a3e635] border border-[#a3e635]/40'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <tab.icon className="w-3 h-3" />
              <span>{tab.label}</span>
              {tab.key === 'auction' && liveOffers.length > 0 && (
                <span className="px-1 py-0 rounded-full bg-[#a3e635] text-black text-[8px] font-black">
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
