// PartnerLogin.tsx — Partner portal auth (PIN → property select → redirect to PartnerConsole)
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, ArrowLeft, Loader2 } from 'lucide-react';
import { API_BASE, buildApiHeaders, parseApiError } from '@/config/api';
import { useAuth } from '@/hooks/useAuth';

export default function PartnerLogin({
  onBack,
  onBackToHub,
}: {
  onBack?: () => void;
  onBackToHub?: () => void;
}) {
  const navigate = useNavigate();
  const { partnerToken, loginPartner } = useAuth();
  const [step, setStep] = useState<'pin' | 'select' | 'loading'>('pin');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [properties, setProperties] = useState<Array<{ property_id: string; name: string }>>([]);
  const [selectedProperty, setSelectedProperty] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (step !== 'select' || !selectedProperty) return;

    const fetchProperty = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(
          `${API_BASE}/api/v1/partner/${encodeURIComponent(selectedProperty)}/live-state`,
          { headers: buildApiHeaders(partnerToken || undefined) }
        );
        if (!res.ok) throw new Error(await parseApiError(res, 'Property not found'));
        if (partnerToken) {
          loginPartner(partnerToken, phone, selectedProperty);
        } else {
          sessionStorage.setItem('instay_partner_property_id', selectedProperty);
        }
        navigate('/partner');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Property not found');
        setStep('select');
      } finally {
        setLoading(false);
      }
    };

    fetchProperty();
  }, [step, selectedProperty, partnerToken, phone, loginPartner, navigate]);

  useEffect(() => {
    if (step !== 'select') return;
    const loadProperties = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/v1/properties`, {
          headers: buildApiHeaders(partnerToken || undefined),
        });
        if (res.ok) {
          const data = await res.json();
          const list = Array.isArray(data) ? data : data?.properties || [];
          setProperties(list);
        }
      } catch {
        /* ignore */
      }
    };
    loadProperties();
  }, [step, partnerToken]);

  const handlePinLogin = async (e?: React.FormEvent) => {
    e?.preventDefault();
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
      const res = await fetch(`${API_BASE}/api/v1/auth/staff/login-pin`, {
        method: 'POST',
        headers: buildApiHeaders(),
        body: JSON.stringify({
          device_id: 'web_kiosk_01',
          phone,
          pin,
          staff_name: 'Front Desk',
        }),
      });
      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Invalid PIN'));
      }
      const data = await res.json();
      if (!data.access_token) {
        throw new Error('Authentication token missing in server response');
      }
      loginPartner(data.access_token, phone, data.property_id);
      if (data.property_id) {
        navigate('/partner');
        return;
      }
      setStep('select');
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
              {step === 'pin'
                ? 'Sign in with your front-desk mobile & PIN to open the live order book'
                : step === 'select'
                ? 'Select the property you manage'
                : 'Connecting to property...'}
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#E7E0D5] rounded-2xl p-6 shadow-sm space-y-5">
          {step === 'pin' && (
            <form onSubmit={handlePinLogin} className="space-y-4">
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
                disabled={loading || phone.length < 10 || pin.length < 4}
                className={`w-full min-h-[48px] py-3 rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2 ${
                  phone.length === 10 && pin.length >= 4 && !loading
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
          )}

          {step === 'select' && (
            <div className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] uppercase tracking-wider mb-1.5">
                  Select Property
                </label>
                <select
                  value={selectedProperty}
                  onChange={(e) => {
                    setSelectedProperty(e.target.value);
                    setError('');
                  }}
                  className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-3 text-[#1C1917] text-sm outline-none focus:border-[#C25E3A]"
                  required
                  autoFocus
                >
                  <option value="">— Select a property —</option>
                  {properties.map((p) => (
                    <option key={p.property_id} value={p.property_id}>
                      {p.name} ({p.property_id})
                    </option>
                  ))}
                </select>
                {properties.length === 0 && (
                  <p className="text-[11px] text-[#78716C] mt-1.5">
                    No properties found for this staff account.
                  </p>
                )}
              </div>

              <p className="text-[11px] text-[#78716C] text-center">
                Live bid order book syncs automatically upon selection.
              </p>
            </div>
          )}

          {step === 'loading' && (
            <div className="py-8 text-center space-y-3">
              <Loader2 className="w-8 h-8 animate-spin text-[#C25E3A] mx-auto" />
              <p className="text-sm text-[#57534E]">Connecting to Partner Desk...</p>
            </div>
          )}

          {error && step !== 'loading' && (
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
