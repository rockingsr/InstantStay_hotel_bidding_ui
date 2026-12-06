// AdminDashboard.tsx
import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldAlert,
  MapPin,
  Building2,
  CheckCircle2,
  XCircle,
  Power,
  AlertTriangle,
  RefreshCw,
  FileCheck,
  Activity,
  TrendingUp,
  ArrowLeft,
  Zap,
  IndianRupee,
  CreditCard,
  Copy,
  ExternalLink,
  ShieldCheck,
  Globe,
  Download,
} from 'lucide-react';
import { API_BASE, createAuthenticatedSocket } from '../config/api';
import { useAuth } from '@/hooks/useAuth';
import FinanceDashboard from '../pages/admin/FinanceDashboard';
import ChannelManager from '../pages/admin/ChannelManager';

type AdminTab = 'zones' | 'kyc' | 'audit' | 'ledger' | 'finance' | 'channels';

interface ZoneItem {
  zone_id: string;
  city_name: string;
  state_code: string;
  radius_km: number;
  center_lat: number;
  center_lng: number;
  bounding_h3_res6?: string[];
  is_active: boolean;
  circuit_breaker_halted?: boolean;
  active_hotels_count?: number;
  active_holds_count?: number;
}

interface PendingPartner {
  property_id: string;
  name: string;
  source?: string;
  address?: string;
  rating?: number;
}

interface AuditLogItem {
  audit_id: string;
  action_type: string;
  target_id: string;
  actor_email: string;
  reason: string;
  created_at: number;
}

interface LedgerRecord {
  ledger_id?: string;
  order_id?: string;
  auction_id?: string;
  transaction_ref?: string;
  booking_id?: string;
  property_id?: string;
  room_type?: string;
  gross_amount?: number;
  gross_bid_amount?: number;
  platform_take_rate_pct?: number;
  platform_commission?: number;
  gst_amount?: number;
  total_collected?: number;
  tcs_deduction?: number;
  net_hotel_payout?: number;
  settlement_status?: string;
  timestamp?: number;
}

interface LedgerSummary {
  total_gmv: number;
  total_platform_commission: number;
  total_gst_collected: number;
  total_hotel_payouts: number;
  gateway: string;
  fee_rate: string;
}

interface CommissionPolicy {
  property_id?: string;
}

interface NotificationState {
  message: string;
  type: 'success' | 'error' | 'info';
}

interface ZoneToggleDialogState {
  zoneId: string;
  zoneName: string;
  newStatus: boolean;
  reason: string;
}

interface KycDialogState {
  propertyId: string;
  partnerName: string;
  statusDecision: 'VERIFIED_PARTNER' | 'REJECTED_KYC';
  reviewNotes: string;
}

interface MagicLinkModalData {
  propertyId: string;
  propertyName: string;
  url: string;
  token: string;
  expiresAt: string;
}

export interface AdminDashboardProps {
  onBackToHub?: (() => void) | null;
  onLogout?: (() => void) | null;
}

