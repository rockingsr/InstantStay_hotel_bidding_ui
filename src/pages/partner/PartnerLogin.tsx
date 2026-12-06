// PartnerLogin.tsx — Partner portal auth (PIN → property select → redirect to PartnerConsole)
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, ArrowLeft, Loader2 } from 'lucide-react';
import { API_BASE } from '../../config/api';
import { useAuth } from '../../hooks/useAuth';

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
  const [properties, setProperties] = useState<
    Array<{ property_id: string; name: string }>
  >([]);
  const [selectedProperty, setSelectedProperty] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Fetch properties when PIN is valid and property selected
  useEffect(() => {
    if (step !== 'select' || !selectedProperty) return;

    const fetchProperty = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(
          `${API_BASE}/api/v1/partner/${selectedProperty}/live-state`,
        );
        if (!res.ok) throw new Error('Property not found');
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

  // Load properties for selection dropdown
  useEffect(() => {
    if (step !== 'select') return;
    const loadProperties = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/v1/properties`);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) setProperties(data);
        }
      } catch {
        /* ignore */
      }
    };
    loadProperties();
  }, [step]);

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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          device_id: 'web_kiosk_01',
          phone,
          pin,
          staff_name: 'Front Desk',
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || 'Invalid PIN');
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
      // Move to property selection if no property_id was returned
      setStep('select');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07090e] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        {(onBackToHub || onBack) && (
          <button
            onClick={onBackToHub || onBack}
            className="flex items-center gap-1.5 text-xs font-mono text-zinc-400 hover:text-white px-2.5 py-1 rounded-lg bg-zinc-800/50 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </button>
        )}

        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-sky-400 mx-auto">
            <Building2 className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white tracking-tight">Partner Desk</h1>
            <p className="text-sm text-zinc-400 mt-1">
              {step === 'pin'
                ? 'Enter your credentials to access the trading desk'
                : step === 'select'
                ? 'Select the property you manage'
                : 'Connecting to property...'}
            </p>
          </div>
        </div>

        <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-6 space-y-5">
          {step === 'pin' && (
            <form onSubmit={handlePinLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Staff Phone Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
                    setError('');
                  }}
                  placeholder="9876543210"
                  maxLength={10}
                  className="w-full bg-black/80 border border-zinc-700 rounded-xl p-3 text-white text-lg font-mono tracking-widest outline-none focus:ring-2 focus:ring-sky-400 focus:border-transparent placeholder:text-zinc-600 placeholder:text-base placeholder:tracking-normal"
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                  PIN
                </label>
                <input
                  type="password"
                  value={pin}
                  onChange={(e) => {
                    setPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                    setError('');
                  }}
                  placeholder="6-digit PIN"
                  maxLength={6}
                  className="w-full bg-black/80 border border-zinc-700 rounded-xl p-3 text-white text-center text-3xl font-black tracking-[0.5em] outline-none focus:ring-2 focus:ring-sky-400 focus:border-transparent placeholder:tracking-[0.3em] placeholder:text-2xl placeholder:text-zinc-600"
                  required
                />
                <p className="text-[10px] text-zinc-500 mt-1 font-mono text-center">
                  4-digit shift PIN or 6-digit owner PIN
                </p>
              </div>

              <button
                type="submit"
                disabled={loading || phone.length < 10 || pin.length < 4}
                className={`w-full py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${
                  phone.length === 10 && pin.length >= 4 && !loading
                    ? 'bg-sky-400 text-black hover:bg-sky-300 shadow-lg shadow-sky-500/20 active:scale-[0.98]'
                    : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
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
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Select Property
                </label>
                <select
                  value={selectedProperty}
                  onChange={(e) => {
                    setSelectedProperty(e.target.value);
                    setError('');
                  }}
                  className="w-full bg-black/80 border border-zinc-700 rounded-xl p-3 text-white text-sm outline-none focus:ring-2 focus:ring-sky-400 focus:border-transparent appearance-none"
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
                  <p className="text-[10px] text-zinc-500 mt-1 font-mono">
                    No properties found for this staff account
                  </p>
                )}
              </div>

              <p className="text-[10px] text-zinc-600 text-center font-mono">
                Property data loads on selection. Bid orderbook syncs live via WebSocket.
              </p>
            </div>
          )}

          {step === 'loading' && (
            <div className="py-8 text-center space-y-3">
              <Loader2 className="w-8 h-8 animate-spin text-sky-400 mx-auto" />
              <p className="text-sm text-zinc-300">Connecting to Partner Desk...</p>
            </div>
          )}

          {/* Error display */}
          {error && step !== 'loading' && (
            <div className="bg-red-950/50 border border-red-800/50 rounded-xl p-3 text-xs text-red-300 text-center">
              {error}
            </div>
          )}
        </div>

        <div className="text-center text-[10px] text-zinc-600 font-mono">
          InStay Partner Desk — Trading & Yield Management
        </div>
      </div>
    </div>
  );
}
