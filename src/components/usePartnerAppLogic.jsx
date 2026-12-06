// usePartnerAppLogic.jsx — PartnerConsole business logic hook
import { useState, useEffect } from 'react';
import { API_BASE, createAuthenticatedSocket } from '../config/api';

export function usePartnerAppLogic() {
  // --- State ---
  const [propertyId, setPropertyId] = useState(() => sessionStorage.getItem('instay_partner_property_id') || 'prop_bly_01');
  const [propertyName, setPropertyName] = useState('Hotel Diplomat Residency');
  const [allProperties, setAllProperties] = useState([]);
  const [staffToken, setStaffToken] = useState(() => sessionStorage.getItem('instay_partner_token') || '');
  const [wsConnected, setWsConnected] = useState(false);
  const [activeTab, setActiveTab] = useState('yield');
  const [audioChime, setAudioChime] = useState(true);
  const [isArmed, setIsArmed] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [activeClerk, setActiveClerk] = useState('Front Desk - Day Shift');
  const [userRole, setUserRole] = useState('hotel_staff');
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [selectedBidForCounter, setSelectedBidForCounter] = useState(null);

  const [roomInventory, setRoomInventory] = useState({
    Standard: { available: 5, total: 8 },
    Deluxe: { available: 6, total: 10 },
    Executive: { available: 3, total: 6 },
    Suite: { available: 2, total: 3 }
  });

  const [occupancy, setOccupancy] = useState({
    occupancy_ratio: 0.55,
    total_capacity: 27,
    total_allocated: 15,
    regime: 'STANDARD_YIELD'
  });

  const [bids, setBids] = useState([]);
  const [autopilot, setAutopilot] = useState({
    enabled: true,
    baseAcceptFloor: 2600,
    baseCounterFloor: 2200,
    absoluteMinFloor: 1850,
    allowTierUpgrade: true,
    defaultPerk: 'Complimentary Buffet Breakfast'
  });
  const [otaConflicts, setOtaConflicts] = useState([]);
  const [notification, setNotification] = useState(null);
  const [counterPriceInput, setCounterPriceInput] = useState({});

  const showNotification = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  // 1. Fetch all properties for the dropdown selector
  useEffect(() => {
    fetch(`${API_BASE}/api/v1/properties`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          setAllProperties(data);
          const found = data.find(p => p.property_id === propertyId);
          if (found) setPropertyName(found.name);
        }
      })
      .catch(e => console.warn('Properties fetch notice:', e));
  }, [propertyId]);

  // 2. Hydrate property live state and establish authenticated WebSocket
  useEffect(() => {
    let ws;
    let reconnectTimer;
    let unmounted = false;

    const hydrateAndConnect = async () => {
      try {
        const [stateRes, conflictsRes] = await Promise.all([
          fetch(`${API_BASE}/api/v1/partner/${propertyId}/live-state`),
          fetch(`${API_BASE}/api/v1/partner/${propertyId}/ota-conflicts`)
        ]);

        if (stateRes.ok) {
          const stateData = await stateRes.json();
          setPropertyName(stateData.property_name);
          setOccupancy(stateData.occupancy);
          setAutopilot(stateData.autopilot_rules);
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

      try {
        ws = createAuthenticatedSocket({
          token: staffToken,
          channel: `hotel:${propertyId}`,
          onOpen: () => setWsConnected(true),
          onClose: () => {
            setWsConnected(false);
            if (!unmounted) reconnectTimer = setTimeout(hydrateAndConnect, 3000);
          },
          onMessage: (msg) => {
            const eventType = msg.event || msg.type || (msg.data && msg.data.event);
            const data = msg.data || msg.payload || msg;

            if (eventType === 'NEW_GUEST_BID' || eventType === 'INCOMING_GUEST_BID' || eventType === 'BID_RECEIVED') {
              const newBid = {
                auction_id: data.auction_id,
                guest_id: data.guest_id,
                guest_name: `Traveler #${(data.guest_id || '9988').slice(-4)}`,
                guest_rating: 4.8,
                distance_km: data.distance_km || 1.8,
                eta_mins: Math.max(3, Math.round((data.distance_km || 1.8) * 2.5)),
                requested_room: data.room_type || 'Deluxe',
                allocated_room: data.room_type || 'Deluxe',
                is_upgrade: false,
                bid_amount: Number(data.guest_offer_price || data.bid_amount || 2500),
                market_avg: Math.round(Number(data.guest_offer_price || 2500) * 1.25),
                ttl_remaining: data.expires_in_seconds || 60,
                status: 'PENDING'
              };

              setBids(prev => [newBid, ...prev.filter(b => b.auction_id !== newBid.auction_id)]);
              showNotification(`Incoming Bid: Rs.${newBid.bid_amount} for ${newBid.requested_room}`, 'info');

              if (audioChime && typeof window !== 'undefined' && window.AudioContext) {
                try {
                  const ctx = new (window.AudioContext || window.webkitAudioContext)();
                  const osc = ctx.createOscillator();
                  const gain = ctx.createGain();
                  osc.connect(gain);
                  gain.connect(ctx.destination);
                  osc.frequency.setValueAtTime(880, ctx.currentTime);
                  gain.gain.setValueAtTime(0.15, ctx.currentTime);
                  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
                  osc.start();
                  osc.stop(ctx.currentTime + 0.35);
                } catch {}
              }
            } else if (eventType === 'AUCTION_CLOSED' || eventType === 'DEAL_CONFIRMED' || eventType === 'HOLD_COMMITTED') {
              setBids(prev => prev.filter(b => b.auction_id !== data.auction_id));
              showNotification(`Deal Confirmed for auction ${data.auction_id}! Booking Escrow Locked.`, 'success');
            } else if (eventType === 'CHANNEL_INVENTORY_SYNCED') {
              setOtaConflicts(prev => [data, ...prev]);
              showNotification(`External OTA Sync: ${data.channel} ${data.action}`, 'info');
            } else if (eventType === 'EMERGENCY_CIRCUIT_BREAKER') {
              setBids([]);
              showNotification(`Emergency Circuit Breaker Triggered: ${data.reason}`, 'error');
            }
          }
        });
      } catch (err) {
        console.warn('WebSocket init error:', err);
      }
    };

    hydrateAndConnect();
    return () => {
      unmounted = true;
      if (ws) ws.close();
      clearTimeout(reconnectTimer);
    };
  }, [propertyId, staffToken, audioChime]);

  // Live TTL Countdown Timer ticker
  useEffect(() => {
    const timer = setInterval(() => {
      setBids(prev => prev.map(b => ({
        ...b,
        ttl_remaining: Math.max(0, b.ttl_remaining - 1)
      })).filter(b => b.ttl_remaining > 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Action: Front-Desk Manual Response
  const handleAction = async (auctionId, actionType, customPrice = null, perk = null, bidItem = null) => {
    if (!staffToken) {
      setShowPinModal(true);
      showNotification('Please verify your Shift PIN first to respond to bids.', 'error');
      return;
    }
    try {
      const pricePaise = (customPrice || bidItem?.bid_amount || 2400) * 100;
      const res = await fetch(`${API_BASE}/api/v1/partner/auctions/${auctionId}/respond`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${staffToken}`
        },
        body: JSON.stringify({
          property_id: propertyId,
          property_name: propertyName,
          room_tier_id: bidItem?.room_tier_id || `tier_deluxe_${propertyId}`,
          action: actionType.toUpperCase(),
          offered_price_paise: pricePaise,
          perks: perk || autopilot.defaultPerk || 'Free Buffet Breakfast',
          guest_id: bidItem?.guest_id || ''
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Action rejected by inventory manager');

      showNotification(`Response dispatched: ${actionType.toUpperCase()}`, 'success');
      setBids(prev => prev.filter(b => b.auction_id !== auctionId));
    } catch {
      showNotification(err.message, 'error');
    }
  };

  // Kiosk Audio & Wake Lock Arming
  const handleArmKiosk = async () => {
    try {
      if (typeof window !== 'undefined' && window.AudioContext) {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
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

      if ('wakeLock' in navigator) {
        try {
          await navigator.wakeLock.request('screen');
          setWakeLockActive(true);
        } catch {
          console.warn('Wake Lock request:', e);
        }
      }

      setIsArmed(true);
      showNotification('Desk Kiosk Armed: Audio chime active & screen keep-awake enabled', 'success');
    } catch {
      setIsArmed(true);
      showNotification('Desk Audio Armed', 'info');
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
      const res = await fetch(`${API_BASE}/api/v1/partner/${propertyId}/inventory/quick-adjust`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${staffToken}`
        },
        body: JSON.stringify({
          room_type: roomType.toLowerCase(),
          delta: delta
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Failed to adjust inventory');

      setRoomInventory(prev => ({
        ...prev,
        [roomType]: {
          ...prev[roomType],
          available: data.available_rooms,
          total: data.total_rooms
        }
      }));
      showNotification(`Walk-in recorded: ${roomType} (${data.available_rooms} left)`, 'info');
    } catch {
      showNotification(err.message, 'error');
    }
  };

  // Submit custom counter offer
  const handleSendCounterOffer = async (payload) => {
    if (!staffToken) {
      setShowPinModal(true);
      throw new Error('Verify Shift PIN first');
    }
    const res = await fetch(`${API_BASE}/api/v1/partner/auctions/${payload.auction_id}/respond`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${staffToken}`
      },
      body: JSON.stringify({
        property_id: propertyId,
        property_name: propertyName,
        room_tier_id: payload.room_tier_id || `tier_deluxe_${propertyId}`,
        action: 'COUNTER',
        offered_price_paise: Math.round(Number(payload.offered_price) * 100),
        perks: Array.isArray(payload.perks) ? payload.perks.join(' • ') : (payload.perks || 'Free Buffet Breakfast'),
        guest_id: payload.guest_id || ''
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || 'Counter offer rejected');

    showNotification(`Counter offer Rs.${payload.offered_price} sent with ${payload.perks?.length || 0} perk(s)!`, 'success');
    setBids(prev => prev.filter(b => b.auction_id !== payload.auction_id));
  };

  // Save Auto-Pilot Rules
  const handleSaveAutopilot = async (updatedRules) => {
    setAutopilot(updatedRules);
    if (!staffToken) {
      showNotification('Sign in with Shift PIN to persist Auto-Pilot changes to server.', 'info');
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/v1/partner/${propertyId}/autopilot-rules`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${staffToken}`
        },
        body: JSON.stringify({
          enabled: !!updatedRules.enabled,
          baseAcceptFloor: Number(updatedRules.baseAcceptFloor),
          baseCounterFloor: Number(updatedRules.baseCounterFloor),
          allowTierUpgrade: !!updatedRules.allowTierUpgrade,
          defaultPerk: updatedRules.defaultPerk || 'Free Buffet Breakfast'
        })
      });
      if (!res.ok) throw new Error('Update failed');
      showNotification('Auto-Pilot Yield Rules Saved to PostgreSQL', 'success');
    } catch {
      showNotification('Failed to update Auto-Pilot rules', 'error');
    }
  };

  // Handle PIN login
  const handleLoginPin = async (e) => {
    e?.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/staff/login-pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          device_id: 'web_kiosk_01',
          property_id: propertyId,
          pin: pinInput.trim(),
          staff_name: activeClerk
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Invalid Front Desk PIN');
      setStaffToken(data.access_token);
      setActiveClerk(data.staff_name || 'Authenticated Staff');
      setShowPinModal(false);
      setPinInput('');
      showNotification(`Authenticated ${propertyId} desk session`, 'success');
    } catch (err) {
      showNotification(err.message || 'PIN authentication failed', 'error');
    }
  };

  return {
    // State
    propertyId, setPropertyId, propertyName, setPropertyName,
    allProperties, setAllProperties,
    staffToken, setStaffToken,
    wsConnected, setWsConnected,
    activeTab, setActiveTab,
    audioChime, setAudioChime,
    isArmed, setIsArmed,
    wakeLockActive, setWakeLockActive,
    activeClerk, setActiveClerk,
    userRole, setUserRole,
    showPinModal, setShowPinModal,
    pinInput, setPinInput,
    selectedBidForCounter, setSelectedBidForCounter,
    roomInventory, setRoomInventory,
    occupancy, setOccupancy,
    bids, setBids,
    autopilot, setAutopilot,
    otaConflicts, setOtaConflicts,
    notification, setNotification,
    counterPriceInput, setCounterPriceInput,

    // Handlers
    showNotification,
    handleAction,
    handleArmKiosk,
    handleQuickAdjust,
    handleSendCounterOffer,
    handleSaveAutopilot,
    handleLoginPin,
  };
}
