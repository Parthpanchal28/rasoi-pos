import { useState } from 'react';
import {
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  UserCheck,
  UtensilsCrossed,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Profile } from '../types/pos';
import { unlockAudio } from '../lib/utils';

interface SupabaseAuthLoginProps {
  onOwnerSuccess: () => void;
  onStaffSuccess: (profile: Profile) => void;
}

export function SupabaseAuthLogin({
  onOwnerSuccess,
  onStaffSuccess,
}: SupabaseAuthLoginProps) {
  const [tab, setTab] = useState<'owner' | 'staff'>('owner');

  // Owner (Email + Password via Supabase Auth)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  // Staff (Mobile + 4-digit PIN via Supabase profiles)
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleOwnerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
      return;
    }
    if (!email.trim() || !password) {
      setError('Please enter your Email ID and Password.');
      return;
    }

    setLoading(true);
    try {
      const { error: authErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authErr) {
        setError(authErr.message || 'Invalid email or password.');
        return;
      }
      unlockAudio();
      onOwnerSuccess();
    } catch {
      setError('Network error. Please check your internet connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (cleanPhone.length !== 10) {
      setError('Please enter your 10-digit mobile number.');
      return;
    }
    if (pin.length !== 4) {
      setError('Please enter your 4-digit PIN.');
      return;
    }
    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase is not configured.');
      return;
    }

    setLoading(true);
    try {
      const { data, error: dbErr } = await supabase
        .from('profiles')
        .select('id, full_name, role, pin, phone')
        .eq('phone', cleanPhone)
        .eq('pin', pin)
        .maybeSingle();

      if (dbErr) {
        setError(dbErr.message || 'Unable to verify staff login.');
        return;
      }
      if (!data) {
        setError('Invalid mobile number or PIN. Ask your Owner to check your Staff account.');
        return;
      }

      unlockAudio();
      onStaffSuccess(data as Profile);
    } catch {
      setError('Network error. Please check your internet connection.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-8 pt-safe pb-safe">
      <div className="w-full max-w-md mx-auto">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-orange-600 text-white shadow-lg shadow-orange-600/25 mb-3">
            <UtensilsCrossed className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">RasoiPOS</h1>
          <p className="text-sm text-slate-500 mt-1">
            Sign in to continue
          </p>
        </div>

        {/* 2-Tab Switcher: Owner Login vs Staff Login */}
        <div className="grid grid-cols-2 gap-1.5 bg-slate-200/70 p-1 rounded-2xl mb-4">
          <button
            type="button"
            onClick={() => {
              setTab('owner');
              setError('');
            }}
            className={`min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              tab === 'owner'
                ? 'bg-white text-orange-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            Owner Login
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('staff');
              setError('');
            }}
            className={`min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              tab === 'staff'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            Staff Login
          </button>
        </div>

        {tab === 'owner' ? (
          <form
            onSubmit={handleOwnerLogin}
            className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 animate-fade-in"
          >
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                Owner Email ID
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@restaurant.com"
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 pl-10 pr-11 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] rounded-xl bg-orange-600 hover:bg-orange-700 disabled:bg-orange-400 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? 'Signing in...' : 'Sign In as Owner'}
            </button>
          </form>
        ) : (
          <form
            onSubmit={handleStaffLogin}
            className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 animate-fade-in"
          >
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                Staff Mobile Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="tel"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="10-digit mobile number"
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                4-Digit PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="••••"
                className="w-full min-h-[46px] rounded-xl border border-slate-200 px-4 text-center font-mono text-xl tracking-[0.4em] focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? 'Verifying...' : 'Sign In as Staff'}
            </button>

            <p className="text-center text-[11px] text-slate-400">
              Use the Mobile Number &amp; PIN created by your Owner in Admin → Staff.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
