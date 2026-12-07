import { useEffect, useCallback, useSyncExternalStore } from 'react';

type TokenType = string | null;

interface AuthSnapshot {
  guestToken: TokenType;
  partnerToken: TokenType;
  partnerPhone: TokenType;
  partnerPropertyId: TokenType;
  adminToken: TokenType;
}

const listeners = new Set<() => void>();

function readSnapshot(): AuthSnapshot {
  return {
    guestToken: sessionStorage.getItem('instay_guest_token'),
    partnerToken: sessionStorage.getItem('instay_partner_token'),
    partnerPhone: sessionStorage.getItem('instay_partner_phone'),
    partnerPropertyId: sessionStorage.getItem('instay_partner_property_id'),
    adminToken: sessionStorage.getItem('instay_admin_token'),
  };
}

let currentSnapshot: AuthSnapshot = readSnapshot();

function refreshSnapshot(): AuthSnapshot {
  const next = readSnapshot();
  if (
    next.guestToken !== currentSnapshot.guestToken ||
    next.partnerToken !== currentSnapshot.partnerToken ||
    next.partnerPhone !== currentSnapshot.partnerPhone ||
    next.partnerPropertyId !== currentSnapshot.partnerPropertyId ||
    next.adminToken !== currentSnapshot.adminToken
  ) {
    currentSnapshot = next;
  }
  return currentSnapshot;
}

function notifyListeners() {
  const prev = currentSnapshot;
  const next = refreshSnapshot();
  if (next !== prev) {
    listeners.forEach((listener) => listener());
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): AuthSnapshot {
  return refreshSnapshot();
}

export function useAuth() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (
        e.key === null ||
        e.key.startsWith('instay_')
      ) {
        notifyListeners();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const loginGuest = useCallback((token: string) => {
    sessionStorage.setItem('instay_guest_token', token);
    notifyListeners();
  }, []);

  const loginPartner = useCallback(
    (token: string, phone?: string, propertyId?: string) => {
      sessionStorage.setItem('instay_partner_token', token);
      if (phone) sessionStorage.setItem('instay_partner_phone', phone);
      if (propertyId) sessionStorage.setItem('instay_partner_property_id', propertyId);
      notifyListeners();
    },
    [],
  );

  const loginAdmin = useCallback((token: string, email?: string) => {
    sessionStorage.setItem('instay_admin_token', token);
    if (email) sessionStorage.setItem('instay_admin_email', email);
    notifyListeners();
  }, []);

  const logout = useCallback(() => {
    sessionStorage.removeItem('instay_guest_token');
    sessionStorage.removeItem('instay_partner_token');
    sessionStorage.removeItem('instay_admin_token');
    sessionStorage.removeItem('instay_partner_property_id');
    sessionStorage.removeItem('instay_partner_phone');
    sessionStorage.removeItem('instay_admin_email');
    notifyListeners();
  }, []);

  return {
    guestToken: snapshot.guestToken,
    partnerToken: snapshot.partnerToken,
    partnerPhone: snapshot.partnerPhone,
    partnerPropertyId: snapshot.partnerPropertyId,
    adminToken: snapshot.adminToken,
    loginGuest,
    loginPartner,
    loginAdmin,
    logout,
  };
}
