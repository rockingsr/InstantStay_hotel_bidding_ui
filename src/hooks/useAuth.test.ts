import { describe, test, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useAuth } from './useAuth';

describe('useAuth', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  test('loginGuest updates guestToken across hook consumers', () => {
    const first = renderHook(() => useAuth());
    const second = renderHook(() => useAuth());

    expect(first.result.current.guestToken).toBeNull();
    expect(second.result.current.guestToken).toBeNull();

    act(() => {
      first.result.current.loginGuest('guest-jwt-1');
    });

    expect(sessionStorage.getItem('instay_guest_token')).toBe('guest-jwt-1');
    expect(first.result.current.guestToken).toBe('guest-jwt-1');
    expect(second.result.current.guestToken).toBe('guest-jwt-1');
  });

  test('loginPartner updates token, phone, and propertyId', () => {
    const { result } = renderHook(() => useAuth());

    act(() => {
      result.current.loginPartner('partner-jwt-1', '9876543210', 'prop_bly_01');
    });

    expect(result.current.partnerToken).toBe('partner-jwt-1');
    expect(result.current.partnerPhone).toBe('9876543210');
    expect(result.current.partnerPropertyId).toBe('prop_bly_01');
  });

  test('loginAdmin and logout manage session state cleanly', () => {
    const { result } = renderHook(() => useAuth());

    act(() => {
      result.current.loginGuest('g-tok');
      result.current.loginPartner('p-tok', '9876543210', 'prop_1');
      result.current.loginAdmin('a-tok', 'ops@instay.in');
    });

    expect(result.current.adminToken).toBe('a-tok');
    expect(sessionStorage.getItem('instay_admin_email')).toBe('ops@instay.in');

    act(() => {
      result.current.logout();
    });

    expect(result.current.guestToken).toBeNull();
    expect(result.current.partnerToken).toBeNull();
    expect(result.current.partnerPhone).toBeNull();
    expect(result.current.partnerPropertyId).toBeNull();
    expect(result.current.adminToken).toBeNull();
    expect(sessionStorage.getItem('instay_admin_email')).toBeNull();
  });
});
