import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Globe2,
  Building2,
  Map as MapIcon,
  ShieldCheck,
  AlertTriangle,
  ReceiptIndianRupee,
  ScrollText,
  Search,
  Plus,
  RefreshCw,
  Download,
  Copy,
  Check,
  LogOut,
  X,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { formatPaiseToINR } from '@instay/shared-types/financials';
import { validateIndianGstin } from '@instay/shared-types/gstin';
import {
  createRoleHttpClient,
  formatApiError,
  loadRoleSession,
  saveRoleSession,
  type AdminSession,
} from '../config';
import {
  bootstrapSuperAdmin,
  createAdminZone,
  downloadAdminTaxExport,
  executeAdminCircuitBreaker,
  executeAdminRelocation,
  fetchAdminAuditLogs,
  fetchAdminLedgerSummary,
  fetchAdminProperties,
  fetchAdminZones,
  fetchPendingKycPartners,
  loginSuperAdmin,
  onboardAdminProperty,
  refreshAdminPropertyPlace,
  searchGooglePlaces,
  toggleAdminProperty,
  toggleAdminZone,
  V7WebSocketClient,
  verifyAdminPartnerKyc,
  type WsConnectionState,
} from '../api/v7-client';
import {
  CANONICAL_ROOM_TIERS,
  type AdminAuditLogItem,
  type AdminLedgerSummary,
  type AdminPropertyItem,
  type AdminZoneItem,
  type CanonicalRoomTier,
  type GooglePlaceResult,
  type LiveWsEvent,
  type OnboardPropertyResponse,
  type PendingPartnerKycItem,
} from '../api/types';

type AdminSection =
  | 'discovery'
  | 'properties'
  | 'zones'
  | 'kyc'
  | 'emergency'
  | 'finance'
  | 'audit';

interface AdminViewProps {
  apiBaseUrl: string;
}

