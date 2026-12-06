// AdminLogin.tsx — Admin portal auth (email/password → redirect to AdminDashboard)
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, Loader2 } from 'lucide-react';
import { API_BASE } from '../../config/api';
import { useAuth } from '../../hooks/useAuth';

export default function AdminLogin({
  onBack,
  onBackToHub,
}: {
  onBack?: () => void;
  onBackToHub?: () => void;
}) {
  const navigate = useNavigate();
  const { loginAdmin } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totp, setTotp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showTotp, setShowTotp] = useState(true);

  const handleLogin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    setError('');
    try {
      const payload: Record<string, string> = { email, password };
      if (showTotp) {
        payload.totp_code = totp;
      }
      const res = await fetch(`${API_BASE}/api/v1/auth/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || 'Login failed');
      }
      const data = await res.json();
      if (!data.access_token) {
        throw new Error('Authentication token missing in server response');
      }
      loginAdmin(data.access_token, email);
      navigate('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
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
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white tracking-tight">Admin Control</h1>
            <p className="text-sm text-zinc-400 mt-1">
              Sign in to the InStay operations dashboard
            </p>
          </div>
        </div>

        <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-6 space-y-5">
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                Admin Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError('');
                }}
                className="w-full bg-black/80 border border-zinc-700 rounded-xl p-3 text-white text-sm outline-none focus:ring-2 focus:ring-amber-400 focus:border-transparent"
                required
                autoFocus
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                className="w-full bg-black/80 border border-zinc-700 rounded-xl p-3 text-white text-sm outline-none focus:ring-2 focus:ring-amber-400 focus:border-transparent"
                required
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider">
                  2FA TOTP Code
                </label>
                <button
                  type="button"
                  onClick={() => setShowTotp(!showTotp)}
                  className="text-[10px] text-zinc-500 hover:text-zinc-300 transition"
                >
                  {showTotp ? 'Hide' : 'Show'}
                </button>
              </div>

              {showTotp && (
                <input
                  type="text"
                  value={totp}
                  onChange={(e) => {
                    setTotp(e.target.value.replace(/\D/g, '').slice(0, 6));
                    setError('');
                  }}
                  placeholder="6-digit code"
                  maxLength={6}
                  className="w-full bg-black/80 border border-zinc-700 rounded-xl p-3 text-white text-center text-2xl font-black tracking-[0.5em] outline-none focus:ring-2 focus:ring-amber-400 focus:border-transparent placeholder:tracking-[0.3em] placeholder:text-zinc-600"
                />
              )}
            </div>

            <button
              type="submit"
              disabled={loading || password.length < 1}
              className={`w-full py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${
                password.length >= 1 && !loading
                  ? 'bg-amber-400 text-black hover:bg-amber-300 shadow-lg shadow-amber-500/20 active:scale-[0.98]'
                  : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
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
          </form>

          {error && (
            <div className="bg-red-950/50 border border-red-800/50 rounded-xl p-3 text-xs text-red-300 text-center">
              {error}
            </div>
          )}

          <p className="text-[10px] text-zinc-600 text-center font-mono">
            Enter the 6-digit RFC 6238 TOTP code from your authenticator app.
          </p>
        </div>

        <div className="text-center text-[10px] text-zinc-600 font-mono">
          InStay v3.0 — Operations & Governance
        </div>
      </div>
    </div>
  );
}
