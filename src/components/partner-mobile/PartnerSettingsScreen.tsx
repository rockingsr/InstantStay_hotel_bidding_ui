// PartnerSettingsScreen.tsx — Partner Mobile App Settings Screen

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, Bell, Settings, Globe,
  ChevronRight, ToggleLeft, ToggleRight,
  Smartphone
} from 'lucide-react';
import {
  getPushPermission,
  requestPushPermission,
  subscribePushChannel,
  unsubscribePushChannel,
  type PushChannel,
} from '@/components/partner-mobile/PartnerPushService';

interface PartnerSettingsScreenProps {
  partnerToken: string;
  onBack?: () => void;
}

interface SwitchSetting {
  key: string;
  label: string;
  description: string;
  enabled: boolean;
}

export default function PartnerSettingsScreen({ partnerToken: _partnerToken, onBack }: PartnerSettingsScreenProps) {
  const [settings, setSettings] = useState<SwitchSetting[]>([
    {
      key: 'push_bid_alert',
      label: 'Bid Alerts',
      description: 'Get notified when a new guest bid arrives',
      enabled: false,
    },
    {
      key: 'push_booking_confirmed',
      label: 'Booking Confirmation',
      description: 'Receive notification on confirmed bookings',
      enabled: false,
    },
    {
      key: 'push_checkin_reminder',
      label: 'Check-in Reminders',
      description: 'Remind 1 hour before guest check-in',
      enabled: false,
    },
    {
      key: 'push_payment_received',
      label: 'Payment Alerts',
      description: 'Alert when payment is received for a booking',
      enabled: false,
    },
    {
      key: 'autopilot_enabled',
      label: 'Auto-Pilot Mode',
      description: 'Auto-accept bids within your floor price range',
      enabled: false,
    },
    {
      key: 'ota_sync_enabled',
      label: 'OTA Sync',
      description: 'Automatically sync availability with channel managers',
      enabled: false,
    },
  ]);

  const [pushGranted, setPushGranted] = useState(false);

  // Check initial push permission
  useEffect(() => {
    getPushPermission().then((granted) => setPushGranted(granted));
  }, []);

  const handleToggle = async (key: string, enabled: boolean) => {
    setSettings(prev => prev.map(s => s.key === key ? { ...s, enabled } : s));

    // Map settings keys to push channels
    const channelMap: Record<string, PushChannel | null> = {
      push_bid_alert: 'bid_alert',
      push_booking_confirmed: 'booking_confirmed',
      push_checkin_reminder: 'checkin_reminder',
      push_payment_received: 'payment_received',
    };

    const channel = channelMap[key];
    if (channel) {
      if (enabled) {
        await subscribePushChannel(channel);
      } else {
        await unsubscribePushChannel(channel);
      }
    }
  };

  const handleRequestPush = async () => {
    const granted = await requestPushPermission();
    setPushGranted(granted);
  };

  /* ── Render ────────────────────────────────────────────────────────────── */

  return (
    <div className="min-h-screen bg-[#07090e] text-zinc-100 flex flex-col max-w-md mx-auto">
      {/* Header */}
      <div className="px-4 py-3 border-b border-zinc-800 flex items-center gap-3">
        <Link
          to="/partner-mobile/home"
          onClick={(e) => {
            if (onBack) {
              e.preventDefault();
              onBack();
            }
          }}
          className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <h1 className="text-base font-bold text-white">Settings</h1>
      </div>

      <div className="flex-1 p-4 space-y-6 overflow-y-auto">
        {/* Push Notifications */}
        <div>
          <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-3 flex items-center gap-2">
            <Bell className="w-4 h-4" />
            Push Notifications
          </h3>

          {!pushGranted && (
            <button
              onClick={handleRequestPush}
              className="w-full mb-3 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-black font-bold text-xs flex items-center justify-center gap-2 transition-all active:scale-95"
            >
              <Smartphone className="w-4 h-4" />
              Enable Push Notifications
            </button>
          )}

          {pushGranted && (
            <p className="text-[10px] text-emerald-400 mb-3">Push notifications are enabled on this device.</p>
          )}

          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl divide-y divide-zinc-800/60">
            {settings
              .filter(s => s.key.startsWith('push_'))
              .map((s) => (
                <div key={s.key} className="p-4 flex items-center justify-between">
                  <div className="flex-1 mr-4">
                    <span className="text-sm font-bold text-white block">{s.label}</span>
                    <span className="text-[10px] text-zinc-500">{s.description}</span>
                  </div>
                  <button
                    onClick={() => handleToggle(s.key, !s.enabled)}
                    className="shrink-0"
                    title={s.enabled ? 'Disable' : 'Enable'}
                  >
                    {s.enabled ? (
                      <ToggleRight className="w-8 h-5 text-emerald-400" />
                    ) : (
                      <ToggleLeft className="w-8 h-5 text-zinc-600" />
                    )}
                  </button>
                </div>
              ))}
          </div>
        </div>

        {/* App Settings */}
        <div>
          <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-3 flex items-center gap-2">
            <Settings className="w-4 h-4" />
            App Settings
          </h3>

          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl divide-y divide-zinc-800/60">
            {settings
              .filter(s => !s.key.startsWith('push_'))
              .map((s) => (
                <div key={s.key} className="p-4 flex items-center justify-between">
                  <div className="flex-1 mr-4">
                    <span className="text-sm font-bold text-white block">{s.label}</span>
                    <span className="text-[10px] text-zinc-500">{s.description}</span>
                  </div>
                  <button
                    onClick={() => handleToggle(s.key, !s.enabled)}
                    className="shrink-0"
                    title={s.enabled ? 'Disable' : 'Enable'}
                  >
                    {s.enabled ? (
                      <ToggleRight className="w-8 h-5 text-emerald-400" />
                    ) : (
                      <ToggleLeft className="w-8 h-5 text-zinc-600" />
                    )}
                  </button>
                </div>
              ))}
          </div>
        </div>

        {/* OTA Channels */}
        <div>
          <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-3 flex items-center gap-2">
            <Globe className="w-4 h-4" />
            Channel Managers
          </h3>
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
            <p className="text-[10px] text-zinc-500 mb-3">
              Configure OTA channel feeds from the desktop Channel Manager.
            </p>
            <Link
              to="/partner"
              className="w-full py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <Globe className="w-3.5 h-3.5" />
              Manage on Desktop
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* App Info */}
        <div className="text-center py-4 text-[10px] text-zinc-600 space-y-1">
          <p>InStay Partner Mobile v3.0</p>
          <p>Built with React + Capacitor</p>
        </div>
      </div>

      {/* Bottom Tab Bar */}
      <nav className="sticky bottom-0 bg-zinc-950/95 border-t border-zinc-800 px-4 py-2.5 flex items-center justify-around text-[11px] font-mono">
        <Link to="/partner-mobile/home" className="text-zinc-400 hover:text-white">Home</Link>
        <Link to="/partner-mobile/bookings" className="text-zinc-400 hover:text-white">Bookings</Link>
        <Link to="/partner-mobile/settings" className="text-sky-400 font-bold">Settings</Link>
        <Link to="/partner" className="text-zinc-400 hover:text-white">Desktop</Link>
      </nav>
    </div>
  );
}
