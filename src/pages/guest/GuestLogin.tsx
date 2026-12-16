// GuestLogin.tsx — Guest portal OTP authentication (Warm Luxury Hospitality Light Theme)
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Smartphone, ArrowLeft, ShieldCheck, CheckCircle2, Loader2 } from 'lucide-react';
import { API_BASE, buildApiHeaders, parseApiError } from '@/config/api';
import { useAuth } from '@/hooks/useAuth';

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
        headers: buildApiHeaders(),
        body: JSON.stringify({ phone }),
      });
      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Failed to send OTP'));
      }
      setStep('otp');
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const verifyGuestWithCredentials = async (targetPhone: string, targetOtp: string) => {
    setLoading(true);
    setError('');
    setStep('verifying');
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/guest/verify-otp`, {
        method: 'POST',
        headers: buildApiHeaders(),
        body: JSON.stringify({ phone: targetPhone, otp: targetOtp }),
      });
      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Invalid OTP'));
      }
      const data = await res.json();
      if (!data.access_token) {
        throw new Error('Authentication token missing in server response');
      }
      if (data.guest_id) {
        sessionStorage.setItem('instay_guest_id', String(data.guest_id));
      }
      sessionStorage.setItem('instay_guest_phone', targetPhone);
      loginGuest(data.access_token);
      navigate('/guest');
    } catch (err) {
      setStep('otp');
      setError(err instanceof Error ? err.message : 'OTP verification failed');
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
    await verifyGuestWithCredentials(phone, otp);
  };

  const handleInstantDemoLogin = async () => {
    const demoPhone = '9999900001';
    const demoOtp = '123456';
    setPhone(demoPhone);
    setOtp(demoOtp);
    await verifyGuestWithCredentials(demoPhone, demoOtp);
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

        {/* Brand */}
        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-[#C25E3A]/10 border border-[#C25E3A]/25 flex items-center justify-center text-[#C25E3A] mx-auto">
            <Smartphone className="w-7 h-7" />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#C25E3A] font-semibold">
              Live Hospitality Exchange
            </p>
            <h1 className="font-serif text-3xl font-semibold text-[#1C1917] tracking-tight mt-1">
              InStay Guest
            </h1>
            <p className="text-sm text-[#57534E] mt-1">
              {step === 'phone'
                ? 'Sign in with your mobile number to bid on nearby stays'
                : step === 'otp'
                ? 'Enter the 6-digit verification code sent to your phone'
                : 'Verifying your identity...'}
            </p>
          </div>
        </div>

        {/* Form Card */}
        <div className="bg-white border border-[#E7E0D5] rounded-2xl p-6 shadow-sm space-y-5">
          {step === 'phone' && (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] uppercase tracking-wider mb-1.5">
                  Mobile Number
                </label>
                <div className="flex items-center bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-[#C25E3A]/30 focus-within:border-[#C25E3A]">
                  <span className="px-3.5 py-3 text-sm font-mono font-semibold text-[#57534E] border-r border-[#E7E0D5]">
                    +91
                  </span>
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
                    className="w-full bg-transparent px-3.5 py-3 text-[#1C1917] text-lg font-mono tracking-widest tabular-nums outline-none placeholder:text-[#A8A29E] placeholder:text-base placeholder:tracking-normal"
                    required
                    autoFocus
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || phone.length < 10}
                className={`w-full min-h-[48px] py-3 rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2 ${
                  phone.length === 10 && !loading
                    ? 'bg-[#C25E3A] text-white hover:bg-[#A64B2A] shadow-sm active:scale-[0.99]'
                    : 'bg-[#E7E0D5] text-[#78716C] cursor-not-allowed'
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
                    <ShieldCheck className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="flex items-center gap-2 text-xs text-[#1F6F54] bg-[#1F6F54]/8 border border-[#1F6F54]/20 p-3 rounded-xl">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  OTP sent to <strong className="font-mono tabular-nums">+91 {phone}</strong>
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] uppercase tracking-wider mb-1.5">
                  6-Digit OTP Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={otp}
                  onChange={(e) => {
                    setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                    setError('');
                  }}
                  placeholder="••••••"
                  maxLength={6}
                  className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-3 text-[#1C1917] text-center text-3xl font-mono font-bold tracking-[0.45em] tabular-nums outline-none focus:ring-2 focus:ring-[#C25E3A]/30 focus:border-[#C25E3A] placeholder:text-[#A8A29E]"
                  required
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={loading || otp.length < 6}
                className={`w-full min-h-[48px] py-3 rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2 ${
                  otp.length === 6 && !loading
                    ? 'bg-[#C25E3A] text-white hover:bg-[#A64B2A] shadow-sm active:scale-[0.99]'
                    : 'bg-[#E7E0D5] text-[#78716C] cursor-not-allowed'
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
                onClick={() => {
                  setOtp('123456');
                  void verifyGuestWithCredentials(phone, '123456');
                }}
                disabled={loading}
                className="w-full py-2.5 px-3 rounded-xl bg-[#1F6F54]/10 hover:bg-[#1F6F54]/15 border border-[#1F6F54]/25 text-[#1F6F54] font-semibold text-xs transition cursor-pointer"
              >
                Use Demo OTP (123456) · Instant Verify
              </button>

              <button
                type="button"
                onClick={() => {
                  setStep('phone');
                  setOtp('');
                  setError('');
                }}
                className="w-full text-xs font-medium text-[#57534E] hover:text-[#1C1917] py-2 transition"
              >
                ← Change mobile number
              </button>
            </form>
          )}

          {step === 'verifying' && (
            <div className="py-8 text-center space-y-3">
              <Loader2 className="w-8 h-8 animate-spin text-[#C25E3A] mx-auto" />
              <p className="text-sm text-[#57534E]">Verifying your OTP...</p>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-700 text-center font-medium">
              {error}
            </div>
          )}

          {!sent && step === 'phone' && (
            <p className="text-[11px] text-[#78716C] text-center">
              A 6-digit verification code will be sent via WhatsApp &amp; SMS.
            </p>
          )}

          <div className="pt-3 border-t border-[#E7E0D5] space-y-2.5">
            <div className="p-3 rounded-xl bg-[#1F6F54]/8 border border-[#1F6F54]/20 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-[#1F6F54] uppercase tracking-wider">
                  Instant Demo Access
                </span>
                <span className="font-mono text-[#57534E]">9999900001 · OTP 123456</span>
              </div>
              <button
                type="button"
                onClick={handleInstantDemoLogin}
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-[#1F6F54] hover:bg-[#185943] text-white font-semibold text-xs transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>1-Click Demo Guest Sign In (Skip SMS)</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                sessionStorage.setItem('instay_guest_browse', '1');
                navigate('/guest');
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#FAF7F2] hover:bg-[#F3EDE2] border border-[#E7E0D5] text-[#1C1917] font-semibold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Explore Live Map &amp; Hotels First (No Login Needed to Browse)</span>
            </button>
          </div>
        </div>

        <div className="text-center text-[11px] text-[#78716C]">
          InStay — Real-Time Reverse Auction Hospitality
        </div>
      </div>
    </div>
  );
}
