// PartnerSettingsScreen.tsx — Partner Mobile Settings Screen (Warm Luxury Hospitality Light Theme)
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  Settings,
  Globe,
  ChevronRight,
  ToggleLeft,
  ToggleRight,
  Smartphone,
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

export default function PartnerSettingsScreen({
  partnerToken: _partnerToken,
  onBack,
}: PartnerSettingsScreenProps) {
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
      description: 'Remind 1 hour before guest arrival',
      enabled: false,
    },
    {
      key: 'push_payment_received',
      label: 'Payment Alerts',
      description: 'Alert when escrow payment settles for a booking',
      enabled: false,
    },
    {
      key: 'autopilot_enabled',
      label: 'Auto-Pilot Mode',
      description: 'Auto-accept bids within your configured floor price',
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

  useEffect(() => {
    getPushPermission().then((granted) => setPushGranted(granted));
  }, []);

  const handleToggle = async (key: string, enabled: boolean) => {
    setSettings((prev) => prev.map((s) => (s.key === key ? { ...s, enabled } : s)));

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

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] flex flex-col max-w-md mx-auto">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#E7E0D5] bg-white flex items-center gap-3">
        <Link
          to="/partner-mobile/home"
          onClick={(e) => {
            if (onBack) {
              e.preventDefault();
              onBack();
            }
          }}
          className="w-9 h-9 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] flex items-center justify-center text-[#1C1917]"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <h1 className="font-serif text-xl font-semibold text-[#1C1917]">Settings</h1>
      </div>

      <div className="flex-1 p-4 space-y-6 overflow-y-auto">
        {/* Push Notifications */}
        <div>
          <h3 className="text-[11px] font-semibold text-[#57534E] uppercase tracking-wider mb-3 flex items-center gap-2">
            <Bell className="w-3.5 h-3.5 text-[#C25E3A]" />
            Push Notifications
          </h3>

          {!pushGranted ? (
            <button
              type="button"
              onClick={handleRequestPush}
              className="w-full mb-3 min-h-[44px] py-3 rounded-2xl bg-[#C25E3A] hover:bg-[#A64B2A] text-white font-semibold text-xs inline-flex items-center justify-center gap-2 transition"
            >
              <Smartphone className="w-4 h-4" />
              Enable Push Notifications
            </button>
          ) : (
            <p className="text-xs text-[#1F6F54] font-medium mb-3">
              Push notifications are enabled on this device.
            </p>
          )}

          <div className="bg-white border border-[#E7E0D5] rounded-2xl divide-y divide-[#F3EDE3] shadow-xs">
            {settings
              .filter((s) => s.key.startsWith('push_'))
              .map((s) => (
                <div key={s.key} className="p-4 flex items-center justify-between">
                  <div className="flex-1 mr-4">
                    <span className="text-sm font-semibold text-[#1C1917] block">{s.label}</span>
                    <span className="text-[11px] text-[#78716C]">{s.description}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggle(s.key, !s.enabled)}
                    className="shrink-0"
                    title={s.enabled ? 'Disable' : 'Enable'}
                  >
                    {s.enabled ? (
                      <ToggleRight className="w-8 h-5 text-[#1F6F54]" />
                    ) : (
                      <ToggleLeft className="w-8 h-5 text-[#A8A29E]" />
                    )}
                  </button>
                </div>
              ))}
          </div>
        </div>

        {/* App Settings */}
        <div>
          <h3 className="text-[11px] font-semibold text-[#57534E] uppercase tracking-wider mb-3 flex items-center gap-2">
            <Settings className="w-3.5 h-3.5 text-[#C25E3A]" />
            Desk Preferences
          </h3>

          <div className="bg-white border border-[#E7E0D5] rounded-2xl divide-y divide-[#F3EDE3] shadow-xs">
            {settings
              .filter((s) => !s.key.startsWith('push_'))
              .map((s) => (
                <div key={s.key} className="p-4 flex items-center justify-between">
                  <div className="flex-1 mr-4">
                    <span className="text-sm font-semibold text-[#1C1917] block">{s.label}</span>
                    <span className="text-[11px] text-[#78716C]">{s.description}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggle(s.key, !s.enabled)}
                    className="shrink-0"
                    title={s.enabled ? 'Disable' : 'Enable'}
                  >
                    {s.enabled ? (
                      <ToggleRight className="w-8 h-5 text-[#1F6F54]" />
                    ) : (
                      <ToggleLeft className="w-8 h-5 text-[#A8A29E]" />
                    )}
                  </button>
                </div>
              ))}
          </div>
        </div>

        {/* OTA Channels */}
        <div>
          <h3 className="text-[11px] font-semibold text-[#57534E] uppercase tracking-wider mb-3 flex items-center gap-2">
            <Globe className="w-3.5 h-3.5 text-[#C25E3A]" />
            Channel Managers
          </h3>
          <div className="bg-white border border-[#E7E0D5] rounded-2xl p-4 shadow-xs">
            <p className="text-xs text-[#57534E] mb-3">
              Configure OTA calendar feeds and yield curves from the desktop Partner Desk.
            </p>
            <Link
              to="/partner"
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E7E0D5] hover:border-[#C25E3A] text-[#1C1917] text-xs font-semibold flex items-center justify-center gap-2 transition"
            >
              <Globe className="w-3.5 h-3.5 text-[#C25E3A]" />
              Manage on Desktop
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="text-center py-3 text-[11px] text-[#78716C]">
          InStay Partner Mobile — Core Engine v7.1
        </div>
      </div>

      {/* Bottom Tab Bar */}
      <nav className="sticky bottom-0 bg-white/95 backdrop-blur border-t border-[#E7E0D5] px-4 py-3 flex items-center justify-around text-xs font-semibold">
        <Link to="/partner-mobile/home" className="text-[#57534E] hover:text-[#1C1917]">
          Home
        </Link>
        <Link to="/partner-mobile/bookings" className="text-[#57534E] hover:text-[#1C1917]">
          Bookings
        </Link>
        <Link to="/partner-mobile/settings" className="text-[#C25E3A]">
          Settings
        </Link>
        <Link to="/partner" className="text-[#57534E] hover:text-[#1C1917]">
          Desktop
        </Link>
      </nav>
    </div>
  );
}
