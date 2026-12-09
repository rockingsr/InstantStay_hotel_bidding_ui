// usePartnerAppLogic.jsx — PartnerConsole business logic hook (v7.1 aligned, location-agnostic)
import { useState, useEffect, useCallback } from 'react';
import { API_BASE, buildApiHeaders, parseApiError, createAuthenticatedSocket } from '../config/api';

export function usePartnerAppLogic() {
  const [propertyId, setPropertyId] = useState(
    () => sessionStorage.getItem('instay_partner_property_id') || ''
  );
  const [propertyName, setPropertyName] = useState('InStay Partner Desk');
  const [allProperties, setAllProperties] = useState([]);
  const [staffToken, setStaffToken] = useState(
    () => sessionStorage.getItem('instay_partner_token') || ''
  );
  const [wsConnected, setWsConnected] = useState(false);
  const [activeTab, setActiveTab] = useState('yield');
  const [audioChime, setAudioChime] = useState(true);
  const [isArmed, setIsArmed] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [activeClerk, setActiveClerk] = useState('Front Desk Shift');
  const [userRole, setUserRole] = useState('hotel_staff');
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [selectedBidForCounter, setSelectedBidForCounter] = useState(null);
  const [allotmentConfirmed, setAllotmentConfirmed] = useState(false);
  const [confirmingAllotment, setConfirmingAllotment] = useState(false);
  const [propertyStatusBanner, setPropertyStatusBanner] = useState(null);

  const [roomInventory, setRoomInventory] = useState({
    Standard: { available: 5, total: 8 },
    Deluxe: { available: 6, total: 10 },
    Executive: { available: 3, total: 6 },
    Suite: { available: 2, total: 3 },
  });

  const [occupancy, setOccupancy] = useState({
    occupancy_ratio: 0.55,
    total_capacity: 27,
    total_allocated: 15,
    regime: 'STANDARD_YIELD',
  });

  const [bids, setBids] = useState([]);
  const [autopilot, setAutopilot] = useState({
    enabled: true,
    baseAcceptFloor: 2600,
    baseCounterFloor: 2200,
    absoluteMinFloor: 1850,
    allowTierUpgrade: true,
    defaultPerk: 'Complimentary Buffet Breakfast',
  });
  const [otaConflicts, setOtaConflicts] = useState([]);
  const [notification, setNotification] = useState(null);
  const [counterPriceInput, setCounterPriceInput] = useState({});

  const showNotification = useCallback((message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4500);
  }, []);

  // 1. Fetch available properties dynamically (zero hardcoded city/hotel)
  useEffect(() => {
    fetch(`${API_BASE}/api/v1/properties?active_only=false`, {
      headers: buildApiHeaders(staffToken || undefined),
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        const list = Array.isArray(data) ? data : data?.properties || [];
        if (list.length > 0) {
          setAllProperties(list);
          const matched = list.find((p) => p.property_id === propertyId);
          if (matched) {
            setPropertyName(matched.name);
          } else if (!propertyId) {
            setPropertyId(list[0].property_id);
            setPropertyName(list[0].name);
            sessionStorage.setItem('instay_partner_property_id', list[0].property_id);
          }
        }
      })
      .catch((e) => console.warn('Properties fetch notice:', e));
  }, [propertyId, staffToken]);

  // Persist selected propertyId
  const handleSelectPropertyId = useCallback((nextId) => {
    setPropertyId(nextId);
    if (nextId) {
      sessionStorage.setItem('instay_partner_property_id', nextId);
    }
    setAllotmentConfirmed(false);
    setPropertyStatusBanner(null);
  }, []);

  // 2. Hydrate property live state and connect WebSocket
  useEffect(() => {
    if (!propertyId) return;
    let ws;
    let reconnectTimer;
    let unmounted = false;

    const hydrateAndConnect = async () => {
      const headers = buildApiHeaders(staffToken || undefined);
      try {
        const [stateRes, conflictsRes] = await Promise.all([
          fetch(`${API_BASE}/api/v1/partner/${encodeURIComponent(propertyId)}/live-state`, {
            headers,
          }),
          fetch(`${API_BASE}/api/v1/partner/${encodeURIComponent(propertyId)}/ota-conflicts`, {
            headers,
          }),
        ]);

        if (stateRes.ok) {
          const stateData = await stateRes.json();
          if (stateData.property_name) setPropertyName(stateData.property_name);
          if (stateData.occupancy) setOccupancy(stateData.occupancy);
          if (stateData.autopilot_rules) {
            setAutopilot((prev) => ({
              ...prev,
              ...stateData.autopilot_rules,
              allowTierUpgrade:
                stateData.autopilot_rules.allow_auto_upgrade ??
                stateData.autopilot_rules.allowTierUpgrade ??
                prev.allowTierUpgrade,
            }));
          }
          if (stateData.room_inventory) setRoomInventory(stateData.room_inventory);
          if (typeof stateData.allotment_confirmed === 'boolean') {
            setAllotmentConfirmed(stateData.allotment_confirmed);
          }
          if (stateData.is_active === false) {
            setPropertyStatusBanner({
              isActive: false,
              reason:
                stateData.pause_reason ||
                'Your property is currently paused by Super Admin and hidden from live guest discovery.',
              updatedAt: new Date().toISOString(),
            });
          }
          setBids(stateData.active_bids || []);
        }

        if (conflictsRes.ok) {
          const cData = await conflictsRes.json();
          setOtaConflicts(cData.conflicts || []);
        }
      } catch (err) {
        console.warn('Backend hydration note:', err);
      }

      if (!staffToken || unmounted) return;

      let reconnectAttempts = 0;
      const connectWs = () => {
        if (unmounted || !staffToken) return;
        try {
          ws = createAuthenticatedSocket({
            token: staffToken,
            channel: `hotel:${propertyId}`,
            onOpen: () => {
              reconnectAttempts = 0;
              setWsConnected(true);
            },
            onClose: () => {
              setWsConnected(false);
              if (!unmounted) {
                const delay = Math.min(15000, 3500 * Math.pow(1.5, reconnectAttempts));
                reconnectAttempts += 1;
                reconnectTimer = setTimeout(connectWs, delay);
              }
            },
            onMessage: (msg) => {
              const eventType = msg.event || msg.type || (msg.data && msg.data.event);
              const data = msg.data || msg.payload || msg;

              if (
                eventType === 'NEW_GUEST_BID' ||
                eventType === 'INCOMING_GUEST_BID' ||
                eventType === 'BID_RECEIVED'
              ) {
                const newBid = {
                  auction_id: data.auction_id,
                  guest_id: data.guest_id,
                  guest_name: `Traveler #${String(data.guest_id || '9988').slice(-4)}`,
                  guest_rating: 4.8,
                  distance_km: data.distance_km || 1.8,
                  eta_mins: Math.max(3, Math.round((data.distance_km || 1.8) * 2.5)),
                  requested_room: data.room_type || data.room_tier || 'Deluxe',
                  allocated_room: data.room_type || data.room_tier || 'Deluxe',
                  room_tier_id: data.room_tier_id,
                  is_upgrade: Boolean(data.auto_upgraded),
                  bid_amount: Number(
                    data.guest_offer_price ||
                      (data.bid_amount_paise ? Math.round(data.bid_amount_paise / 100) : 0) ||
                      data.bid_amount ||
                      2500
                  ),
                  market_avg: Math.round(
                    Number(data.guest_offer_price || data.bid_amount || 2500) * 1.25
                  ),
                  ttl_remaining: data.expires_in_seconds || 60,
                  status: 'PENDING',
                };

                setBids((prev) => [newBid, ...prev.filter((b) => b.auction_id !== newBid.auction_id)]);
                showNotification(
                  `Incoming Bid: ₹${newBid.bid_amount.toLocaleString('en-IN')} for ${newBid.requested_room}`,
                  'info'
                );

                if (typeof window !== 'undefined' && window.AudioContext) {
                  try {
                    const AudioCtx = window.AudioContext || window.webkitAudioContext;
                    const ctx = new AudioCtx();
                    const osc = ctx.createOscillator();
                    const gain = ctx.createGain();
                    osc.connect(gain);
                    gain.connect(ctx.destination);
                    osc.frequency.setValueAtTime(880, ctx.currentTime);
                    gain.gain.setValueAtTime(0.15, ctx.currentTime);
                    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
                    osc.start();
                    osc.stop(ctx.currentTime + 0.35);
                  } catch {
                    /* audio context blocked until interaction */
                  }
                }
              } else if (
                eventType === 'AUCTION_CLOSED' ||
                eventType === 'DEAL_CONFIRMED' ||
                eventType === 'HOLD_COMMITTED' ||
                eventType === 'BOOKING_CONFIRMED'
              ) {
                setBids((prev) => prev.filter((b) => b.auction_id !== data.auction_id));
                showNotification(
                  `Deal Confirmed for auction ${data.auction_id || ''}. Booking Escrow Locked.`,
                  'success'
                );
              } else if (eventType === 'PROPERTY_STATUS_CHANGED') {
                const isActive = Boolean(data.is_active);
                const reason =
                  data.reason ||
                  (isActive
                    ? 'Super Admin reactivated your property. Live guest discovery is now active.'
                    : 'Super Admin paused your property. Incoming guest bids are temporarily suspended.');
                setPropertyStatusBanner({
                  isActive,
                  reason,
                  updatedAt: new Date().toISOString(),
                });
                if (!isActive) setBids([]);
                showNotification(reason, isActive ? 'success' : 'error');
              } else if (eventType === 'CHANNEL_INVENTORY_SYNCED') {
                setOtaConflicts((prev) => [data, ...prev]);
                showNotification(`External OTA Sync: ${data.channel} ${data.action}`, 'info');
              } else if (eventType === 'EMERGENCY_CIRCUIT_BREAKER') {
                setBids([]);
                showNotification(`Emergency Circuit Breaker: ${data.reason || 'Market halted'}`, 'error');
              }
            },
          });
        } catch (err) {
          console.warn('WebSocket init error:', err);
        }
      };

      connectWs();
    };

    hydrateAndConnect();
    return () => {
      unmounted = true;
      if (ws) ws.close();
      clearTimeout(reconnectTimer);
    };
  }, [propertyId, staffToken, showNotification]);

  // Live TTL Countdown Timer
  useEffect(() => {
    const timer = setInterval(() => {
      setBids((prev) =>
        prev
          .map((b) => ({
            ...b,
            ttl_remaining: Math.max(0, b.ttl_remaining - 1),
          }))
          .filter((b) => b.ttl_remaining > 0)
      );
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Front-Desk Manual Bid Response
  const handleAction = async (
    auctionId,
    actionType,
    customPrice = null,
    perk = null,
    bidItem = null
  ) => {
    if (!staffToken) {
      setShowPinModal(true);
      showNotification('Please verify your Shift PIN first to respond to bids.', 'error');
      return;
    }
    try {
      const pricePaise = Math.round((customPrice || bidItem?.bid_amount || 2400) * 100);
      const res = await fetch(
        `${API_BASE}/api/v1/partner/auctions/${encodeURIComponent(auctionId)}/respond`,
        {
          method: 'POST',
          headers: buildApiHeaders(staffToken),
          body: JSON.stringify({
            property_id: propertyId,
            property_name: propertyName,
            room_tier_id: bidItem?.room_tier_id || `tier_deluxe_${propertyId}`,
            action: actionType.toUpperCase(),
            offered_price_paise: pricePaise,
            perks: perk || autopilot.defaultPerk || 'Complimentary Buffet Breakfast',
            guest_id: bidItem?.guest_id || '',
          }),
        }
      );

      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Action rejected by inventory manager'));
      }

      showNotification(`Response dispatched: ${actionType.toUpperCase()}`, 'success');
      setBids((prev) => prev.filter((b) => b.auction_id !== auctionId));
    } catch (err) {
      showNotification(err instanceof Error ? err.message : 'Failed to respond to bid', 'error');
    }
  };

  // Kiosk Audio & Wake Lock Arming
  const handleArmKiosk = async () => {
    try {
      if (typeof window !== 'undefined' && window.AudioContext) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioCtx();
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
        osc.start();
        osc.stop(ctx.currentTime + 0.2);
      }

      if (typeof navigator !== 'undefined' && 'wakeLock' in navigator) {
        try {
          await navigator.wakeLock.request('screen');
          setWakeLockActive(true);
        } catch (e) {
          console.warn('Wake Lock request:', e);
        }
      }

      setIsArmed(true);
      showNotification('Front Desk armed: chime active & screen keep-awake enabled', 'success');
    } catch {
      setIsArmed(true);
      showNotification('Desk audio chime armed', 'info');
    }
  };

  // Confirm Daily Allotment
  const handleConfirmAllotment = async () => {
    if (!propertyId) return;
    if (!staffToken) {
      setShowPinModal(true);
      showNotification('Verify Shift PIN to confirm daily room allotment.', 'error');
      return;
    }
    setConfirmingAllotment(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/v1/partner/properties/${encodeURIComponent(propertyId)}/confirm-allotment`,
        {
          method: 'POST',
          headers: buildApiHeaders(staffToken),
          body: JSON.stringify({
            property_id: propertyId,
            inventory: roomInventory,
          }),
        }
      );
      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Failed to confirm daily allotment'));
      }
      setAllotmentConfirmed(true);
      showNotification('Daily room allotment confirmed for live bidding', 'success');
    } catch (err) {
      showNotification(
        err instanceof Error ? err.message : 'Allotment confirmation failed',
        'error'
      );
    } finally {
      setConfirmingAllotment(false);
    }
  };

  // Quick Walk-In Inventory Stepper
  const handleQuickAdjust = async (roomType, delta) => {
    if (!staffToken) {
      setShowPinModal(true);
      showNotification('Verify Shift PIN to update live inventory.', 'error');
      return;
    }
    try {
      const res = await fetch(
        `${API_BASE}/api/v1/partner/${encodeURIComponent(propertyId)}/inventory/quick-adjust`,
        {
          method: 'POST',
          headers: buildApiHeaders(staffToken),
          body: JSON.stringify({
            room_type: roomType.toLowerCase(),
            delta,
          }),
        }
      );
      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Failed to adjust inventory'));
      }
      const data = await res.json();

      setRoomInventory((prev) => ({
        ...prev,
        [roomType]: {
          ...prev[roomType],
          available: data.available_rooms,
          total: data.total_rooms,
        },
      }));
      showNotification(`Inventory updated: ${roomType} (${data.available_rooms} available)`, 'info');
    } catch (err) {
      showNotification(err instanceof Error ? err.message : 'Inventory update failed', 'error');
    }
  };

  // Submit custom counter offer
  const handleSendCounterOffer = async (payload) => {
    if (!staffToken) {
      setShowPinModal(true);
      throw new Error('Verify Shift PIN first');
    }
    const res = await fetch(
      `${API_BASE}/api/v1/partner/auctions/${encodeURIComponent(payload.auction_id)}/respond`,
      {
        method: 'POST',
        headers: buildApiHeaders(staffToken),
        body: JSON.stringify({
          property_id: propertyId,
          property_name: propertyName,
          room_tier_id: payload.room_tier_id || `tier_deluxe_${propertyId}`,
          action: 'COUNTER',
          offered_price_paise: Math.round(Number(payload.offered_price) * 100),
          perks: Array.isArray(payload.perks)
            ? payload.perks.join(' • ')
            : payload.perks || 'Complimentary Buffet Breakfast',
          desk_note: payload.desk_note,
          gm_override_pin: payload.gm_override_pin,
          guest_id: payload.guest_id || '',
        }),
      }
    );
    if (!res.ok) {
      throw new Error(await parseApiError(res, 'Counter offer rejected'));
    }

    showNotification(
      `Counter offer ₹${Number(payload.offered_price).toLocaleString('en-IN')} sent`,
      'success'
    );
    setBids((prev) => prev.filter((b) => b.auction_id !== payload.auction_id));
  };

  // Save Auto-Pilot Rules (includes canonical allow_auto_upgrade)
  const handleSaveAutopilot = async (updatedRules) => {
    setAutopilot(updatedRules);
    if (!staffToken) {
      showNotification('Verify Shift PIN to persist Auto-Pilot changes.', 'info');
      return;
    }
    try {
      const res = await fetch(
        `${API_BASE}/api/v1/partner/${encodeURIComponent(propertyId)}/autopilot-rules`,
        {
          method: 'PUT',
          headers: buildApiHeaders(staffToken),
          body: JSON.stringify({
            enabled: Boolean(updatedRules.enabled),
            baseAcceptFloor: Number(updatedRules.baseAcceptFloor),
            baseCounterFloor: Number(updatedRules.baseCounterFloor),
            allowTierUpgrade: Boolean(updatedRules.allowTierUpgrade),
            allow_auto_upgrade: Boolean(updatedRules.allowTierUpgrade),
            defaultPerk: updatedRules.defaultPerk || 'Complimentary Buffet Breakfast',
          }),
        }
      );
      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Update failed'));
      }
      showNotification('Auto-Pilot yield rules saved', 'success');
    } catch (err) {
      showNotification(
        err instanceof Error ? err.message : 'Failed to update Auto-Pilot rules',
        'error'
      );
    }
  };

  // Handle PIN login
  const handleLoginPin = async (e) => {
    e?.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/staff/login-pin`, {
        method: 'POST',
        headers: buildApiHeaders(),
        body: JSON.stringify({
          device_id: 'web_kiosk_01',
          property_id: propertyId,
          pin: pinInput.trim(),
          staff_name: activeClerk,
        }),
      });
      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Invalid Front Desk PIN'));
      }
      const data = await res.json();
      setStaffToken(data.access_token);
      sessionStorage.setItem('instay_partner_token', data.access_token);
      if (data.property_id) {
        handleSelectPropertyId(data.property_id);
      }
      if (data.role) setUserRole(data.role);
      setActiveClerk(data.staff_name || 'Authenticated Staff');
      setShowPinModal(false);
      setPinInput('');
      showNotification(`Authenticated desk session for ${propertyName}`, 'success');
    } catch (err) {
      showNotification(err instanceof Error ? err.message : 'PIN authentication failed', 'error');
    }
  };

  return {
    propertyId,
    setPropertyId: handleSelectPropertyId,
    propertyName,
    setPropertyName,
    allProperties,
    setAllProperties,
    staffToken,
    setStaffToken,
    wsConnected,
    setWsConnected,
    activeTab,
    setActiveTab,
    audioChime,
    setAudioChime,
    isArmed,
    setIsArmed,
    wakeLockActive,
    setWakeLockActive,
    activeClerk,
    setActiveClerk,
    userRole,
    setUserRole,
    showPinModal,
    setShowPinModal,
    pinInput,
    setPinInput,
    selectedBidForCounter,
    setSelectedBidForCounter,
    roomInventory,
    setRoomInventory,
    occupancy,
    setOccupancy,
    bids,
    setBids,
    autopilot,
    setAutopilot,
    otaConflicts,
    setOtaConflicts,
    notification,
    setNotification,
    counterPriceInput,
    setCounterPriceInput,
    allotmentConfirmed,
    confirmingAllotment,
    propertyStatusBanner,
    setPropertyStatusBanner,

    showNotification,
    handleAction,
    handleArmKiosk,
    handleConfirmAllotment,
    handleQuickAdjust,
    handleSendCounterOffer,
    handleSaveAutopilot,
    handleLoginPin,
  };
}
