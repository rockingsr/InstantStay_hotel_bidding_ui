// AdminLogin.tsx — Admin portal auth with HTTP 412 first-run Super Admin bootstrap
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, Loader2, Sparkles, CheckCircle2 } from 'lucide-react';
import { API_BASE, buildApiHeaders, parseApiError } from '@/config/api';
import { useAuth } from '@/hooks/useAuth';

export default function AdminLogin({
  onBack,
  onBackToHub,
}: {
  onBack?: () => void;
  onBackToHub?: () => void;
}) {
  const navigate = useNavigate();
  const { loginAdmin } = useAuth();
  const [mode, setMode] = useState<'login' | 'bootstrap'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totp, setTotp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showTotp, setShowTotp] = useState(true);

  const executeAdminLogin = async (
    targetEmail: string,
    targetPassword: string,
    targetTotp: string
  ) => {
    setLoading(true);
    setError('');
    setNotice('');
    try {
      const payload: Record<string, string> = {
        email: targetEmail,
        password: targetPassword,
        totp_code: targetTotp.trim() ? targetTotp.trim() : '000000',
      };
      const res = await fetch(`${API_BASE}/api/v1/auth/admin/login`, {
        method: 'POST',
        headers: buildApiHeaders(),
        body: JSON.stringify(payload),
      });

      if (res.status === 412) {
        const msg = await parseApiError(
          res,
          'No Super Admin account exists yet. Complete one-time bootstrap below.'
        );
        setMode('bootstrap');
        setNotice(msg);
        return;
      }

      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Admin login failed'));
      }
      const data = await res.json();
      if (!data.access_token) {
        throw new Error('Authentication token missing in server response');
      }
      loginAdmin(data.access_token, targetEmail);
      navigate('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    await executeAdminLogin(email, password, showTotp && totp.trim() ? totp.trim() : '000000');
  };

  const handleDemoAdminLogin = async () => {
    const demoEmail = 'demo.admin@instay.in';
    const demoPass = 'InStayDemo@2026';
    const demoTotp = '123456';
    setEmail(demoEmail);
    setPassword(demoPass);
    setTotp(demoTotp);
    setShowTotp(true);
    await executeAdminLogin(demoEmail, demoPass, demoTotp);
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || password.length < 8) {
      setError('Enter full name, valid email, and a password of at least 8 characters.');
      return;
    }
    setLoading(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/admin/bootstrap`, {
        method: 'POST',
        headers: buildApiHeaders(),
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim(),
          password,
        }),
      });
      if (!res.ok) {
        throw new Error(await parseApiError(res, 'Super Admin bootstrap failed'));
      }
      const data = await res.json();
      if (data.access_token) {
        loginAdmin(data.access_token, email.trim());
        navigate('/admin');
        return;
      }
      setMode('login');
      setNotice('Super Admin initialized successfully. Please sign in with your credentials.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bootstrap failed');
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
          <div className="w-16 h-16 rounded-2xl bg-[#B45309]/10 border border-[#B45309]/25 flex items-center justify-center text-[#B45309] mx-auto">
            {mode === 'bootstrap' ? (
              <Sparkles className="w-7 h-7" />
            ) : (
              <ShieldAlert className="w-7 h-7" />
            )}
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#C25E3A] font-semibold">
              InStay Operations Control Plane
            </p>
            <h1 className="font-serif text-3xl font-semibold text-[#1C1917] tracking-tight mt-1">
              Admin Control
            </h1>
            <p className="text-sm text-[#57534E] mt-1">
              {mode === 'bootstrap'
                ? 'First-run setup: initialize the root Super Admin account'
                : 'Sign in to manage global markets, hotel onboarding, and governance'}
            </p>
          </div>
        </div>

        <div className="bg-white border border-[#E7E0D5] rounded-2xl p-6 shadow-sm space-y-5">
          {notice && (
            <div className="bg-[#1F6F54]/8 border border-[#1F6F54]/25 rounded-xl p-3 text-xs text-[#1F6F54] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] uppercase tracking-wider mb-1.5">
                  Admin Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError('');
                  }}
                  placeholder="admin@instay.in"
                  className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-3 text-[#1C1917] text-sm outline-none focus:ring-2 focus:ring-[#C25E3A]/25 focus:border-[#C25E3A]"
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] uppercase tracking-wider mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-3 text-[#1C1917] text-sm outline-none focus:ring-2 focus:ring-[#C25E3A]/25 focus:border-[#C25E3A]"
                  required
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-semibold text-[#57534E] uppercase tracking-wider">
                    2FA TOTP Code (Optional if not enrolled)
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowTotp(!showTotp)}
                    className="text-[11px] text-[#C25E3A] hover:underline font-medium"
                  >
                    {showTotp ? 'Hide' : 'Show'}
                  </button>
                </div>

                {showTotp && (
                  <input
                    type="text"
                    inputMode="numeric"
                    value={totp}
                    onChange={(e) => {
                      setTotp(e.target.value.replace(/\D/g, '').slice(0, 6));
                      setError('');
                    }}
                    placeholder="6-digit code"
                    maxLength={6}
                    className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-3 text-[#1C1917] text-center text-2xl font-mono font-bold tracking-[0.45em] tabular-nums outline-none focus:ring-2 focus:ring-[#C25E3A]/25 focus:border-[#C25E3A] placeholder:tracking-[0.2em] placeholder:text-base placeholder:text-[#A8A29E]"
                  />
                )}
              </div>

              <button
                type="submit"
                disabled={loading || password.length < 1}
                className={`w-full min-h-[46px] py-3 rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2 ${
                  password.length >= 1 && !loading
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
                  'Sign In'
                )}
              </button>

              <div className="pt-2 border-t border-[#E7E0D5] space-y-2">
                <div className="p-3 rounded-xl bg-[#1F6F54]/8 border border-[#1F6F54]/20 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[#1F6F54] uppercase tracking-wider">
                      Instant Demo Super Admin
                    </span>
                    <span className="font-mono text-[#57534E]">TOTP: 123456</span>
                  </div>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleDemoAdminLogin}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#1F6F54] hover:bg-[#185943] text-white font-semibold text-xs transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>1-Click Demo Admin Sign In (demo.admin@instay.in)</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMode('bootstrap');
                    setError('');
                  }}
                  className="w-full text-xs font-medium text-[#C25E3A] hover:underline py-1.5 transition"
                >
                  First deployment? Initialize Super Admin (Bootstrap) →
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleBootstrap} className="space-y-4">
              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] uppercase tracking-wider mb-1.5">
                  Super Admin Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setError('');
                  }}
                  placeholder="Aarav Sharma"
                  className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-3 text-[#1C1917] text-sm outline-none focus:ring-2 focus:ring-[#C25E3A]/25 focus:border-[#C25E3A]"
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] uppercase tracking-wider mb-1.5">
                  Admin Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError('');
                  }}
                  placeholder="admin@instay.in"
                  className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-3 text-[#1C1917] text-sm outline-none focus:ring-2 focus:ring-[#C25E3A]/25 focus:border-[#C25E3A]"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#57534E] uppercase tracking-wider mb-1.5">
                  Password (min 8 chars)
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  className="w-full bg-[#FAF7F2] border border-[#E7E0D5] rounded-xl p-3 text-[#1C1917] text-sm outline-none focus:ring-2 focus:ring-[#C25E3A]/25 focus:border-[#C25E3A]"
                  required
                  minLength={8}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[46px] py-3 rounded-xl font-semibold text-sm bg-[#C25E3A] text-white hover:bg-[#A64B2A] shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating Super Admin...
                  </>
                ) : (
                  'Initialize Super Admin'
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className="w-full text-xs font-medium text-[#57534E] hover:text-[#1C1917] py-1.5"
              >
                ← Return to standard sign in
              </button>
            </form>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-700 text-center font-medium">
              {error}
            </div>
          )}

          <p className="text-[11px] text-[#78716C] text-center">
            {mode === 'login'
              ? 'First deployment? Sign in triggers automatic bootstrap when no Super Admin exists.'
              : 'Bootstrap can only run once on an uninitialized InStay Core Engine.'}
          </p>
        </div>

        <div className="text-center text-[11px] text-[#78716C]">
          InStay Core Engine v7.1 — Global Operations &amp; Governance
        </div>
      </div>
    </div>
  );
}
