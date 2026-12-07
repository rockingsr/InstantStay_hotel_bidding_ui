import { describe, test, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import PartnerHeader from './components/PartnerHeader';
import PartnerHomeScreen from './components/partner-mobile/PartnerHomeScreen';
import PartnerBookingsScreen from './components/partner-mobile/PartnerBookingsScreen';
import PartnerSettingsScreen from './components/partner-mobile/PartnerSettingsScreen';
import GuestHeader from './components/guest/GuestHeader';
import GuestScreenSwitcher from './components/guest/GuestScreenSwitcher';

describe('SPA <Link> and useNavigate navigation', () => {
  beforeEach(() => {
    sessionStorage.clear();
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ bookings: [], count: 0, revenue_paise: 0 }),
    }) as unknown as typeof fetch;
  });

  test('PartnerHeader renders <Link> hrefs for hub, mobile, and onboard', () => {
    render(
      <MemoryRouter initialEntries={['/partner']}>
        <PartnerHeader
          allProperties={[]}
          propertyId="prop_bly_01"
          setPropertyId={vi.fn()}
          propertyName="Hotel Test"
          activeClerk="Desk"
          userRole="hotel_staff"
          wsConnected={true}
          audioChime={true}
          setAudioChime={vi.fn()}
          autopilot={{
            enabled: true,
            baseAcceptFloor: 2600,
            baseCounterFloor: 2200,
            absoluteMinFloor: 1850,
            allowTierUpgrade: true,
            defaultPerk: 'Breakfast',
          }}
          handleSaveAutopilot={vi.fn()}
          setShowPinModal={vi.fn()}
        />
      </MemoryRouter>,
    );

    const launchpadLink = screen.getByRole('link', { name: /launchpad/i });
    const mobileLink = screen.getByRole('link', { name: /mobile/i });
    const onboardLink = screen.getByRole('link', { name: /onboard/i });

    expect(launchpadLink.getAttribute('href')).toBe('/hub');
    expect(mobileLink.getAttribute('href')).toBe('/partner-mobile/home');
    expect(onboardLink.getAttribute('href')).toBe('/partner/onboard');
  });

  test('Partner mobile screens navigate between home, bookings, and settings via Links', () => {
    render(
      <MemoryRouter initialEntries={['/partner-mobile/home']}>
        <Routes>
          <Route path="/partner-mobile/home" element={<PartnerHomeScreen partnerToken="tok" />} />
          <Route path="/partner-mobile/bookings" element={<PartnerBookingsScreen partnerToken="tok" />} />
          <Route path="/partner-mobile/settings" element={<PartnerSettingsScreen partnerToken="tok" />} />
        </Routes>
      </MemoryRouter>,
    );

    const bookingsLink = screen.getByRole('link', { name: /bookings$/i });
    expect(bookingsLink.getAttribute('href')).toBe('/partner-mobile/bookings');
    fireEvent.click(bookingsLink);

    expect(screen.getByRole('heading', { name: /bookings/i })).toBeTruthy();

    const settingsLink = screen.getByRole('link', { name: /settings$/i });
    expect(settingsLink.getAttribute('href')).toBe('/partner-mobile/settings');
    fireEvent.click(settingsLink);

    expect(screen.getByRole('heading', { name: /^settings$/i })).toBeTruthy();
    expect(screen.getByRole('link', { name: /manage on desktop/i }).getAttribute('href')).toBe('/partner');
  });

  test('GuestHeader and GuestScreenSwitcher render SPA <Link> navigation', () => {
    const setGuestScreen = vi.fn();
    render(
      <MemoryRouter initialEntries={['/guest']}>
        <GuestHeader
          onBackToHub={vi.fn()}
          isGuestLoggedIn={true}
          guestPhone="9876543210"
          showOtpModal={false}
          setShowOtpModal={vi.fn()}
          handleTriggerInstall={vi.fn()}
          showInstallHelp={false}
          setShowInstallHelp={vi.fn()}
          wsStatus="connected"
          onLogout={vi.fn()}
        />
        <GuestScreenSwitcher guestScreen="map" setGuestScreen={setGuestScreen} liveOffers={[]} />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: /search/i }).getAttribute('href')).toBe('/guest/home');
    expect(screen.getByRole('link', { name: /bookings/i }).getAttribute('href')).toBe('/guest/bookings');
    expect(screen.getByRole('link', { name: /map & bid/i }).getAttribute('href')).toBe('/guest');
    expect(screen.getByRole('link', { name: /live auction/i }).getAttribute('href')).toBe('/guest/auction');
    expect(screen.getByRole('link', { name: /en-route/i }).getAttribute('href')).toBe('/guest/enroute');

    fireEvent.click(screen.getByRole('link', { name: /bookings/i }));
    expect(setGuestScreen).toHaveBeenCalledWith('bookings');
  });
});
