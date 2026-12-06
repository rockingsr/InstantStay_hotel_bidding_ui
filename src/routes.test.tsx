import { describe, test, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AppRoutes from './routes';

vi.mock('./components/GuestApp', () => ({
  default: ({ onBackToHub }: { onBackToHub?: () => void }) => (
    <div>
      <h1>Guest Portal View</h1>
      <button onClick={onBackToHub}>Back Hub</button>
    </div>
  ),
}));

vi.mock('./components/PartnerConsole', () => ({
  default: ({ onBackToHub }: { onBackToHub?: () => void }) => (
    <div>
      <h1>Partner Console View</h1>
      <button onClick={onBackToHub}>Back Hub</button>
    </div>
  ),
}));

vi.mock('./components/AdminDashboard', () => ({
  default: ({ onBackToHub }: { onBackToHub?: () => void }) => (
    <div>
      <h1>Admin Dashboard View</h1>
      <button onClick={onBackToHub}>Back Hub</button>
    </div>
  ),
}));

describe('AppRoutes', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  test('redirects /guest to /guest/login when unauthenticated', async () => {
    render(
      <MemoryRouter initialEntries={['/guest']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /instay guest/i })).toBeTruthy();
  });

  test('renders login pages on /guest/login, /partner/login, /admin/login even when tokens exist', async () => {
    sessionStorage.setItem('instay_guest_token', 'valid-guest-token');
    sessionStorage.setItem('instay_partner_token', 'valid-partner-token');
    sessionStorage.setItem('instay_partner_phone', '9876543210');
    sessionStorage.setItem('instay_admin_token', 'valid-admin-token');

    const { unmount } = render(
      <MemoryRouter initialEntries={['/guest/login']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: /instay guest/i })).toBeTruthy();
    unmount();

    const partnerView = render(
      <MemoryRouter initialEntries={['/partner/login']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: /partner desk/i })).toBeTruthy();
    partnerView.unmount();

    render(
      <MemoryRouter initialEntries={['/admin/login']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: /admin control/i })).toBeTruthy();
  });

  test('renders GuestApp on /guest sub-paths when guest token exists', async () => {
    sessionStorage.setItem('instay_guest_token', 'valid-guest-token');

    render(
      <MemoryRouter initialEntries={['/guest/home']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /guest portal view/i })).toBeTruthy();
  });

  test('renders GuestApp on /guest when guest token exists and navigates back to hub', async () => {
    sessionStorage.setItem('instay_guest_token', 'valid-guest-token');

    render(
      <MemoryRouter initialEntries={['/guest']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /guest portal view/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /back hub/i }));
    expect(
      await screen.findByRole('heading', { name: /production 3-sided bidding exchange/i }),
    ).toBeTruthy();
  });

  test('redirects /partner to /partner/login when unauthenticated', async () => {
    render(
      <MemoryRouter initialEntries={['/partner']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /partner desk/i })).toBeTruthy();
  });

  test('renders PartnerConsole on /partner when token and phone exist', async () => {
    sessionStorage.setItem('instay_partner_token', 'valid-partner-token');
    sessionStorage.setItem('instay_partner_phone', '9876543210');

    render(
      <MemoryRouter initialEntries={['/partner']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /partner console view/i })).toBeTruthy();
  });

  test('redirects /admin to /admin/login when unauthenticated', async () => {
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /admin control/i })).toBeTruthy();
  });

  test('renders AdminDashboard on /admin when admin token exists', async () => {
    sessionStorage.setItem('instay_admin_token', 'valid-admin-token');

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /admin dashboard view/i })).toBeTruthy();
  });

  test('redirects unknown paths to /hub and launches portal routes cleanly', async () => {
    render(
      <MemoryRouter initialEntries={['/unknown-path']}>
        <AppRoutes />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', { name: /production 3-sided bidding exchange/i }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /launch app/i }));
    expect(await screen.findByRole('heading', { name: /instay guest/i })).toBeTruthy();
  });
});