export function AdminView({ apiBaseUrl }: AdminViewProps) {
  const [section, setSection] = useState<AdminSection>('discovery');
  const [session, setSession] = useState<AdminSession | null>(() =>
    loadRoleSession<AdminSession>('admin')
  );

  // Auth form state
  const [authMode, setAuthMode] = useState<'login' | 'bootstrap'>('login');
  const [email, setEmail] = useState(session?.email ?? '');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [bootstrapSecret, setBootstrapSecret] = useState('');
  const [bootstrapTotpSecret, setBootstrapTotpSecret] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Live WS operational feed
  const [wsState, setWsState] = useState<WsConnectionState>('DISCONNECTED');
  const [wsEvents, setWsEvents] = useState<LiveWsEvent[]>([]);
  const wsRef = useRef<V7WebSocketClient | null>(null);

  // Google Places Discovery & Onboard Drawer
  const [placesMode, setPlacesMode] = useState<'text' | 'nearby'>('text');
  const [placesQuery, setPlacesQuery] = useState('');
  const [placesLat, setPlacesLat] = useState('');
  const [placesLng, setPlacesLng] = useState('');
  const [placesRadiusM, setPlacesRadiusM] = useState('10000');
  const [placesRegion, setPlacesRegion] = useState('');
  const [placesLoading, setPlacesLoading] = useState(false);
  const [placesResults, setPlacesResults] = useState<GooglePlaceResult[]>([]);

  // 1-Click Onboard Drawer State
  const [onboardTarget, setOnboardTarget] = useState<GooglePlaceResult | null>(null);
  const [onboardGstin, setOnboardGstin] = useState('');
  const [onboardPan, setOnboardPan] = useState('');
  const [onboardEntityType, setOnboardEntityType] = useState('PRIVATE_LIMITED');
  const [onboardActivateNow, setOnboardActivateNow] = useState(true);
  const [onboardStatus, setOnboardStatus] = useState('VERIFIED');
  const [onboardRooms, setOnboardRooms] = useState<Record<CanonicalRoomTier, { rooms: number; floorRupees: number }>>({
    STANDARD: { rooms: 6, floorRupees: 1600 },
    DELUXE: { rooms: 8, floorRupees: 2400 },
    EXECUTIVE: { rooms: 4, floorRupees: 3500 },
    SUITE: { rooms: 2, floorRupees: 5200 },
  });
  const [onboardBusy, setOnboardBusy] = useState(false);
  const [createdCredentials, setCreatedCredentials] = useState<OnboardPropertyResponse | null>(null);

  // Directory, Zones, KYC, Ledger, Audit
  const [propFilters, setPropFilters] = useState({
    city: '',
    zone_id: '',
    is_active: '',
    onboarding_status: '',
    search: '',
  });
  const [properties, setProperties] = useState<AdminPropertyItem[]>([]);
  const [zones, setZones] = useState<AdminZoneItem[]>([]);
  const [newZone, setNewZone] = useState({
    zone_id: '',
    name: '',
    city: '',
    country: 'IN',
    center_lat: '',
    center_lng: '',
  });
  const [pendingKyc, setPendingKyc] = useState<PendingPartnerKycItem[]>([]);
  const [ledger, setLedger] = useState<AdminLedgerSummary | null>(null);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogItem[]>([]);

  // Emergency Ops forms
  const [cbScope, setCbScope] = useState<'PROPERTY' | 'CITY_ZONE' | 'GLOBAL'>('PROPERTY');
  const [cbTargetId, setCbTargetId] = useState('');
  const [cbIsHalted, setCbIsHalted] = useState(true);
  const [cbReason, setCbReason] = useState('');
  const [cbTotp, setCbTotp] = useState('');

  const [relocBookingId, setRelocBookingId] = useState('');
  const [relocBackupPropertyId, setRelocBackupPropertyId] = useState('');
  const [relocBackupRupees, setRelocBackupRupees] = useState('2500');
  const [relocReason, setRelocReason] = useState('');
  const [relocTotp, setRelocTotp] = useState('');

  // Shared UI status
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const client = useMemo(
    () => createRoleHttpClient(apiBaseUrl, () => session?.token ?? null),
    [apiBaseUrl, session?.token]
  );

  const gstinCheck = useMemo(() => {
    if (!onboardGstin.trim()) return null;
    return validateIndianGstin(onboardGstin);
  }, [onboardGstin]);

  const loadProperties = useCallback(async () => {
    if (!session) return;
    setBusyKey('properties');
    setErrorMsg(null);
    try {
      const res = await fetchAdminProperties(client, propFilters);
      setProperties(Array.isArray(res) ? res : (res?.properties ?? []));
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setBusyKey(null);
    }
  }, [client, propFilters, session]);

  const loadZones = useCallback(async () => {
    if (!session) return;
    setBusyKey('zones');
    setErrorMsg(null);
    try {
      const res = await fetchAdminZones(client);
      setZones(Array.isArray(res) ? res : (res?.zones ?? []));
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setBusyKey(null);
    }
  }, [client, session]);

  const loadPendingKyc = useCallback(async () => {
    if (!session) return;
    setBusyKey('kyc');
    setErrorMsg(null);
    try {
      const res = await fetchPendingKycPartners(client);
      setPendingKyc(Array.isArray(res) ? res : (res?.partners ?? []));
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setBusyKey(null);
    }
  }, [client, session]);

  const loadLedger = useCallback(async () => {
    if (!session) return;
    setBusyKey('ledger');
    setErrorMsg(null);
    try {
      const res = await fetchAdminLedgerSummary(client);
      setLedger(res);
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setBusyKey(null);
    }
  }, [client, session]);

  const loadAuditLogs = useCallback(async () => {
    if (!session) return;
    setBusyKey('audit');
    setErrorMsg(null);
    try {
      const res = await fetchAdminAuditLogs(client);
      const list = Array.isArray(res) ? res : (res?.logs ?? res?.audit_logs ?? []);
      setAuditLogs(list);
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setBusyKey(null);
    }
  }, [client, session]);

  // Connect WS /ws/admin?token={JWT}
  useEffect(() => {
    if (!session) {
      wsRef.current?.disconnect();
      wsRef.current = null;
      setWsState('DISCONNECTED');
      return;
    }

    const socket = new V7WebSocketClient(
      apiBaseUrl,
      '/ws/admin',
      session.token,
      (evt) => {
        setWsEvents((prev) => [{ ...evt, receivedAtMs: Date.now() }, ...prev].slice(0, 20));
        if (evt.type === 'PROPERTY_ONBOARDED' || evt.type === 'PROPERTY_STATUS_CHANGED') {
          void loadProperties();
        }
        if (evt.type === 'ZONE_STATUS_CHANGED') {
          void loadZones();
        }
      },
      setWsState
    );

    wsRef.current = socket;
    socket.connect();

    return () => {
      socket.disconnect();
    };
  }, [apiBaseUrl, session, loadProperties, loadZones]);

  // Load active section data automatically on tab switch
  useEffect(() => {
    if (!session) return;
    if (section === 'properties') void loadProperties();
    if (section === 'zones') void loadZones();
    if (section === 'kyc') void loadPendingKyc();
    if (section === 'finance') void loadLedger();
    if (section === 'audit') void loadAuditLogs();
  }, [section, session, loadProperties, loadZones, loadPendingKyc, loadLedger, loadAuditLogs]);

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      if (authMode === 'bootstrap') {
        const res = await bootstrapSuperAdmin(client, {
          email: email.trim(),
          password,
          full_name: fullName.trim() || undefined,
          bootstrap_secret: bootstrapSecret.trim() || undefined,
        });
        if (res.totp_secret) {
          setBootstrapTotpSecret(res.totp_secret);
        }
        const token = res.access_token || res.token;
        if (token) {
          const next: AdminSession = {
            token,
            email: res.email || email.trim(),
            adminId: res.admin_id,
          };
          saveRoleSession('admin', next);
          setSession(next);
        } else {
          setAuthMode('login');
          setSuccessMsg(
            res.detail ?? 'Super Admin bootstrapped. Save your TOTP secret and sign in.'
          );
        }
      } else {
        const res = await loginSuperAdmin(client, {
          email: email.trim(),
          password,
          totp_code: totpCode.trim(),
        });
        const token = res.access_token || res.token || '';
        if (!token) {
          throw new Error('Backend did not return an admin JWT.');
        }
        const next: AdminSession = {
          token,
          email: res.email || email.trim(),
          adminId: res.admin_id,
        };
        saveRoleSession('admin', next);
        setSession(next);
        setPassword('');
        setTotpCode('');
      }
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = () => {
    saveRoleSession('admin', null);
    setSession(null);
    setWsEvents([]);
  };

  const handlePlacesSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlacesLoading(true);
    setErrorMsg(null);
    try {
      const payload =
        placesMode === 'text'
          ? {
              mode: 'text' as const,
              text_query: placesQuery.trim(),
              region_code: placesRegion.trim() || undefined,
            }
          : {
              mode: 'nearby' as const,
              lat: Number(placesLat),
              lng: Number(placesLng),
              radius_meters: Number(placesRadiusM) || 10000,
              region_code: placesRegion.trim() || undefined,
            };
      const res = await searchGooglePlaces(client, payload);
      setPlacesResults(res.results ?? res.places ?? []);
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setPlacesLoading(false);
    }
  };

  const handleOnboardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onboardTarget) return;
    setOnboardBusy(true);
    setErrorMsg(null);
    try {
      const roomTiers = CANONICAL_ROOM_TIERS.filter((tier) => onboardRooms[tier].rooms > 0).map(
        (tier) => ({
          room_tier: tier,
          total_rooms: onboardRooms[tier].rooms,
          floor_price_paise: Math.round(onboardRooms[tier].floorRupees * 100),
        })
      );

      const res = await onboardAdminProperty(client, {
        place_id: onboardTarget.place_id,
        name: onboardTarget.name,
        city: onboardTarget.city,
        address: onboardTarget.formatted_address ?? onboardTarget.address,
        lat: onboardTarget.lat,
        lng: onboardTarget.lng,
        gstin: onboardGstin.trim() || undefined,
        pan: onboardPan.trim() || undefined,
        entity_type: onboardEntityType,
        room_tiers: roomTiers,
        activate_immediately: onboardActivateNow,
        onboarding_status: onboardStatus,
      });

      setCreatedCredentials(res);
      setPlacesResults((prev) =>
        prev.map((p) =>
          p.place_id === onboardTarget.place_id
            ? { ...p, already_onboarded: true, existing_property_id: res.property_id }
            : p
        )
      );
      setOnboardTarget(null);
      setOnboardGstin('');
      setOnboardPan('');
      setSuccessMsg(`Property "${onboardTarget.name}" onboarded (${res.property_id}).`);
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setOnboardBusy(false);
    }
  };

  const handleToggleProperty = async (prop: AdminPropertyItem) => {
    setBusyKey(`toggle-${prop.property_id}`);
    setErrorMsg(null);
    try {
      const nextState = !prop.is_active;
      await toggleAdminProperty(client, prop.property_id, {
        is_active: nextState,
        reason: nextState ? 'Enabled by Super Admin' : 'Paused by Super Admin',
      });
      setProperties((prev) =>
        prev.map((p) => (p.property_id === prop.property_id ? { ...p, is_active: nextState } : p))
      );
      setSuccessMsg(`${prop.name} is now ${nextState ? 'active' : 'paused'}.`);
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setBusyKey(null);
    }
  };

  const handleRefreshPlace = async (prop: AdminPropertyItem) => {
    setBusyKey(`refresh-${prop.property_id}`);
    setErrorMsg(null);
    try {
      const res = await refreshAdminPropertyPlace(client, prop.property_id);
      setSuccessMsg(res.detail ?? `Refreshed Google Places metadata for ${prop.name}.`);
      void loadProperties();
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newZone.zone_id.trim() || !newZone.city.trim()) return;
    setBusyKey('create-zone');
    setErrorMsg(null);
    try {
      await createAdminZone(client, {
        zone_id: newZone.zone_id.trim(),
        name: newZone.name.trim() || newZone.city.trim(),
        city: newZone.city.trim(),
        country: newZone.country.trim() || undefined,
        center_lat: newZone.center_lat ? Number(newZone.center_lat) : undefined,
        center_lng: newZone.center_lng ? Number(newZone.center_lng) : undefined,
      });
      setNewZone({ zone_id: '', name: '', city: '', country: 'IN', center_lat: '', center_lng: '' });
      setSuccessMsg('Operating city zone created.');
      void loadZones();
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleZone = async (zone: AdminZoneItem, resetBreaker = false) => {
    setBusyKey(`zone-${zone.zone_id}`);
    setErrorMsg(null);
    try {
      const nextActive = resetBreaker ? true : !zone.is_active;
      await toggleAdminZone(client, zone.zone_id, {
        is_active: nextActive,
        reset_circuit_breaker: resetBreaker,
        reason: resetBreaker
          ? 'Zone resumed & circuit breaker reset by Super Admin'
          : nextActive
            ? 'Zone activated by Super Admin'
            : 'Zone paused by Super Admin',
      });
      setSuccessMsg(`Updated zone ${zone.zone_id}.`);
      void loadZones();
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setBusyKey(null);
    }
  };

  const handleVerifyKyc = async (propertyId: string, approved: boolean) => {
    setBusyKey(`kyc-${propertyId}`);
    setErrorMsg(null);
    try {
      await verifyAdminPartnerKyc(client, propertyId, {
        approved,
        reason: approved ? 'KYC documents verified' : 'KYC rejected pending correction',
      });
      setPendingKyc((prev) => prev.filter((p) => p.property_id !== propertyId));
      setSuccessMsg(`Partner ${propertyId} ${approved ? 'approved' : 'rejected'}.`);
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setBusyKey(null);
    }
  };

  const handleCircuitBreaker = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('circuit-breaker');
    setErrorMsg(null);
    try {
      const res = await executeAdminCircuitBreaker(client, {
        scope: cbScope,
        target_id: cbScope === 'GLOBAL' ? 'GLOBAL' : cbTargetId.trim(),
        is_halted: cbIsHalted,
        reason: cbReason.trim(),
        totp_code: cbTotp.trim(),
      });
      setSuccessMsg(
        res.detail ??
          `Circuit breaker ${cbIsHalted ? 'HALTED' : 'RESUMED'} (${cbScope}: ${cbScope === 'GLOBAL' ? 'GLOBAL' : cbTargetId}).`
      );
      setCbTotp('');
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setBusyKey(null);
    }
  };

  const handleRelocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('relocation');
    setErrorMsg(null);
    try {
      const res = await executeAdminRelocation(client, relocBookingId.trim(), {
        backup_property_id: relocBackupPropertyId.trim(),
        backup_tariff_paise: Math.round(Number(relocBackupRupees) * 100),
        reason: relocReason.trim(),
        totp_code: relocTotp.trim(),
      });
      setSuccessMsg(res.detail ?? `Booking ${relocBookingId.trim()} relocated successfully.`);
      setRelocTotp('');
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setBusyKey(null);
    }
  };

  const handleTaxDownload = async (exportType: 'gstr8' | 'form26q') => {
    setBusyKey(`export-${exportType}`);
    setErrorMsg(null);
    try {
      const { text, contentType, filename } = await downloadAdminTaxExport(client, exportType);
      const blob = new Blob([text], { type: contentType });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename ?? `instay_${exportType}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setSuccessMsg(`Downloaded ${exportType.toUpperCase()} statutory export.`);
    } catch (err) {
      setErrorMsg(formatApiError(err));
    } finally {
      setBusyKey(null);
    }
  };

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  if (!session) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-[#E4D9C9] bg-white p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#78716C]">Super Admin Control Plane</p>
            <h1 className="text-2xl font-semibold text-[#1C1917]">
              {authMode === 'login' ? '2FA TOTP Sign In' : 'First-Run Admin Bootstrap'}
            </h1>
            <p className="text-sm text-[#57534E]">
              {authMode === 'login'
                ? 'Authenticate with your Super Admin credentials and RFC-6238 authenticator code.'
                : 'Claim the initial Super Admin account on a fresh v7.0.0 deployment.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F3EDE3] p-1">
            <button
              type="button"
              onClick={() => setAuthMode('login')}
              className={`min-h-[40px] rounded-lg text-xs font-medium ${
                authMode === 'login' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
              }`}
            >
              2FA TOTP Login
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('bootstrap')}
              className={`min-h-[40px] rounded-lg text-xs font-medium ${
                authMode === 'bootstrap' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
              }`}
            >
              First-Run Bootstrap
            </button>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-[#B91C1C]/30 bg-[#B91C1C]/5 p-3 text-xs text-[#991B1B]">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="rounded-xl border border-[#15803D]/30 bg-[#15803D]/5 p-3 text-xs text-[#14532D]">
              {successMsg}
            </div>
          )}
          {bootstrapTotpSecret && (
            <div className="rounded-xl border border-[#B85032]/40 bg-[#FAF7F2] p-3.5 text-xs space-y-1">
              <p className="font-semibold text-[#1C1917]">Save TOTP Secret (shown once):</p>
              <p className="font-mono-tabular break-all text-[#B85032]">{bootstrapTotpSecret}</p>
            </div>
          )}

          <form onSubmit={(e) => void handleAdminAuth(e)} className="space-y-4">
            {authMode === 'bootstrap' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#57534E]">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Operations Lead"
                  className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3.5 py-2.5 text-sm"
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57534E]">Admin Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@company.com"
                className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#57534E]">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3.5 py-2.5 text-sm"
              />
            </div>
            {authMode === 'login' ? (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#57534E]">6-Digit TOTP Code</label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="6-digit authenticator code"
                  className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3.5 py-2.5 font-mono-tabular text-sm"
                />
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#57534E]">
                  Bootstrap Secret (if required by backend)
                </label>
                <input
                  type="password"
                  value={bootstrapSecret}
                  onChange={(e) => setBootstrapSecret(e.target.value)}
                  className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3.5 py-2.5 text-sm"
                />
              </div>
            )}
            <button
              type="submit"
              disabled={authBusy}
              className="w-full min-h-[48px] rounded-xl bg-[#B85032] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#9A3F24] disabled:opacity-50"
            >
              {authBusy
                ? 'Authenticating…'
                : authMode === 'login'
                  ? 'Enter Control Plane'
                  : 'Claim Initial Super Admin'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: AdminSection; label: string; icon: typeof Globe2 }> = [
    { id: 'discovery', label: 'Places Discovery', icon: Globe2 },
    { id: 'properties', label: 'Hotels Directory', icon: Building2 },
    { id: 'zones', label: 'City Zones', icon: MapIcon },
    { id: 'kyc', label: 'KYC Queue', icon: ShieldCheck },
    { id: 'emergency', label: 'Emergency Ops', icon: AlertTriangle },
    { id: 'finance', label: 'Finance & Tax', icon: ReceiptIndianRupee },
    { id: 'audit', label: 'Audit Logs', icon: ScrollText },
  ];

  return (
    <div className="mx-auto flex min-h-[calc(100vh-65px)] max-w-[1440px] flex-col lg:flex-row">
      {/* Desktop Sidebar (256px) */}
      <aside className="w-full border-b border-[#E4D9C9] bg-[#F3EDE3]/60 lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="flex flex-col justify-between p-4 lg:sticky lg:top-16 lg:h-[calc(100vh-65px)]">
          <div className="space-y-4">
            <div className="px-2">
              <p className="text-xs font-semibold text-[#1C1917] truncate">{session.email}</p>
              <p className="text-[11px] text-[#78716C] font-mono-tabular">
                /ws/admin · {wsState}
              </p>
            </div>

            <nav className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    className={`flex min-h-[42px] items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-[#1C1917] shadow-xs border border-[#E4D9C9]'
                        : 'text-[#57534E] hover:bg-white/60 hover:text-[#1C1917]'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#B85032]' : ''}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="mt-4 hidden space-y-3 border-t border-[#E4D9C9] pt-4 lg:block">
            {wsEvents.length > 0 && (
              <div className="space-y-1.5 px-2">
                <p className="text-[11px] font-medium text-[#78716C]">Recent Live Events</p>
                <div className="max-h-36 space-y-1 overflow-y-auto text-[11px] font-mono-tabular text-[#57534E]">
                  {wsEvents.slice(0, 5).map((e, i) => (
                    <div key={`${e.receivedAtMs}-${i}`} className="truncate">
                      {e.type}
                    </div>
                  ))}
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full min-h-[40px] items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#57534E] hover:bg-white hover:text-[#B91C1C]"
            >
              <LogOut className="h-4 w-4" />
              Sign Out Admin
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-5 sm:p-8 space-y-6 min-w-0">
        {errorMsg && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-[#B91C1C]/30 bg-[#B91C1C]/5 px-4 py-3 text-sm text-[#991B1B]">
            <span className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {errorMsg}
            </span>
            <button type="button" onClick={() => setErrorMsg(null)} className="text-xs underline">
              Dismiss
            </button>
          </div>
        )}

        {successMsg && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-[#15803D]/30 bg-[#15803D]/5 px-4 py-3 text-sm text-[#14532D]">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {successMsg}
            </span>
            <button type="button" onClick={() => setSuccessMsg(null)} className="text-xs underline">
              Dismiss
            </button>
          </div>
        )}

        {/* One-time Front Desk Initial PIN Credential Card */}
        {createdCredentials?.front_desk_credentials && (
          <div className="rounded-2xl border border-[#B85032] bg-[#F8EAE4]/60 p-5 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-editorial text-lg font-semibold text-[#1C1917]">
                  Front-Desk Credentials Generated (Shown Once)
                </h3>
                <p className="text-xs text-[#57534E]">
                  Share this Property ID and Initial PIN securely with the hotel receptionist.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreatedCredentials(null)}
                className="rounded-lg p-1 text-[#57534E] hover:bg-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[#E4D9C9] bg-white p-3">
                <span className="block text-[11px] text-[#78716C]">Property ID</span>
                <span className="font-mono-tabular text-sm font-semibold text-[#1C1917]">
                  {createdCredentials.property_id}
                </span>
              </div>
              <div className="rounded-xl border border-[#E4D9C9] bg-white p-3">
                <span className="block text-[11px] text-[#78716C]">Initial Desk PIN</span>
                <span className="font-mono-tabular text-lg font-bold text-[#B85032]">
                  {createdCredentials.front_desk_credentials.initial_pin}
                </span>
              </div>
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      'initial-pin',
                      `Property ID: ${createdCredentials.property_id}\nInitial PIN: ${createdCredentials.front_desk_credentials?.initial_pin ?? ''}`
                    )
                  }
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1C1917] px-4 py-2 text-xs font-medium text-white hover:bg-[#B85032]"
                >
                  {copiedKey === 'initial-pin' ? (
                    <Check className="h-4 w-4 text-[#86EFAC]" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  Copy Credentials
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 1. GOOGLE PLACES WORLDWIDE DISCOVERY */}
        {section === 'discovery' && (
          <div className="space-y-6">
            <div>
              <p className="text-xs text-[#78716C]">Global Supply Onboarding</p>
              <h1 className="text-2xl font-semibold text-[#1C1917]">
                Google Places Worldwide Discovery
              </h1>
              <p className="text-sm text-[#57534E]">
                Search hotels in any city worldwide and onboard them in one click—even as the very
                first property in a new city.
              </p>
            </div>

            <form
              onSubmit={(e) => void handlePlacesSearch(e)}
              className="rounded-2xl border border-[#E4D9C9] bg-white p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-xl bg-[#F3EDE3] p-1">
                  <button
                    type="button"
                    onClick={() => setPlacesMode('text')}
                    className={`min-h-[36px] rounded-lg px-3.5 text-xs font-medium ${
                      placesMode === 'text' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
                    }`}
                  >
                    Text Search
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlacesMode('nearby')}
                    className={`min-h-[36px] rounded-lg px-3.5 text-xs font-medium ${
                      placesMode === 'nearby' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
                    }`}
                  >
                    Nearby Coordinates
                  </button>
                </div>
                <input
                  type="text"
                  value={placesRegion}
                  onChange={(e) => setPlacesRegion(e.target.value.toUpperCase())}
                  placeholder="Region Code (e.g. IN, US, AE)"
                  maxLength={2}
                  className="w-48 rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2 font-mono-tabular text-xs"
                />
              </div>

              {placesMode === 'text' ? (
                <div className="flex flex-col gap-3 sm:flex-row">
                  <input
                    type="text"
                    required
                    value={placesQuery}
                    onChange={(e) => setPlacesQuery(e.target.value)}
                    placeholder="Search any hotel or city (e.g. boutique hotels in Jaipur, Tokyo, London…)"
                    className="flex-1 rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-4 py-2.5 text-sm focus:border-[#B85032] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={placesLoading}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#B85032] px-6 py-2 text-sm font-medium text-white hover:bg-[#9A3F24] disabled:opacity-50 whitespace-nowrap"
                  >
                    <Search className="h-4 w-4" />
                    {placesLoading ? 'Searching…' : 'Search Places'}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <input
                    type="number"
                    step="any"
                    required
                    value={placesLat}
                    onChange={(e) => setPlacesLat(e.target.value)}
                    placeholder="Latitude"
                    className="rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2.5 font-mono-tabular text-sm"
                  />
                  <input
                    type="number"
                    step="any"
                    required
                    value={placesLng}
                    onChange={(e) => setPlacesLng(e.target.value)}
                    placeholder="Longitude"
                    className="rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2.5 font-mono-tabular text-sm"
                  />
                  <input
                    type="number"
                    value={placesRadiusM}
                    onChange={(e) => setPlacesRadiusM(e.target.value)}
                    placeholder="Radius meters"
                    className="rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2.5 font-mono-tabular text-sm"
                  />
                  <button
                    type="submit"
                    disabled={placesLoading}
                    className="min-h-[44px] rounded-xl bg-[#B85032] px-4 py-2 text-sm font-medium text-white hover:bg-[#9A3F24] disabled:opacity-50"
                  >
                    {placesLoading ? 'Searching…' : 'Search Nearby'}
                  </button>
                </div>
              )}
            </form>

            {placesResults.length > 0 && (
              <div className="overflow-x-auto rounded-2xl border border-[#E4D9C9] bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E4D9C9] bg-[#FAF7F2] text-xs text-[#78716C]">
                    <tr>
                      <th className="px-4 py-3 font-medium">Hotel & Address</th>
                      <th className="px-4 py-3 font-medium">Rating</th>
                      <th className="px-4 py-3 font-medium">Coordinates</th>
                      <th className="px-4 py-3 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3EDE3]">
                    {placesResults.map((place) => (
                      <tr key={place.place_id} className="hover:bg-[#FAF7F2]/60">
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-[#1C1917]">{place.name}</p>
                          <p className="text-xs text-[#78716C]">
                            {place.formatted_address ?? place.address ?? place.city ?? place.place_id}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 font-mono-tabular text-xs text-[#57534E]">
                          {typeof place.rating === 'number'
                            ? `${place.rating.toFixed(1)} ★ (${place.user_ratings_total ?? 0})`
                            : '—'}
                        </td>
                        <td className="px-4 py-3.5 font-mono-tabular text-xs text-[#57534E]">
                          {place.lat.toFixed(4)}, {place.lng.toFixed(4)}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {place.already_onboarded ? (
                            <span className="text-xs font-medium text-[#15803D]">
                              Already Onboarded
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setOnboardTarget(place)}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#1C1917] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#B85032] whitespace-nowrap"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              1-Click Onboard
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* 2. HOTELS DIRECTORY */}
        {section === 'properties' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs text-[#78716C]">Single-Hotel Activation Controls</p>
                <h1 className="text-2xl font-semibold text-[#1C1917]">Hotels Directory</h1>
              </div>
              <button
                type="button"
                onClick={() => void loadProperties()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E4D9C9] bg-white px-3.5 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#F3EDE3]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busyKey === 'properties' ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E4D9C9] bg-white p-4 sm:grid-cols-5">
              <input
                type="text"
                value={propFilters.search}
                onChange={(e) => setPropFilters((p) => ({ ...p, search: e.target.value }))}
                placeholder="Search name/ID"
                className="rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={propFilters.city}
                onChange={(e) => setPropFilters((p) => ({ ...p, city: e.target.value }))}
                placeholder="City"
                className="rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={propFilters.zone_id}
                onChange={(e) => setPropFilters((p) => ({ ...p, zone_id: e.target.value }))}
                placeholder="Zone ID"
                className="rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2 font-mono-tabular text-xs"
              />
              <select
                value={propFilters.is_active}
                onChange={(e) => setPropFilters((p) => ({ ...p, is_active: e.target.value }))}
                className="rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2 text-xs"
              >
                <option value="">All Statuses</option>
                <option value="true">Active Only</option>
                <option value="false">Paused Only</option>
              </select>
              <button
                type="button"
                onClick={() => void loadProperties()}
                className="min-h-[38px] rounded-xl bg-[#1C1917] px-4 py-2 text-xs font-medium text-white hover:bg-[#B85032]"
              >
                Apply Filters
              </button>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#E4D9C9] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E4D9C9] bg-[#FAF7F2] text-xs text-[#78716C]">
                  <tr>
                    <th className="px-4 py-3 font-medium">Property</th>
                    <th className="px-4 py-3 font-medium">City / Zone</th>
                    <th className="px-4 py-3 font-medium">Onboarding</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EDE3]">
                  {properties.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#78716C]">
                        No properties match your filters.
                      </td>
                    </tr>
                  ) : (
                    properties.map((prop) => (
                      <tr key={prop.property_id} className="hover:bg-[#FAF7F2]/60">
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#1C1917]">{prop.name}</p>
                          <p className="font-mono-tabular text-[11px] text-[#78716C]">{prop.property_id}</p>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#57534E]">
                          {prop.city ?? '—'} {prop.zone_id ? `· ${prop.zone_id}` : ''}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#57534E]">
                          {prop.onboarding_status ?? prop.kyc_status ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium">
                          <span className={prop.is_active ? 'text-[#15803D]' : 'text-[#B45309]'}>
                            {prop.is_active ? 'Live' : 'Paused'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            {prop.google_place_id && (
                              <button
                                type="button"
                                disabled={busyKey === `refresh-${prop.property_id}`}
                                onClick={() => void handleRefreshPlace(prop)}
                                className="min-h-[36px] rounded-lg border border-[#E4D9C9] px-2.5 py-1 text-xs text-[#57534E] hover:bg-[#F3EDE3] whitespace-nowrap"
                              >
                                Refresh Place
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busyKey === `toggle-${prop.property_id}`}
                              onClick={() => void handleToggleProperty(prop)}
                              className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-medium whitespace-nowrap ${
                                prop.is_active
                                  ? 'border border-[#B45309]/40 text-[#B45309] hover:bg-[#B45309]/10'
                                  : 'bg-[#15803D] text-white hover:bg-[#166534]'
                              }`}
                            >
                              {prop.is_active ? 'Pause' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. OPERATING CITY ZONES */}
        {section === 'zones' && (
          <div className="space-y-6">
            <div>
              <p className="text-xs text-[#78716C]">Global Market Controls</p>
              <h1 className="text-2xl font-semibold text-[#1C1917]">Operating City Zones</h1>
            </div>

            <form
              onSubmit={(e) => void handleCreateZone(e)}
              className="grid grid-cols-1 gap-3 rounded-2xl border border-[#E4D9C9] bg-white p-4 sm:grid-cols-6"
            >
              <input
                type="text"
                required
                value={newZone.zone_id}
                onChange={(e) => setNewZone((z) => ({ ...z, zone_id: e.target.value }))}
                placeholder="Zone ID (e.g. DEL-01)"
                className="rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2 font-mono-tabular text-xs"
              />
              <input
                type="text"
                required
                value={newZone.city}
                onChange={(e) => setNewZone((z) => ({ ...z, city: e.target.value }))}
                placeholder="City Name"
                className="rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={newZone.name}
                onChange={(e) => setNewZone((z) => ({ ...z, name: e.target.value }))}
                placeholder="Display Name"
                className="rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2 text-xs"
              />
              <input
                type="number"
                step="any"
                value={newZone.center_lat}
                onChange={(e) => setNewZone((z) => ({ ...z, center_lat: e.target.value }))}
                placeholder="Center Lat"
                className="rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2 font-mono-tabular text-xs"
              />
              <input
                type="number"
                step="any"
                value={newZone.center_lng}
                onChange={(e) => setNewZone((z) => ({ ...z, center_lng: e.target.value }))}
                placeholder="Center Lng"
                className="rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2 font-mono-tabular text-xs"
              />
              <button
                type="submit"
                disabled={busyKey === 'create-zone'}
                className="min-h-[40px] rounded-xl bg-[#B85032] px-4 py-2 text-xs font-medium text-white hover:bg-[#9A3F24]"
              >
                Add Zone
              </button>
            </form>

            <div className="overflow-x-auto rounded-2xl border border-[#E4D9C9] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E4D9C9] bg-[#FAF7F2] text-xs text-[#78716C]">
                  <tr>
                    <th className="px-4 py-3 font-medium">Zone</th>
                    <th className="px-4 py-3 font-medium">City</th>
                    <th className="px-4 py-3 font-medium text-right">Active / Total Hotels</th>
                    <th className="px-4 py-3 font-medium">State</th>
                    <th className="px-4 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EDE3]">
                  {zones.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#78716C]">
                        No operating zones created yet.
                      </td>
                    </tr>
                  ) : (
                    zones.map((z) => (
                      <tr key={z.zone_id}>
                        <td className="px-4 py-3 font-mono-tabular font-medium text-[#1C1917]">
                          {z.zone_id}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#57534E]">
                          {z.city ?? z.name ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-tabular text-xs">
                          {z.active_hotels ?? 0} / {z.total_hotels ?? 0}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium">
                          {z.is_halted ? (
                            <span className="text-[#B91C1C]">Halted ({z.halt_reason ?? 'Breaker'})</span>
                          ) : z.is_active ? (
                            <span className="text-[#15803D]">Active</span>
                          ) : (
                            <span className="text-[#B45309]">Paused</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-2">
                            {z.is_halted && (
                              <button
                                type="button"
                                onClick={() => void handleToggleZone(z, true)}
                                className="min-h-[36px] rounded-lg bg-[#15803D] px-3 py-1 text-xs font-medium text-white"
                              >
                                Reset Breaker
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleToggleZone(z, false)}
                              className="min-h-[36px] rounded-lg border border-[#E4D9C9] px-3 py-1 text-xs font-medium text-[#1C1917] hover:bg-[#F3EDE3]"
                            >
                              {z.is_active ? 'Pause Zone' : 'Resume Zone'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 4. KYC QUEUE */}
        {section === 'kyc' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-[#78716C]">Partner Verification</p>
                <h1 className="text-2xl font-semibold text-[#1C1917]">Pending KYC Queue</h1>
              </div>
              <button
                type="button"
                onClick={() => void loadPendingKyc()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E4D9C9] bg-white px-3.5 py-2 text-xs font-medium"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </button>
            </div>

            {pendingKyc.length === 0 ? (
              <div className="rounded-2xl border border-[#E4D9C9] bg-white p-8 text-center text-sm text-[#57534E]">
                No pending partner KYC submissions.
              </div>
            ) : (
              <div className="space-y-3">
                {pendingKyc.map((item) => (
                  <div
                    key={item.property_id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E4D9C9] bg-white p-5"
                  >
                    <div className="space-y-1">
                      <p className="font-semibold text-[#1C1917]">{item.name}</p>
                      <p className="text-xs text-[#78716C]">
                        <span className="font-mono-tabular">{item.property_id}</span>
                        {item.city ? ` · ${item.city}` : ''}
                        {item.gstin ? ` · GSTIN ${item.gstin}` : ''}
                        {item.pan ? ` · PAN ${item.pan}` : ''}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busyKey === `kyc-${item.property_id}`}
                        onClick={() => void handleVerifyKyc(item.property_id, false)}
                        className="min-h-[40px] rounded-xl border border-[#B91C1C]/40 px-4 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#B91C1C]/10"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === `kyc-${item.property_id}`}
                        onClick={() => void handleVerifyKyc(item.property_id, true)}
                        className="min-h-[40px] rounded-xl bg-[#15803D] px-4 py-2 text-xs font-medium text-white hover:bg-[#166534]"
                      >
                        Approve Partner
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 5. EMERGENCY OPS */}
        {section === 'emergency' && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <form
              onSubmit={(e) => void handleCircuitBreaker(e)}
              className="rounded-2xl border border-[#E4D9C9] bg-white p-6 space-y-4"
            >
              <div>
                <p className="text-xs font-medium text-[#B91C1C]">TOTP-Guarded Control</p>
                <h2 className="text-xl font-semibold text-[#1C1917]">Scoped Circuit Breaker</h2>
                <p className="text-xs text-[#57534E]">
                  Immediately halt or resume auction traffic at Property, City Zone, or Global scope.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-[#57534E]">Scope</label>
                  <select
                    value={cbScope}
                    onChange={(e) => setCbScope(e.target.value as 'PROPERTY' | 'CITY_ZONE' | 'GLOBAL')}
                    className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2.5 text-sm"
                  >
                    <option value="PROPERTY">Property</option>
                    <option value="CITY_ZONE">City Zone</option>
                    <option value="GLOBAL">Global</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#57534E]">Action</label>
                  <select
                    value={cbIsHalted ? 'HALT' : 'RESUME'}
                    onChange={(e) => setCbIsHalted(e.target.value === 'HALT')}
                    className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2.5 text-sm"
                  >
                    <option value="HALT">Halt Operations</option>
                    <option value="RESUME">Resume Operations</option>
                  </select>
                </div>
              </div>
              {cbScope !== 'GLOBAL' && (
                <div>
                  <label className="mb-1 block text-xs text-[#57534E]">Target ID</label>
                  <input
                    type="text"
                    required
                    value={cbTargetId}
                    onChange={(e) => setCbTargetId(e.target.value)}
                    placeholder={cbScope === 'PROPERTY' ? 'Property ID' : 'Zone ID'}
                    className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3.5 py-2.5 font-mono-tabular text-sm"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs text-[#57534E]">Audit Reason</label>
                <input
                  type="text"
                  required
                  value={cbReason}
                  onChange={(e) => setCbReason(e.target.value)}
                  placeholder="Document incident reason for immutable audit log"
                  className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#57534E]">Admin 2FA TOTP Code</label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={cbTotp}
                  onChange={(e) => setCbTotp(e.target.value)}
                  placeholder="6-digit authenticator code"
                  className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3.5 py-2.5 font-mono-tabular text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={busyKey === 'circuit-breaker'}
                className="w-full min-h-[46px] rounded-xl bg-[#B91C1C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#991B1B]"
              >
                {cbIsHalted ? 'Execute Emergency Halt' : 'Resume Scope'}
              </button>
            </form>

            <form
              onSubmit={(e) => void handleRelocation(e)}
              className="rounded-2xl border border-[#E4D9C9] bg-white p-6 space-y-4"
            >
              <div>
                <p className="text-xs font-medium text-[#B85032]">TOTP-Guarded Night Ops</p>
                <h2 className="text-xl font-semibold text-[#1C1917]">Guest Relocation</h2>
                <p className="text-xs text-[#57534E]">
                  Re-accommodate a confirmed guest to a backup partner property and re-issue their
                  pass.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-[#57534E]">Booking ID</label>
                  <input
                    type="text"
                    required
                    value={relocBookingId}
                    onChange={(e) => setRelocBookingId(e.target.value)}
                    className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2.5 font-mono-tabular text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#57534E]">Backup Property ID</label>
                  <input
                    type="text"
                    required
                    value={relocBackupPropertyId}
                    onChange={(e) => setRelocBackupPropertyId(e.target.value)}
                    className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2.5 font-mono-tabular text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-[#57534E]">Backup Tariff (INR)</label>
                  <input
                    type="number"
                    min={1200}
                    max={7800}
                    required
                    value={relocBackupRupees}
                    onChange={(e) => setRelocBackupRupees(e.target.value)}
                    className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2.5 font-mono-tabular text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#57534E]">Admin 2FA TOTP Code</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={relocTotp}
                    onChange={(e) => setRelocTotp(e.target.value)}
                    placeholder="6-digit code"
                    className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3 py-2.5 font-mono-tabular text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#57534E]">Relocation Reason</label>
                <input
                  type="text"
                  required
                  value={relocReason}
                  onChange={(e) => setRelocReason(e.target.value)}
                  placeholder="e.g. Front desk denied check-in on arrival"
                  className="w-full rounded-xl border border-[#E4D9C9] bg-[#FAF7F2] px-3.5 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={busyKey === 'relocation'}
                className="w-full min-h-[46px] rounded-xl bg-[#1C1917] px-4 py-2 text-sm font-semibold text-white hover:bg-[#B85032]"
              >
                Relocate Guest & Re-Issue Pass
              </button>
            </form>
          </div>
        )}

        {/* 6. FINANCE & TAX EXPORTS */}
        {section === 'finance' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs text-[#78716C]">Pure-Integer Paise Statutory Ledger</p>
                <h1 className="text-2xl font-semibold text-[#1C1917]">GST, TCS & TDS Summary</h1>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleTaxDownload('gstr8')}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#E4D9C9] bg-white px-4 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#F3EDE3]"
                >
                  <Download className="h-4 w-4 text-[#B85032]" />
                  Export GSTR-8 (Sec 52 TCS)
                </button>
                <button
                  type="button"
                  onClick={() => void handleTaxDownload('form26q')}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#E4D9C9] bg-white px-4 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#F3EDE3]"
                >
                  <Download className="h-4 w-4 text-[#B85032]" />
                  Export Form 26Q (Sec 194-O TDS)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  ['Gross Volume', ledger?.gross_volume_paise],
                  ['Room GST (5%)', ledger?.room_gst_paise],
                  ['Platform Fee + 18% GST', (ledger?.platform_fee_paise ?? 0) + (ledger?.platform_fee_gst_paise ?? 0)],
                  ['Net Hotel Payouts', ledger?.net_hotel_payout_paise],
                  ['Section 52 TCS (0.5%)', ledger?.tcs_sec52_paise],
                  ['Section 194-O TDS (0.1%)', ledger?.tds_sec194o_paise],
                  ['Base Tariff Volume', ledger?.base_tariff_paise],
                ] as const
              ).map(([label, val]) => (
                <div key={label} className="rounded-2xl border border-[#E4D9C9] bg-white p-5 space-y-1">
                  <p className="text-xs text-[#78716C]">{label}</p>
                  <p className="font-mono-tabular text-xl font-semibold text-[#1C1917]">
                    {typeof val === 'number' ? formatPaiseToINR(val) : '—'}
                  </p>
                </div>
              ))}
              <div className="rounded-2xl border border-[#E4D9C9] bg-white p-5 space-y-1">
                <p className="text-xs text-[#78716C]">Settled Bookings</p>
                <p className="font-mono-tabular text-xl font-semibold text-[#1C1917]">
                  {ledger?.total_bookings ?? 0}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* 7. IMMUTABLE AUDIT LOGS */}
        {section === 'audit' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-[#78716C]">Compliance & Forensics</p>
                <h1 className="text-2xl font-semibold text-[#1C1917]">Immutable Audit Log</h1>
              </div>
              <button
                type="button"
                onClick={() => void loadAuditLogs()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E4D9C9] bg-white px-3.5 py-2 text-xs font-medium"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </button>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#E4D9C9] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E4D9C9] bg-[#FAF7F2] text-xs text-[#78716C]">
                  <tr>
                    <th className="px-4 py-3 font-medium">Timestamp</th>
                    <th className="px-4 py-3 font-medium">Action</th>
                    <th className="px-4 py-3 font-medium">Actor</th>
                    <th className="px-4 py-3 font-medium">Target</th>
                    <th className="px-4 py-3 font-medium">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EDE3]">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#78716C]">
                        No audit log entries returned.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log, idx) => (
                      <tr key={log.id ?? log.audit_id ?? idx}>
                        <td className="px-4 py-3 font-mono-tabular text-xs text-[#57534E] whitespace-nowrap">
                          {log.created_at}
                        </td>
                        <td className="px-4 py-3 font-mono-tabular text-xs font-semibold text-[#1C1917]">
                          {log.action}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#57534E]">
                          {log.actor_email ?? log.actor_id ?? '—'}
                        </td>
                        <td className="px-4 py-3 font-mono-tabular text-xs text-[#57534E]">
                          {log.target_type ? `${log.target_type}:` : ''}
                          {log.target_id ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#57534E]">{log.reason ?? '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* 1-Click Onboard Drawer */}
      {onboardTarget && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#1C1917]/35 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Onboard Hotel"
        >
          <form
            onSubmit={(e) => void handleOnboardSubmit(e)}
            className="flex h-full w-full max-w-lg flex-col border-l border-[#E4D9C9] bg-[#FAF7F2]"
          >
            <div className="flex items-center justify-between border-b border-[#E4D9C9] px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-[#1C1917]">1-Click Hotel Onboarding</h2>
                <p className="text-xs text-[#78716C] truncate max-w-xs">{onboardTarget.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setOnboardTarget(null)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[#57534E] hover:bg-[#F3EDE3]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              <div className="rounded-xl border border-[#E4D9C9] bg-white p-4 text-xs space-y-1">
                <p className="font-semibold text-[#1C1917]">{onboardTarget.name}</p>
                <p className="text-[#57534E]">{onboardTarget.formatted_address ?? onboardTarget.address}</p>
                <p className="font-mono-tabular text-[#78716C]">
                  Place ID: {onboardTarget.place_id} · {onboardTarget.lat.toFixed(5)},{' '}
                  {onboardTarget.lng.toFixed(5)}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#57534E]">
                    GSTIN (Optional)
                  </label>
                  <input
                    type="text"
                    value={onboardGstin}
                    onChange={(e) => setOnboardGstin(e.target.value.toUpperCase())}
                    placeholder="15-char GSTIN"
                    className="w-full rounded-xl border border-[#E4D9C9] bg-white px-3 py-2 font-mono-tabular text-xs"
                  />
                  {gstinCheck && (
                    <p
                      className={`mt-1 text-[11px] ${
                        gstinCheck.valid ? 'text-[#15803D]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {gstinCheck.valid
                        ? `Valid GSTIN (State ${gstinCheck.stateCode})`
                        : `Invalid (${gstinCheck.reason})`}
                    </p>
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#57534E]">
                    PAN (Optional)
                  </label>
                  <input
                    type="text"
                    value={onboardPan}
                    onChange={(e) => setOnboardPan(e.target.value.toUpperCase())}
                    placeholder="10-char PAN"
                    className="w-full rounded-xl border border-[#E4D9C9] bg-white px-3 py-2 font-mono-tabular text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#57534E]">Entity Type</label>
                  <select
                    value={onboardEntityType}
                    onChange={(e) => setOnboardEntityType(e.target.value)}
                    className="w-full rounded-xl border border-[#E4D9C9] bg-white px-3 py-2 text-xs"
                  >
                    <option value="PRIVATE_LIMITED">Private Limited</option>
                    <option value="PARTNERSHIP">Partnership / LLP</option>
                    <option value="INDIVIDUAL_HUF">Individual / HUF</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#57534E]">
                    Onboarding Status
                  </label>
                  <select
                    value={onboardStatus}
                    onChange={(e) => setOnboardStatus(e.target.value)}
                    className="w-full rounded-xl border border-[#E4D9C9] bg-white px-3 py-2 text-xs"
                  >
                    <option value="VERIFIED">VERIFIED</option>
                    <option value="PENDING_KYC">PENDING_KYC</option>
                    <option value="PILOT_ACTIVE">PILOT_ACTIVE</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[#57534E]">Initial Room Tiers & Floors (INR)</p>
                <div className="space-y-2">
                  {CANONICAL_ROOM_TIERS.map((tier) => (
                    <div
                      key={tier}
                      className="grid grid-cols-3 items-center gap-2 rounded-xl border border-[#E4D9C9] bg-white p-2.5 text-xs"
                    >
                      <span className="font-medium text-[#1C1917]">{tier}</span>
                      <input
                        type="number"
                        min={0}
                        max={500}
                        value={onboardRooms[tier].rooms}
                        onChange={(e) =>
                          setOnboardRooms((prev) => ({
                            ...prev,
                            [tier]: { ...prev[tier], rooms: Math.max(0, Number(e.target.value)) },
                          }))
                        }
                        aria-label={`${tier} rooms`}
                        className="rounded-lg border border-[#E4D9C9] bg-[#FAF7F2] px-2 py-1.5 font-mono-tabular"
                      />
                      <input
                        type="number"
                        min={1200}
                        max={7800}
                        step={100}
                        value={onboardRooms[tier].floorRupees}
                        onChange={(e) =>
                          setOnboardRooms((prev) => ({
                            ...prev,
                            [tier]: { ...prev[tier], floorRupees: Number(e.target.value) },
                          }))
                        }
                        aria-label={`${tier} floor INR`}
                        className="rounded-lg border border-[#E4D9C9] bg-[#FAF7F2] px-2 py-1.5 font-mono-tabular"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm font-medium text-[#1C1917]">
                <input
                  type="checkbox"
                  checked={onboardActivateNow}
                  onChange={(e) => setOnboardActivateNow(e.target.checked)}
                  className="h-4 w-4 accent-[#B85032]"
                />
                Activate property immediately for live guest auctions
              </label>
            </div>

            <div className="border-t border-[#E4D9C9] p-4 flex gap-2">
              <button
                type="button"
                onClick={() => setOnboardTarget(null)}
                className="min-h-[44px] flex-1 rounded-xl border border-[#E4D9C9] bg-white px-4 py-2 text-sm font-medium text-[#57534E]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={onboardBusy}
                className="min-h-[44px] flex-1 rounded-xl bg-[#B85032] px-4 py-2 text-sm font-semibold text-white hover:bg-[#9A3F24] disabled:opacity-50"
              >
                {onboardBusy ? 'Onboarding…' : 'Onboard & Generate PIN'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
