// GuestLogin.tsx — Guest portal auth (phone → OTP → verify → redirect to GuestApp)
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Smartphone, ArrowLeft, QrCode, CheckCircle2, Loader2 } from 'lucide-react';
import { API_BASE } from '../../config/api';
import { useAuth } from '../../hooks/useAuth';

export default function GuestLogin({
  onBack,
  onBackToHub,
}: {
  onBack?: () => void;
  onBackToHub?: () => void;
}) {
  const navigate = useNavigate();
  const { loginGuest } = useAuth();
  const [step, setStep] = useState<'phone' | 'otp' | 'verifying'>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const handleSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!/^\d{10}$/.test(phone)) {
      setError('Enter a valid 10-digit mobile number');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/guest/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || 'Failed to send OTP');
      }
      setStep('otp');
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (otp.length !== 6) {
      setError('Enter the 6-digit OTP');
      return;
    }
    setLoading(true);
    setError('');
    setStep('verifying');
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/guest/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, otp }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || 'Invalid OTP');
      }
      const data = await res.json();
      if (!data.access_token) {
        throw new Error('Authentication token missing in server response');
      }
      loginGuest(data.access_token);
      navigate('/guest');
    } catch (err) {
      setStep('otp');
      setError(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07090e] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        {/* Back button */}
        {(onBackToHub || onBack) && (
          <button
            onClick={onBackToHub || onBack}
            className="flex items-center gap-1.5 text-xs font-mono text-zinc-400 hover:text-white px-2.5 py-1 rounded-lg bg-zinc-800/50 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </button>
        )}

        {/* Brand */}
        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-[#a3e635]/10 border border-[#a3e635]/30 flex items-center justify-center text-[#a3e635] mx-auto">
            <Smartphone className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white tracking-tight">InStay Guest</h1>
            <p className="text-sm text-zinc-400 mt-1">
              {step === 'phone'
                ? 'Enter your mobile number to start bidding'
                : step === 'otp'
                ? 'Enter the OTP sent to your phone'
                : 'Verifying your identity...'}
            </p>
          </div>
        </div>

        {/* Form Card */}
        <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-6 space-y-5">
          {step === 'phone' && (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Mobile Number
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
                  className="w-full bg-black/80 border border-zinc-700 rounded-xl p-3 text-white text-lg font-mono tracking-widest outline-none focus:ring-2 focus:ring-[#a3e635] focus:border-transparent placeholder:text-zinc-600 placeholder:text-base placeholder:tracking-normal"
                  required
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={loading || phone.length < 10}
                className={`w-full py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${
                  phone.length === 10 && !loading
                    ? 'bg-[#a3e635] text-black hover:bg-lime-300 shadow-lg shadow-[#a3e635]/20 active:scale-[0.98]'
                    : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                }`}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Sending OTP...
                  </>
                ) : (
                  <>
                    Send OTP
                    <QrCode className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="flex items-center gap-2 text-xs text-zinc-400 bg-zinc-800/50 p-2.5 rounded-xl">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#a3e635]" />
                OTP sent to <span className="text-white font-mono font-bold">{phone}</span>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                  OTP Code
                </label>
                <input
                  type="text"
                  value={otp}
                  onChange={(e) => {
                    setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                    setError('');
                  }}
                  placeholder="6-digit code"
                  maxLength={6}
                  className="w-full bg-black/80 border border-zinc-700 rounded-xl p-3 text-white text-center text-3xl font-black tracking-[0.5em] outline-none focus:ring-2 focus:ring-[#a3e635] focus:border-transparent placeholder:tracking-[0.3em] placeholder:text-2xl placeholder:text-zinc-600"
                  required
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={loading || otp.length < 6}
                className={`w-full py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${
                  otp.length === 6 && !loading
                    ? 'bg-[#a3e635] text-black hover:bg-lime-300 shadow-lg shadow-[#a3e635]/20 active:scale-[0.98]'
                    : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                }`}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  'Verify & Continue'
                )}
              </button>

              <button
                type="button"
                onClick={() => setStep('phone')}
                className="w-full text-xs text-zinc-500 hover:text-zinc-300 py-2 transition"
              >
                ← Change number
              </button>
            </form>
          )}

          {step === 'verifying' && (
            <div className="py-8 text-center space-y-3">
              <Loader2 className="w-8 h-8 animate-spin text-[#a3e635] mx-auto" />
              <p className="text-sm text-zinc-300">Verifying OTP...</p>
            </div>
          )}

          {/* Error display */}
          {error && (
            <div className="bg-red-950/50 border border-red-800/50 rounded-xl p-3 text-xs text-red-300 text-center">
              {error}
            </div>
          )}

          {/* Delivery note */}
          {!sent && step === 'phone' && (
            <p className="text-[10px] text-zinc-600 text-center font-mono">
              A 6-digit verification code will be sent via WhatsApp & SMS.
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="text-center text-[10px] text-zinc-600 font-mono">
          InStay v3.0 — Reverse Auction Hotel Marketplace
        </div>
      </div>
    </div>
  );
}
