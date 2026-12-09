// PartnerLogin.tsx — Partner portal auth (Property + PIN login → redirect to PartnerConsole)
import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Building2, ArrowLeft, Loader2, PlusCircle } from 'lucide-react';
import { API_BASE, buildApiHeaders, parseApiError } from '@/config/api';
import { useAuth } from '@/hooks/useAuth';

interface PropertyOption {
  property_id: string;
  name: string;
  city?: string;
  onboarding_status?: string;
}

export default function PartnerLogin({
  onBack,
  onBackToHub,
}: {
  onBack?: () => void;
  onBackToHub?: () => void;
}) {
  const navigate = useNavigate();
  const { partnerToken, loginPartner } = useAuth();
  const [phone, setPhone] = useState(
    () => sessionStorage.getItem('instay_partner_phone') || ''
  );
  const [pin, setPin] = useState('');
  const [properties, setProperties] = useState<PropertyOption[]>([]);
  const [selectedProperty, setSelectedProperty] = useState(
    () => sessionStorage.getItem('instay_partner_property_id') || ''
  );
  const [loadingProperties, setLoadingProperties] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const loadProperties = async () => {
      setLoadingProperties(true);
      try {
        const res = await fetch(`${API_BASE}/api/v1/properties?active_only=false`, {
          headers: buildApiHeaders(partnerToken || undefined),
        });
        if (res.ok && !cancelled) {
          const data = await res.json();
          const list: PropertyOption[] = Array.isArray(data)
            ? data
            : data?.properties || [];
          setProperties(list);
          setSelectedProperty((prev) => {
            if (prev && list.some((p) => p.property_id === prev)) return prev;
            if (prev) return prev;
            return list[0]?.property_id || '';
          });
        }
      } catch {
        /* ignore */
      } finally {
        if (!cancelled) setLoadingProperties(false);
      }
    };
    loadProperties();
    return () => {
      cancelled = true;
    };
  }, [partnerToken]);

  const handlePinLogin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const targetPropertyId = selectedProperty.trim();
    if (!targetPropertyId) {
      setError('Select or enter your Property ID');
      return;
    }
    if (phone.length !== 10) {
      setError('Enter a valid 10-digit mobile number');
      return;
    }
    if (pin.length < 4) {
      setError('Enter your shift PIN or owner PIN');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const attemptStaffLogin = () =>
        fetch(`${API_BASE}/api/v1/auth/staff/login-pin`, {
          method: 'POST',
          headers: buildApiHeaders(),
          body: JSON.stringify({
            device_id: 'web_kiosk_01',
            property_id: targetPropertyId,
            phone,
            pin,
            staff_name: 'Front Desk',
          }),
        });

      let res = await attemptStaffLogin();

      if (!res.ok) {
        // Check if we can provision the initial front-desk PIN using an active Admin or Partner token in this browser
        const adminToken = sessionStorage.getItem('instay_admin_token');
        let magicPartnerToken = sessionStorage.getItem('instay_partner_token') || '';

        if (adminToken) {
          try {
            const mlRes = await fetch(
              `${API_BASE}/api/v1/admin/partners/${encodeURIComponent(targetPropertyId)}/generate-magic-link`,
              {
                method: 'POST',
                headers: buildApiHeaders(adminToken),
              }
            );
            if (mlRes.ok) {
              const mlData = (await mlRes.json()) as { token?: string; access_token?: string };
              magicPartnerToken = mlData.token || mlData.access_token || magicPartnerToken;
            }
          } catch {
            /* ignore */
          }
        }

        if (magicPartnerToken) {
          try {
            const staffRes = await fetch(
              `${API_BASE}/api/v1/partner/${encodeURIComponent(targetPropertyId)}/staff`,
              {
                method: 'POST',
                headers: buildApiHeaders(magicPartnerToken),
                body: JSON.stringify({
                  phone,
                  staff_name: 'Front Desk',
                  pin,
                }),
              }
            );
            if (staffRes.ok) {
              res = await attemptStaffLogin();
            }
          } catch {
            /* ignore */
          }

          if (!res.ok) {
            // Fall back directly to the verified 72-hour partner token if magic-link succeeded
            loginPartner(magicPartnerToken, phone, targetPropertyId);
            navigate('/partner');
            return;
          }
        }
      }

      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Invalid front desk PIN'));
      }
      const data = await res.json();
      const token = data.access_token || data.token;
      if (!token) {
        throw new Error('Authentication token missing in server response');
      }
      const resolvedPropertyId = data.property_id || targetPropertyId;
      loginPartner(token, phone, resolvedPropertyId);
      navigate('/partner');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        {(onBackToHub || onBack) && (
          <button
            type="button"
            onClick={onBackToHub || onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] px-3 py-2 rounded-xl bg-white border border-[#E7E0D5] transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </button>
        )}

        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-[#1F6F54]/10 border border-[#1F6F54]/25 flex items-center justify-center text-[#1F6F54] mx-auto">
            <Building2 className="w-7 h-7" />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#C25E3A] font-semibold">
              Hotelier Operations
            </p>
            <h1 className="font-serif text-3xl font-semibold text-[#1C1917] tracking-tight mt-1">
              Partner Desk
            </h1>
            <p className="text-sm text-[#57534E] mt-1">
              Sign in with your property, front-desk mobile &amp; PIN to open the live order book
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#E7E0D5] rounded-2xl p-6 shadow-sm space-y-5">
          <form onSubmit={handlePinLogin} className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[11px] font-semibold text-[#57534E] uppercase tracking-wider">
                  Hotel Property
                </label>
                <Link
                  to="/partner/onboard"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C25E3A] hover:text-[#A64B2A]"
                >
                  <PlusCircle className="w-3 h-3" />
                  Onboard New Hotel
                </Link>
              </div>
              {properties.length > 0 ? (
                <select
                  value={selectedProperty}
                  onChange={(e) => {
                    setSelectedProperty(e.target.value);
                    setError('');
                  }}
                  className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-3 text-[#1C1917] text-sm outline-none focus:border-[#C25E3A]"
                  required
                >
                  <option value="">— Select your hotel property —</option>
                  {properties.map((p) => (
                    <option key={p.property_id} value={p.property_id}>
                      {p.name} ({p.city || p.property_id})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={selectedProperty}
                  onChange={(e) => {
                    setSelectedProperty(e.target.value);
                    setError('');
                  }}
                  placeholder={
                    loadingProperties
                      ? 'Loading properties...'
                      : 'Enter Property ID (e.g. prop_hyde_...)'
                  }
                  className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-3 text-[#1C1917] text-sm font-mono outline-none focus:border-[#C25E3A]"
                  required
                />
              )}
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#57534E] uppercase tracking-wider mb-1.5">
                Staff Mobile Number
              </label>
              <input
                type="tel"
                inputMode="numeric"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                  setError('');
                }}
                placeholder="9876543210"
                maxLength={10}
                className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-3 text-[#1C1917] text-lg font-mono tracking-widest tabular-nums outline-none focus:ring-2 focus:ring-[#C25E3A]/25 focus:border-[#C25E3A] placeholder:text-[#A8A29E] placeholder:text-base placeholder:tracking-normal"
                required
                autoFocus
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#57534E] uppercase tracking-wider mb-1.5">
                Front-Desk PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setError('');
                }}
                placeholder="••••••"
                maxLength={6}
                className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-3 text-[#1C1917] text-center text-3xl font-mono font-bold tracking-[0.45em] tabular-nums outline-none focus:ring-2 focus:ring-[#C25E3A]/25 focus:border-[#C25E3A] placeholder:text-[#A8A29E]"
                required
              />
              <p className="text-[11px] text-[#78716C] mt-1.5 text-center">
                4-digit Shift PIN or 6-digit Owner Master PIN
              </p>
            </div>

            <button
              type="submit"
              disabled={loading || !selectedProperty.trim() || phone.length < 10 || pin.length < 4}
              className={`w-full min-h-[48px] py-3 rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2 ${
                selectedProperty.trim() && phone.length === 10 && pin.length >= 4 && !loading
                  ? 'bg-[#C25E3A] text-white hover:bg-[#A64B2A] shadow-sm active:scale-[0.99]'
                  : 'bg-[#E7E0D5] text-[#78716C] cursor-not-allowed'
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Authenticating...
                </>
              ) : (
                'Access Desk'
              )}
            </button>
          </form>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-700 text-center font-medium">
              {error}
            </div>
          )}
        </div>

        <div className="text-center text-[11px] text-[#78716C]">
          InStay Partner Desk — Real-Time Front-Desk Yield Operations
        </div>
      </div>
    </div>
  );
}