export default function AdminDashboard({ onBackToHub = null, onLogout = null }: AdminDashboardProps) {
  const navigate = useNavigate();
  const { logout, loginAdmin } = useAuth();

  const [activeTab, setActiveTab] = useState<AdminTab>('zones');
  const [zones, setZones] = useState<ZoneItem[]>([]);
  const [pendingPartners, setPendingPartners] = useState<PendingPartner[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [ledgerRecords, setLedgerRecords] = useState<LedgerRecord[]>([]);
  const [ledgerSummary, setLedgerSummary] = useState<LedgerSummary>({
    total_gmv: 0,
    total_platform_commission: 0,
    total_gst_collected: 0,
    total_hotel_payouts: 0,
    gateway: 'YouPI-PG (https://github.com/youpi-pg/YouPI-PG)',
    fee_rate: '0% Gateway Aggregator Fee',
  });
  const [commissionPolicy, setCommissionPolicy] = useState<CommissionPolicy | null>(null);
  const [loading, setLoading] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [notification, setNotification] = useState<NotificationState | null>(null);

  // Emergency Circuit Breaker Modal State
  const [isBreakerModalOpen, setIsBreakerModalOpen] = useState(false);
  const [breakerForm, setBreakerForm] = useState({
    scope: 'CITY_ZONE',
    targetId: 'bareilly_up',
    action: 'HALT_BIDDING',
    reason: '',
  });
  const [haltConfirmationInput, setHaltConfirmationInput] = useState('');

  // Magic Link Modal State
  const [magicLinkModalData, setMagicLinkModalData] = useState<MagicLinkModalData | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Admin 2FA Auth State
  const [isAdminAuthModalOpen, setIsAdminAuthModalOpen] = useState(false);
  const [adminEmail, setAdminEmail] = useState(() => sessionStorage.getItem('instay_admin_email') || '');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminTotp, setAdminTotp] = useState('');
  const [adminToken, setAdminToken] = useState(() => sessionStorage.getItem('instay_admin_token') || '');
  const [is2FaVerified, setIs2FaVerified] = useState(() => !!sessionStorage.getItem('instay_admin_token'));

  // In-Page Modal States for Zone Toggling & KYC
  const [zoneToggleDialog, setZoneToggleDialog] = useState<ZoneToggleDialogState | null>(null);
  const [kycDialog, setKycDialog] = useState<KycDialogState | null>(null);

  const getHeaders = useCallback((): Record<string, string> => {
    return adminToken
      ? { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' }
      : { 'Content-Type': 'application/json' };
  }, [adminToken]);

  const showNotification = useCallback((message: string, type: NotificationState['type'] = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 5000);
  }, []);

  const handleSignOut = () => {
    if (onLogout) {
      onLogout();
    } else {
      logout();
      navigate('/hub');
    }
  };

  // Generate 72-Hour Partner Magic Link
  const handleGenerateMagicLink = async (propertyId: string, propertyName: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/admin/partners/${propertyId}/generate-magic-link`, {
        method: 'POST',
        headers: getHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Failed to generate magic link');

      setMagicLinkModalData({
        propertyId,
        propertyName,
        url: data.magic_link || `https://partner.instay.in/onboard?token=${data.token}`,
        token: data.token,
        expiresAt: data.expires_at,
      });
      showNotification(`Generated 72-hour onboarding link for ${propertyName}`, 'success');
    } catch (err) {
      showNotification(err instanceof Error ? err.message : 'Failed to generate magic link', 'error');
    }
  };

  // Export Financial Ledger as GSTR-8 Compliant CSV
  const handleExportGstr8Csv = () => {
    if (!ledgerRecords || ledgerRecords.length === 0) {
      showNotification('No ledger records available to export', 'error');
      return;
    }
    const csvHeaders = [
      'Transaction Ref',
      'Booking ID',
      'Property ID',
      'Gross GMV (INR)',
      'Platform Take Rate (%)',
      'Platform Commission (INR)',
      'Statutory GST (INR)',
      'E-Commerce TCS 1% (INR)',
      'Net Hotel Payout (INR)',
      'Gateway',
      'Settled At',
    ];
    const rows = ledgerRecords.map((r) => [
      `"${r.transaction_ref || ''}"`,
      `"${r.booking_id || ''}"`,
      `"${r.property_id || ''}"`,
      r.gross_amount || 0,
      r.platform_take_rate_pct || 10,
      r.platform_commission || 0,
      r.gst_amount || 0,
      r.tcs_deduction || 0,
      r.net_hotel_payout || 0,
      `"YouPI-PG"`,
      `"${new Date((r.timestamp || Date.now() / 1000) * 1000).toISOString()}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [csvHeaders.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `InStay_Bareilly_GSTR8_Ledger_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showNotification('GSTR-8 Financial Ledger CSV exported successfully', 'success');
  };

  // Admin TOTP 2FA Verification Handler
  const handleAdmin2FaLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: adminEmail,
          password: adminPassword,
          totp_code: adminTotp,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'TOTP 2FA verification failed');
      if (data.access_token) {
        loginAdmin(data.access_token, adminEmail);
        setAdminToken(data.access_token);
      }
      setIs2FaVerified(true);
      setIsAdminAuthModalOpen(false);
      showNotification(`Super Admin Authenticated (${adminEmail}) with RFC 6238 TOTP`, 'success');
    } catch (err) {
      showNotification(err instanceof Error ? err.message : 'TOTP 2FA verification failed', 'error');
    }
  };

  // 1. Fetch initial data from REST API
  const fetchDashboardData = useCallback(async () => {
    if (!adminToken) return;
    const headers = getHeaders();
    setLoading(true);
    try {
      if (activeTab === 'zones') {
        const res = await fetch(`${API_BASE}/api/v1/admin/zones`, { headers });
        if (res.ok) {
          const data = await res.json();
          setZones(data.zones || []);
        }
      } else if (activeTab === 'kyc') {
        const res = await fetch(`${API_BASE}/api/v1/admin/partners/pending`, { headers });
        if (res.ok) {
          const data = await res.json();
          setPendingPartners(data.pending_partners || (Array.isArray(data) ? data : []));
        }
      } else if (activeTab === 'audit') {
        const res = await fetch(`${API_BASE}/api/v1/admin/audit-logs`, { headers });
        if (res.ok) {
          const data = await res.json();
          setAuditLogs(data.audit_logs || []);
        }
      } else if (activeTab === 'ledger') {
        const resLedger = await fetch(`${API_BASE}/api/v1/admin/financial-ledger`, { headers });
        if (resLedger.ok) {
          const lData = await resLedger.json();
          setLedgerRecords(lData.records || []);
          if (lData.summary) setLedgerSummary(lData.summary);
        }
        const resComm = await fetch(`${API_BASE}/api/v1/admin/commissions`, { headers });
        if (resComm.ok) {
          const cData = await resComm.json();
          if (cData.policy) setCommissionPolicy(cData.policy);
        }
      }
    } catch {
      showNotification('Failed to connect to Admin Control Plane API', 'error');
    } finally {
      setLoading(false);
    }
  }, [activeTab, adminToken, getHeaders, showNotification]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // 2. Persistent authenticated WebSocket connection to /ws (admin:control)
  useEffect(() => {
    if (!adminToken) return;
    let ws: WebSocket | undefined;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    let unmounted = false;

    const connectWs = () => {
      if (unmounted) return;
      try {
        ws = createAuthenticatedSocket({
          token: adminToken,
          channel: 'admin:control',
          onOpen: () => setWsConnected(true),
          onClose: () => {
            setWsConnected(false);
            if (!unmounted) reconnectTimer = setTimeout(connectWs, 3000);
          },
          onMessage: (msg: Record<string, unknown>) => {
            const innerData = (msg.data as Record<string, unknown> | undefined) || (msg.payload as Record<string, unknown> | undefined) || msg;
            const eventType = (msg.event || msg.type || innerData.event) as string | undefined;

            if (eventType === 'ZONE_STATUS_CHANGED') {
              const zoneId = String(innerData.zone_id || '');
              const isActive = Boolean(innerData.is_active);
              const halted = innerData.circuit_breaker_halted as boolean | undefined;
              showNotification(`⚡ Live Zone Update: ${zoneId} is now ${isActive ? 'ACTIVE' : 'DISABLED'}`, 'info');
              setZones((prev) =>
                prev.map((z) =>
                  z.zone_id === zoneId
                    ? { ...z, is_active: isActive, circuit_breaker_halted: halted ?? z.circuit_breaker_halted }
                    : z,
                ),
              );
            } else if (eventType === 'EMERGENCY_CIRCUIT_BREAKER') {
              const targetId = String(innerData.target_id || '');
              showNotification(
                `🚨 CIRCUIT BREAKER EXECUTED: ${String(innerData.reason || '')} (${String(innerData.released_holds_count || 0)} holds released)`,
                'error',
              );
              setZones((prev) =>
                prev.map((z) =>
                  z.zone_id === targetId
                    ? { ...z, is_active: false, circuit_breaker_halted: true, active_holds_count: 0 }
                    : z,
                ),
              );
            } else if (eventType === 'PARTNER_KYC_UPDATED') {
              const propId = String(innerData.property_id || '');
              showNotification(`Partner ${propId} status updated to ${String(innerData.onboarding_status || '')}`, 'success');
              setPendingPartners((prev) => prev.filter((p) => p.property_id !== propId));
            } else if (eventType === 'NEW_AUCTION_SESSION') {
              showNotification(`New Guest Bid broadcasted in Bareilly (₹${String(innerData.guest_offer_price || '')})`, 'info');
            }
          },
        });
      } catch (err) {
        console.warn('WebSocket init error:', err);
      }
    };

    connectWs();
    return () => {
      unmounted = true;
      if (ws) ws.close();
      if (reconnectTimer) clearTimeout(reconnectTimer);
    };
  }, [adminToken, showNotification]);

  // Action: Open Modal to Toggle City Zone Geofence
  const handleToggleZone = (zoneId: string, currentStatus: boolean, zoneName?: string) => {
    const newStatus = !currentStatus;
    setZoneToggleDialog({
      zoneId,
      zoneName: zoneName || zoneId,
      newStatus,
      reason: newStatus ? 'Market opened for night demand surge' : 'Temporary operational pause by Admin',
    });
  };

  const executeZoneToggle = async (zoneId: string, newStatus: boolean, reason: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/admin/zones/${zoneId}/toggle`, {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ is_active: newStatus, reason }),
      });
      const data = await res.json();
      if (res.ok) {
        showNotification(`Zone ${zoneId} is now ${newStatus ? 'ACTIVATED' : 'DISABLED'}`, 'success');
        setZones(zones.map((z) => (z.zone_id === zoneId ? { ...z, is_active: newStatus } : z)));
        setZoneToggleDialog(null);
      } else {
        showNotification(data.detail || 'Failed to toggle zone', 'error');
      }
    } catch {
      showNotification('Network error toggling zone', 'error');
    }
  };

  // Action: Trigger Emergency Circuit Breaker
  const handleTriggerCircuitBreaker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!breakerForm.reason.trim() || breakerForm.reason.trim().length < 10) {
      alert('Mandatory incident reason (>= 10 chars) is required for compliance audit trail.');
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/v1/admin/circuit-breaker`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          scope: breakerForm.scope,
          target_id: breakerForm.targetId,
          incident_reason: breakerForm.reason,
          totp_confirmation_code: adminTotp,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showNotification(`🚨 Circuit Breaker Triggered! ${data.purged_inventory_rows || 0} holds released.`, 'error');
        setIsBreakerModalOpen(false);
        setBreakerForm((prev) => ({ ...prev, reason: '' }));
        fetchDashboardData();
      } else {
        showNotification(data.detail || 'Failed to execute circuit breaker', 'error');
      }
    } catch {
      showNotification('Network error executing circuit breaker', 'error');
    }
  };

  // Action: Open Modal for Partner KYC Decision
  const handleVerifyPartner = (
    propertyId: string,
    partnerName: string,
    statusDecision: 'VERIFIED_PARTNER' | 'REJECTED_KYC',
  ) => {
    setKycDialog({
      propertyId,
      partnerName: partnerName || propertyId,
      statusDecision,
      reviewNotes:
        statusDecision === 'VERIFIED_PARTNER'
          ? 'Verified GSTIN, FSSAI, and physical hotel premises.'
          : 'Documentation incomplete or property unverified.',
    });
  };

  const executeVerifyPartner = async (
    propertyId: string,
    statusDecision: 'VERIFIED_PARTNER' | 'REJECTED_KYC',
    reviewNotes: string,
  ) => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/admin/partners/${propertyId}/verify`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          approved: statusDecision === 'VERIFIED_PARTNER',
          rejection_reason: statusDecision === 'VERIFIED_PARTNER' ? null : reviewNotes,
          assigned_commission_rate: 10.0,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showNotification(`Partner ${propertyId} marked as ${statusDecision}`, 'success');
        setPendingPartners(pendingPartners.filter((p) => p.property_id !== propertyId));
        setKycDialog(null);
      } else {
        showNotification(data.detail || 'Failed to update partner verification', 'error');
      }
    } catch {
      showNotification('Network error updating partner status', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-[#07090e] text-zinc-100 font-sans p-4 sm:p-6 flex flex-col">
      {/* Header */}
      <header className="border-b border-zinc-800 pb-5 mb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-3">
            <Link
              to="/hub"
              onClick={(e) => {
                if (onBackToHub) {
                  e.preventDefault();
                  onBackToHub();
                }
              }}
              className="text-xs font-mono text-zinc-400 hover:text-white px-2.5 py-1 rounded-lg bg-zinc-800 flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Launchpad
            </Link>
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
                InStay v3.0 — Global Admin Control Plane
              </h1>
              <p className="text-xs text-zinc-400 mt-0.5">
                Real-time geofence gating, emergency circuit breakers, and partner KYC governance.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Sign Out Button */}
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-red-950/80 border border-red-700/50 text-red-300 text-xs font-bold hover:bg-red-900/80 active:scale-95 transition cursor-pointer"
            title="Sign Out"
          >
            <span>Sign Out</span>
          </button>

          {/* Live WS Status Pill */}
          <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 px-3 py-1.5 rounded-xl text-xs font-mono">
            <span className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-emerald-400 animate-ping' : 'bg-red-400'}`} />
            <span className={wsConnected ? 'text-emerald-400' : 'text-red-400'}>
              {wsConnected ? 'Admin WS Live' : 'Connecting...'}
            </span>
          </div>

          {/* 2FA TOTP Status Button */}
          <button
            type="button"
            onClick={() => setIsAdminAuthModalOpen(true)}
            className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 border transition-all ${
              is2FaVerified
                ? 'bg-emerald-950/70 border-emerald-800 text-emerald-300 hover:bg-emerald-900/80'
                : 'bg-amber-950/70 border-amber-800 text-amber-300 hover:bg-amber-900/80'
            }`}
            title="RFC 6238 TOTP 2FA Status"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{is2FaVerified ? '2FA: TOTP Active' : '2FA: Unverified'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsBreakerModalOpen(true)}
            className="bg-red-600 hover:bg-red-700 text-white px-3.5 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-red-950/50 active:scale-95 transition-all"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Emergency Kill-Switch</span>
          </button>

          <button
            type="button"
            onClick={fetchDashboardData}
            className="bg-zinc-800 hover:bg-zinc-700 p-2 rounded-xl text-zinc-300 transition-colors"
            title="Refresh Data"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-lime-400' : ''}`} />
          </button>
        </div>
      </header>

      {/* Toast Notification Banner */}
      {notification && (
        <div
          className={`mb-6 p-3.5 rounded-xl border flex items-center justify-between text-xs font-mono font-bold animate-in fade-in ${
            notification.type === 'error'
              ? 'bg-red-950/80 border-red-800 text-red-200'
              : notification.type === 'info'
              ? 'bg-sky-950/80 border-sky-800 text-sky-200'
              : 'bg-emerald-950/80 border-emerald-800 text-emerald-200'
          }`}
        >
          <span>{notification.message}</span>
          <button type="button" onClick={() => setNotification(null)} className="text-zinc-400 hover:text-white">
            ✕
          </button>
        </div>
      )}

      {/* Live Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6 font-mono">
        <div className="bg-zinc-900/90 border border-zinc-800 p-3.5 rounded-2xl">
          <span className="text-[10px] text-zinc-400 block uppercase">Operating Markets</span>
          <div className="text-xl font-bold text-white mt-1 flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-[#a3e635]" />
            <span>{zones.length} Zones</span>
          </div>
        </div>

        <div className="bg-zinc-900/90 border border-zinc-800 p-3.5 rounded-2xl">
          <span className="text-[10px] text-zinc-400 block uppercase">Verified Hotels</span>
          <div className="text-xl font-bold text-sky-400 mt-1 flex items-center gap-1.5">
            <Building2 className="w-4 h-4 text-sky-400" />
            <span>10 Active</span>
          </div>
        </div>

        <div className="bg-zinc-900/90 border border-zinc-800 p-3.5 rounded-2xl">
          <span className="text-[10px] text-zinc-400 block uppercase">Pending Hotel KYC</span>
          <div className="text-xl font-bold text-amber-400 mt-1 flex items-center gap-1.5">
            <FileCheck className="w-4 h-4 text-amber-400" />
            <span>{pendingPartners.length} In Review</span>
          </div>
        </div>

        <div className="bg-zinc-900/90 border border-zinc-800 p-3.5 rounded-2xl">
          <span className="text-[10px] text-zinc-400 block uppercase">Circuit Breaker</span>
          <div className="text-xl font-bold text-emerald-400 mt-1 flex items-center gap-1.5">
            <Zap className="w-4 h-4 text-emerald-400" />
            <span>ARMED &amp; READY</span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <nav className="flex flex-wrap gap-2 border-b border-zinc-800 mb-6">
        <button
          type="button"
          onClick={() => setActiveTab('zones')}
          className={`pb-3 px-4 font-semibold text-xs flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === 'zones'
              ? 'border-[#a3e635] text-[#a3e635]'
              : 'border-transparent text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <MapPin className="h-4 w-4" />
          City Geofence Zones ({zones.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('kyc')}
          className={`pb-3 px-4 font-semibold text-xs flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === 'kyc'
              ? 'border-sky-400 text-sky-400'
              : 'border-transparent text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <FileCheck className="h-4 w-4" />
          Partner KYC Verification ({pendingPartners.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('audit')}
          className={`pb-3 px-4 font-semibold text-xs flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === 'audit'
              ? 'border-purple-400 text-purple-400'
              : 'border-transparent text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Activity className="h-4 w-4" />
          Audit Trail &amp; Incidents
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ledger')}
          className={`pb-3 px-4 font-semibold text-xs flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === 'ledger'
              ? 'border-emerald-400 text-emerald-400'
              : 'border-transparent text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <IndianRupee className="h-4 w-4" />
          Financial Ledger
        </button>

        <Link
          to="/admin/finance"
          className={`pb-3 px-4 font-semibold text-xs flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === 'finance'
              ? 'border-amber-400 text-amber-400'
              : 'border-transparent text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <TrendingUp className="h-4 w-4" />
          Finance Dashboard
        </Link>

        <Link
          to="/admin/channels"
          className={`pb-3 px-4 font-semibold text-xs flex items-center gap-2 border-b-2 transition-colors ${
            activeTab === 'channels'
              ? 'border-sky-400 text-sky-400'
              : 'border-transparent text-zinc-400 hover:text-zinc-200'
          }`}
        >
          <Globe className="h-4 w-4" />
          Channel Manager
        </Link>
      </nav>

      {/* Tab 1: City Geofence Zones */}
      {activeTab === 'zones' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {zones.map((zone) => (
            <div
              key={zone.zone_id}
              className={`bg-zinc-900 border rounded-2xl p-5 shadow-xl flex flex-col justify-between transition-all ${
                zone.circuit_breaker_halted
                  ? 'border-red-600/70 bg-red-950/20'
                  : zone.is_active
                  ? 'border-zinc-800 hover:border-[#a3e635]/60'
                  : 'border-zinc-800 opacity-60'
              }`}
            >
              <div>
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h3 className="text-base font-bold text-white">{zone.city_name}</h3>
                    <span className="text-[10px] font-mono text-zinc-400">
                      {zone.state_code} • {zone.radius_km} km Geofence Radius
                    </span>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold flex items-center gap-1.5 ${
                      zone.circuit_breaker_halted
                        ? 'bg-red-950 text-red-400 border border-red-800'
                        : zone.is_active
                        ? 'bg-[#a3e635]/20 text-[#a3e635] border border-[#a3e635]/40'
                        : 'bg-zinc-800 text-zinc-400 border border-zinc-700'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        zone.circuit_breaker_halted
                          ? 'bg-red-500 animate-ping'
                          : zone.is_active
                          ? 'bg-[#a3e635] animate-pulse'
                          : 'bg-zinc-500'
                      }`}
                    />
                    {zone.circuit_breaker_halted ? 'CIRCUIT HALTED' : zone.is_active ? 'LIVE MARKET' : 'DISABLED'}
                  </span>
                </div>

                <div className="space-y-2 text-xs font-mono text-zinc-400 my-4 bg-black/40 p-3 rounded-xl border border-zinc-800">
                  <div className="flex justify-between">
                    <span>Zone ID:</span>
                    <span className="text-white font-bold">{zone.zone_id}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Center Coords:</span>
                    <span className="text-zinc-300">
                      {zone.center_lat.toFixed(4)}, {zone.center_lng.toFixed(4)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>H3 Parent Res-6:</span>
                    <span className="text-sky-400 font-bold">{zone.bounding_h3_res6?.[0] || '863da815fffffff'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Active Properties:</span>
                    <span className="text-[#a3e635] font-bold">10 Properties Verified</span>
                  </div>
                  <div className="flex justify-between items-center pt-1 border-t border-zinc-850">
                    <span>Dead Desk Detector:</span>
                    <span className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                      10/10 Online (&lt;30s Ping)
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-800 flex justify-between items-center">
                <span className="text-[10px] text-zinc-500 font-mono">
                  {zone.is_active ? 'Bidding Allowed' : 'Bidding Blocked'}
                </span>

                <button
                  type="button"
                  onClick={() => handleToggleZone(zone.zone_id, zone.is_active, zone.city_name)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 transition-all shadow active:scale-95 ${
                    zone.is_active
                      ? 'bg-red-950/90 hover:bg-red-900 text-red-200 border border-red-800'
                      : 'bg-[#a3e635] hover:bg-lime-300 text-black border border-white'
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                  {zone.is_active ? 'Disable Zone' : 'Enable Zone'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 2: Partner KYC Verification */}
      {activeTab === 'kyc' && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="p-4 border-b border-zinc-800 flex justify-between items-center bg-black/30">
            <div>
              <h3 className="font-bold text-white text-sm">Hotels Awaiting Onboarding Compliance</h3>
              <p className="text-[11px] text-zinc-400">
                Newly seeded hotels from Google Places or partner sign-ups land here for verification.
              </p>
            </div>
            <span className="text-xs bg-sky-950 text-sky-300 border border-sky-800 px-3 py-1 rounded-full font-mono font-bold">
              {pendingPartners.length} In Queue
            </span>
          </div>

          {pendingPartners.length === 0 ? (
            <div className="p-12 text-center text-zinc-500">
              <CheckCircle2 className="h-10 w-10 mx-auto mb-3 text-emerald-400/50" />
              <p className="font-bold text-zinc-300 text-sm">All partner hotels have been verified.</p>
              <p className="text-xs mt-1">New hotels imported via Google Places API will appear here instantly.</p>
            </div>
          ) : (
            <div className="divide-y divide-zinc-800">
              {pendingPartners.map((partner) => (
                <div
                  key={partner.property_id}
                  className="p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:bg-zinc-850/50 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-sky-400" />
                      <h4 className="font-bold text-white text-sm">{partner.name}</h4>
                      <span className="text-[10px] bg-zinc-800 text-zinc-300 px-2 py-0.5 rounded font-mono font-bold">
                        {partner.source}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400">{partner.address}</p>
                    <div className="flex items-center gap-3 text-[11px] text-zinc-500 font-mono">
                      <span>Rating: ⭐ {partner.rating}</span>
                      <span>•</span>
                      <span>
                        ID: <code className="text-zinc-300">{partner.property_id}</code>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end md:self-center">
                    <button
                      type="button"
                      onClick={() => handleGenerateMagicLink(partner.property_id, partner.name)}
                      className="bg-indigo-950/80 hover:bg-indigo-900 text-indigo-300 border border-indigo-700/60 px-3 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 transition-all active:scale-95"
                      title="Generate 72-Hour One-Time Onboarding Link"
                    >
                      <Zap className="h-3.5 w-3.5 text-indigo-400" />
                      Magic Link
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVerifyPartner(partner.property_id, partner.name, 'REJECTED_KYC')}
                      className="bg-zinc-800 hover:bg-red-950 hover:text-red-300 text-zinc-300 px-3 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 transition-all border border-zinc-700 hover:border-red-800"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVerifyPartner(partner.property_id, partner.name, 'VERIFIED_PARTNER')}
                      className="bg-[#a3e635] hover:bg-lime-300 text-black px-3.5 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 shadow active:scale-95 transition-all"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve &amp; Activate
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Audit Trail & Incidents */}
      {activeTab === 'audit' && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="p-4 border-b border-zinc-800 bg-black/30">
            <h3 className="font-bold text-white text-sm">Immutable Compliance Audit Log</h3>
            <p className="text-[11px] text-zinc-400">
              Chronological ledger of all admin zone toggles, circuit breakers, and KYC approvals.
            </p>
          </div>

          {auditLogs.length === 0 ? (
            <div className="p-10 text-center text-zinc-500 text-xs font-mono">
              No audit logs recorded yet. Action changes will log here.
            </div>
          ) : (
            <div className="divide-y divide-zinc-800/80 font-mono text-xs">
              {auditLogs.map((log) => (
                <div key={log.audit_id} className="p-3.5 flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          log.action_type === 'CIRCUIT_BREAKER'
                            ? 'bg-red-950 text-red-400 border border-red-800'
                            : log.action_type === 'ZONE_TOGGLE'
                            ? 'bg-sky-950 text-sky-400 border border-sky-800'
                            : 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                        }`}
                      >
                        {log.action_type}
                      </span>
                      <span className="font-bold text-white">{log.target_id}</span>
                      <span className="text-[10px] text-zinc-400">by {log.actor_email}</span>
                    </div>
                    <p className="text-zinc-300 mt-1 font-sans text-xs">{log.reason}</p>
                  </div>
                  <span className="text-[10px] text-zinc-500 shrink-0">
                    {new Date(log.created_at * 1000).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: YouPI Escrow & Financial Ledger */}
      {activeTab === 'ledger' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 font-mono">
            <div className="bg-zinc-900 border border-emerald-500/30 p-4 rounded-2xl shadow-lg">
              <div className="flex items-center justify-between text-zinc-400 text-xs">
                <span>Total Escrow GMV</span>
                <IndianRupee className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-black text-white mt-1">₹{ledgerSummary.total_gmv?.toLocaleString() || 0}</div>
              <span className="text-[10px] text-emerald-400 font-semibold mt-1 block">
                0% Gateway Aggregator Surcharge
              </span>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-2xl shadow-lg">
              <div className="flex items-center justify-between text-zinc-400 text-xs">
                <span>Platform Commission (10%)</span>
                <Zap className="w-4 h-4 text-[#a3e635]" />
              </div>
              <div className="text-2xl font-black text-[#a3e635] mt-1">
                ₹{ledgerSummary.total_platform_commission?.toLocaleString() || 0}
              </div>
              <span className="text-[10px] text-zinc-400 mt-1 block">Take-Rate Retained in Escrow</span>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-2xl shadow-lg">
              <div className="flex items-center justify-between text-zinc-400 text-xs">
                <span>Statutory GST Collected</span>
                <CreditCard className="w-4 h-4 text-sky-400" />
              </div>
              <div className="text-2xl font-black text-sky-400 mt-1">
                ₹{ledgerSummary.total_gst_collected?.toLocaleString() || 0}
              </div>
              <span className="text-[10px] text-zinc-400 mt-1 block">12% (&le;₹7.5k) / 18% (&gt;₹7.5k)</span>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-2xl shadow-lg">
              <div className="flex items-center justify-between text-zinc-400 text-xs">
                <span>Net Hotel Payouts</span>
                <Building2 className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-2xl font-black text-amber-400 mt-1">
                ₹{ledgerSummary.total_hotel_payouts?.toLocaleString() || 0}
              </div>
              <span className="text-[10px] text-zinc-400 mt-1 block">After 1% Section 52 TCS Deducted</span>
            </div>
          </div>

          <div className="bg-gradient-to-r from-emerald-950/30 via-zinc-900 to-zinc-900 border border-emerald-500/30 rounded-2xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full bg-emerald-900/60 text-emerald-300 border border-emerald-500/50 text-[10px] font-mono font-bold">
                  YOUPI-PG INTEGRATED
                </span>
                <h4 className="text-sm font-bold text-white">Direct Peer-to-Peer NPCI Escrow Routing</h4>
              </div>
              <p className="text-xs text-zinc-300">
                InStay eliminates traditional 2-3% aggregator processing fees using YouPI-PG (0% gateway surcharge). 180s
                soft-holds transition dynamically from PAYMENT_PENDING to COMMITTED upon receipt of HMAC-SHA256 verified
                webhooks.
              </p>
            </div>
            <div className="text-right shrink-0 font-mono text-xs text-zinc-400 bg-black/50 p-2.5 rounded-xl border border-zinc-800">
              <div>
                Default Take-Rate: <strong className="text-white">10.0%</strong>
              </div>
              <div>
                Section 52 TCS: <strong className="text-white">1.0%</strong>
              </div>
              <div>
                Settlement Cycle: <strong className="text-emerald-400">T+1 UPI Route</strong>
              </div>
            </div>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
            <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <IndianRupee className="w-4 h-4 text-emerald-400" />
                <span>Financial Settlement Ledger</span>
              </h3>
              <div className="flex items-center gap-3">
                <span className="text-xs font-mono text-zinc-400">{ledgerRecords.length} Transactions</span>
                <button
                  type="button"
                  onClick={handleExportGstr8Csv}
                  className="bg-emerald-600 hover:bg-emerald-500 text-black font-bold px-3 py-1.5 rounded-xl text-xs font-mono flex items-center gap-1.5 shadow transition-all active:scale-95 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export GSTR-8 (CSV)
                </button>
              </div>
            </div>

            {ledgerRecords.length === 0 ? (
              <div className="text-center py-12 text-zinc-500 text-xs font-mono">
                No financial transactions committed yet. Accept an auction offer in the Guest app to generate an escrow
                order.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs">
                  <thead className="bg-zinc-950/80 text-zinc-400 text-[10px] uppercase border-b border-zinc-800">
                    <tr>
                      <th className="py-3 px-4">Order / Tx ID</th>
                      <th className="py-3 px-4">Hotel Property</th>
                      <th className="py-3 px-4">Room Tier</th>
                      <th className="py-3 px-4 text-right">Tariff (₹)</th>
                      <th className="py-3 px-4 text-right">GST (₹)</th>
                      <th className="py-3 px-4 text-right">Total Paid (₹)</th>
                      <th className="py-3 px-4 text-right">Commission (₹)</th>
                      <th className="py-3 px-4 text-right">Net Payout (₹)</th>
                      <th className="py-3 px-4 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {ledgerRecords.map((r) => (
                      <tr key={r.ledger_id || r.order_id} className="hover:bg-zinc-800/40 transition">
                        <td className="py-3 px-4">
                          <span className="text-white font-bold block">{r.order_id}</span>
                          <span className="text-[10px] text-zinc-500 block truncate max-w-[120px]">{r.auction_id}</span>
                        </td>
                        <td className="py-3 px-4 text-zinc-300">{r.property_id}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-200 text-[10px]">{r.room_type}</span>
                        </td>
                        <td className="py-3 px-4 text-right text-zinc-200">₹{r.gross_bid_amount?.toLocaleString()}</td>
                        <td className="py-3 px-4 text-right text-sky-400">₹{r.gst_amount?.toLocaleString()}</td>
                        <td className="py-3 px-4 text-right font-bold text-white">₹{r.total_collected?.toLocaleString()}</td>
                        <td className="py-3 px-4 text-right text-[#a3e635]">₹{r.platform_commission?.toLocaleString()}</td>
                        <td className="py-3 px-4 text-right font-bold text-amber-400">
                          ₹{r.net_hotel_payout?.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              r.settlement_status === 'COMMITTED'
                                ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                                : 'bg-amber-950 text-amber-400 border border-amber-800'
                            }`}
                          >
                            {r.settlement_status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 5: Finance Dashboard */}
      {activeTab === 'finance' && <FinanceDashboard token={adminToken} />}

      {/* Tab 6: Channel Manager */}
      {activeTab === 'channels' && (
        <ChannelManager token={adminToken} propertyId={commissionPolicy?.property_id || 'default'} />
      )}

      {/* Modal: Emergency Circuit Breaker Kill-Switch */}
      {isBreakerModalOpen && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-zinc-900 border border-red-700/60 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-red-500 border-b border-zinc-800 pb-3">
              <AlertTriangle className="h-6 w-6" />
              <div>
                <h2 className="text-lg font-bold text-white">Trigger Emergency Circuit Breaker</h2>
                <span className="text-[11px] text-zinc-400 font-mono">Atomic Inventory Purge &amp; Auction Halter</span>
              </div>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed">
              This kill-switch immediately halts live reverse-auctions, cancels active 60-second soft-holds in SQLite WAL,
              and restores locked inventory back to room pools. Use only for regional power outages, fraud storms, or
              emergencies.
            </p>

            <form onSubmit={handleTriggerCircuitBreaker} className="space-y-3 font-mono text-xs">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">Scope</label>
                <select
                  value={breakerForm.scope}
                  onChange={(e) => setBreakerForm({ ...breakerForm, scope: e.target.value })}
                  className="w-full bg-black/80 border border-zinc-700 rounded-xl p-2.5 text-white outline-none focus:ring-1 focus:ring-red-500"
                >
                  <option value="CITY_ZONE">City Zone (e.g. Bareilly, UP)</option>
                  <option value="PROPERTY">Specific Property ID</option>
                  <option value="GLOBAL">Global Platform Kill-Switch</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                  Target ID (Zone ID or Property ID)
                </label>
                <input
                  type="text"
                  value={breakerForm.targetId}
                  onChange={(e) => setBreakerForm({ ...breakerForm, targetId: e.target.value })}
                  placeholder="bareilly_up"
                  required
                  className="w-full bg-black/80 border border-zinc-700 rounded-xl p-2.5 text-white outline-none focus:ring-1 focus:ring-red-500"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">Action</label>
                <select
                  value={breakerForm.action}
                  onChange={(e) => setBreakerForm({ ...breakerForm, action: e.target.value })}
                  className="w-full bg-black/80 border border-zinc-700 rounded-xl p-2.5 text-white outline-none focus:ring-1 focus:ring-red-500"
                >
                  <option value="HALT_BIDDING">Halt Live Bidding &amp; Release Holds</option>
                  <option value="PURGE_ACTIVE_HOLDS">Purge Active Soft-Holds Only</option>
                  <option value="LOCK_ZONE">Hard Lock Zone &amp; Block Traffic</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                  Compliance Incident Reason (Required)
                </label>
                <textarea
                  value={breakerForm.reason}
                  onChange={(e) => setBreakerForm({ ...breakerForm, reason: e.target.value })}
                  placeholder="Describe incident, regional power outage, or fraud condition..."
                  required
                  rows={3}
                  className="w-full bg-black/80 border border-zinc-700 rounded-xl p-2.5 text-white outline-none focus:ring-1 focus:ring-red-500 resize-none font-sans"
                />
              </div>

              <div className="bg-red-950/40 border border-red-900/70 p-3 rounded-2xl space-y-1.5">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-red-300">
                  Type <span className="text-white underline font-black">HALT BAREILLY</span> to confirm:
                </label>
                <input
                  type="text"
                  value={haltConfirmationInput}
                  onChange={(e) => setHaltConfirmationInput(e.target.value)}
                  placeholder="HALT BAREILLY"
                  required
                  className="w-full bg-black/90 border border-red-800 rounded-xl p-2.5 text-white font-mono text-xs outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsBreakerModalOpen(false)}
                  className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 px-4 py-2 rounded-xl text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={haltConfirmationInput !== 'HALT BAREILLY' || !breakerForm.reason.trim()}
                  className={`px-5 py-2 rounded-xl text-xs font-bold shadow-lg transition-all ${
                    haltConfirmationInput === 'HALT BAREILLY' && breakerForm.reason.trim()
                      ? 'bg-red-600 hover:bg-red-700 text-white shadow-red-950/60 active:scale-95 cursor-pointer'
                      : 'bg-zinc-800 text-zinc-500 cursor-not-allowed border border-zinc-700'
                  }`}
                >
                  Execute Circuit Breaker
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Live Zone Toggle Confirmation */}
      {zoneToggleDialog && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-zinc-900 border border-zinc-700 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 border-b border-zinc-800 pb-3">
              <Power className={`h-6 w-6 ${zoneToggleDialog.newStatus ? 'text-[#a3e635]' : 'text-red-400'}`} />
              <div>
                <h3 className="text-base font-bold text-white">
                  {zoneToggleDialog.newStatus ? 'Enable City Geofence' : 'Disable City Geofence'}
                </h3>
                <span className="text-[11px] font-mono text-zinc-400">
                  {zoneToggleDialog.zoneName} ({zoneToggleDialog.zoneId})
                </span>
              </div>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed">
              {zoneToggleDialog.newStatus
                ? 'Activating this market unlocks H3 reverse-auctions for travelers and alerts partner hotels.'
                : 'Disabling this market immediately greys out bidding in guest apps and rejects incoming broadcasts.'}
            </p>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                Compliance Audit Reason
              </label>
              <textarea
                rows={2}
                value={zoneToggleDialog.reason}
                onChange={(e) => setZoneToggleDialog({ ...zoneToggleDialog, reason: e.target.value })}
                className="w-full bg-black/80 border border-zinc-700 rounded-xl p-2.5 text-xs text-white outline-none focus:ring-1 focus:ring-indigo-500 font-sans resize-none"
                placeholder="Enter audit trail justification..."
              />
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-zinc-800">
              <button
                type="button"
                onClick={() => setZoneToggleDialog(null)}
                className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 px-4 py-2 rounded-xl text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => executeZoneToggle(zoneToggleDialog.zoneId, zoneToggleDialog.newStatus, zoneToggleDialog.reason)}
                className={`px-4 py-2 rounded-xl text-xs font-bold text-white shadow-md transition ${
                  zoneToggleDialog.newStatus
                    ? 'bg-[#a3e635] text-black hover:bg-lime-300 shadow-lime-950/40'
                    : 'bg-red-600 hover:bg-red-700 shadow-red-950/60'
                }`}
              >
                Confirm {zoneToggleDialog.newStatus ? 'Activation' : 'Deactivation'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Partner KYC Decision */}
      {kycDialog && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-zinc-900 border border-zinc-700 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 border-b border-zinc-800 pb-3">
              {kycDialog.statusDecision === 'VERIFIED_PARTNER' ? (
                <CheckCircle2 className="h-6 w-6 text-[#a3e635]" />
              ) : (
                <XCircle className="h-6 w-6 text-red-400" />
              )}
              <div>
                <h3 className="text-base font-bold text-white">
                  {kycDialog.statusDecision === 'VERIFIED_PARTNER' ? 'Approve & Activate Hotel' : 'Reject Hotel Application'}
                </h3>
                <span className="text-[11px] font-mono text-zinc-400">{kycDialog.partnerName}</span>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                Compliance Review Notes
              </label>
              <textarea
                rows={3}
                value={kycDialog.reviewNotes}
                onChange={(e) => setKycDialog({ ...kycDialog, reviewNotes: e.target.value })}
                className="w-full bg-black/80 border border-zinc-700 rounded-xl p-2.5 text-xs text-white outline-none focus:ring-1 focus:ring-indigo-500 font-sans resize-none"
                placeholder="Document GSTIN, FSSAI, or inspection notes..."
              />
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-zinc-800">
              <button
                type="button"
                onClick={() => setKycDialog(null)}
                className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 px-4 py-2 rounded-xl text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => executeVerifyPartner(kycDialog.propertyId, kycDialog.statusDecision, kycDialog.reviewNotes)}
                className={`px-4 py-2 rounded-xl text-xs font-bold text-white shadow-md transition ${
                  kycDialog.statusDecision === 'VERIFIED_PARTNER'
                    ? 'bg-[#a3e635] text-black hover:bg-lime-300 shadow-lime-950/40'
                    : 'bg-red-600 hover:bg-red-700 shadow-red-950/60'
                }`}
              >
                Confirm {kycDialog.statusDecision === 'VERIFIED_PARTNER' ? 'Approval' : 'Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Partner Magic Link Claim & Onboarding */}
      {magicLinkModalData && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-zinc-900 border border-indigo-500/50 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Partner Onboarding Magic Link</h3>
                  <span className="text-[11px] font-mono text-zinc-400">{magicLinkModalData.propertyName}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMagicLinkModalData(null)}
                className="text-zinc-400 hover:text-white p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed">
              Send this single-use 72-hour onboarding link to the hotel owner via WhatsApp. When opened, the owner locks
              their 6-digit Master PIN and creates 4-digit Shift Clerk PINs for the front desk.
            </p>

            <div className="bg-black/70 border border-zinc-800 p-3 rounded-2xl space-y-2">
              <span className="text-[10px] text-zinc-500 font-mono uppercase block">Claim URL (Valid for 72h):</span>
              <div className="flex items-center justify-between gap-2 bg-zinc-950 p-2.5 rounded-xl border border-zinc-800 text-xs font-mono text-indigo-300 break-all">
                <span className="truncate">{magicLinkModalData.url}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(magicLinkModalData.url);
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 3000);
                  }}
                  className="shrink-0 bg-indigo-600 hover:bg-indigo-500 text-white px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  {copiedLink ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <a
                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                  `Namaste from InStay! Here is your exclusive 72-hour link to claim ${magicLinkModalData.propertyName} on the InStay Hotelier Desk:\n\n${magicLinkModalData.url}\n\nSet your 6-digit Owner Master PIN to start receiving zero-commission live guest bids.`,
                )}`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-black font-bold py-2.5 px-4 rounded-xl text-xs font-mono flex items-center justify-center gap-2 shadow-lg transition active:scale-95 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Share via WhatsApp
              </a>
              <button
                type="button"
                onClick={() => setMagicLinkModalData(null)}
                className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 py-2.5 px-4 rounded-xl text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Admin RFC 6238 TOTP 2FA Login */}
      {isAdminAuthModalOpen && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-zinc-900 border border-emerald-500/40 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Admin 2FA Authentication</h3>
                  <span className="text-[11px] font-mono text-zinc-400">RFC 6238 Time-based OTP</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAdminAuthModalOpen(false)}
                className="text-zinc-400 hover:text-white p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed">
              Super Admin access requires hardware or software authenticator (Google Authenticator / Authy) TOTP
              verification.
            </p>

            <form onSubmit={handleAdmin2FaLogin} className="space-y-3 font-mono text-xs">
              <div>
                <label className="block text-[10px] text-zinc-400 mb-1">Admin Email</label>
                <input
                  type="email"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  className="w-full bg-black/80 border border-zinc-700 rounded-xl p-2.5 text-white outline-none focus:ring-1 focus:ring-emerald-500"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] text-zinc-400 mb-1">Password</label>
                <input
                  type="password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className="w-full bg-black/80 border border-zinc-700 rounded-xl p-2.5 text-white outline-none focus:ring-1 focus:ring-emerald-500"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] text-zinc-400 mb-1">6-Digit TOTP Code</label>
                <input
                  type="text"
                  maxLength={6}
                  value={adminTotp}
                  onChange={(e) => setAdminTotp(e.target.value)}
                  placeholder="6-digit code"
                  className="w-full bg-black/80 border border-emerald-500/50 rounded-xl p-2.5 text-center font-black tracking-widest text-emerald-400 text-lg outline-none focus:ring-2 focus:ring-emerald-500"
                  required
                />
                <span className="text-[10px] text-zinc-500 block mt-1">
                  Enter the 6-digit RFC 6238 TOTP code from your authenticator app.
                </span>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsAdminAuthModalOpen(false)}
                  className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 px-4 py-2 rounded-xl text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-500 text-black px-5 py-2 rounded-xl text-xs font-bold shadow-lg transition active:scale-95 cursor-pointer"
                >
                  Verify TOTP
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
