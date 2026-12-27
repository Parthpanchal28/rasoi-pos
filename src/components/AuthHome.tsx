import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Crown,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UtensilsCrossed,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { Profile } from '../types/pos';
import { unlockAudio } from '../lib/utils';

type AuthMode = 'home' | 'owner' | 'staff' | 'plans';

interface AuthHomeProps {
  onLoginSuccess: (profile: Profile) => void;
  onStartNewAccount: (selectedPlan: 'monthly' | 'yearly' | 'trial') => void;
}

// Product owner sales contact (change this to your own number anytime)
const SALES_PHONE = '9876543210';

export function AuthHome({ onLoginSuccess, onStartNewAccount }: AuthHomeProps) {
  const { state } = usePos();
  const [mode, setMode] = useState<AuthMode>('home');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleLogin = (roleScope: 'owner' | 'staff') => {
    setError('');
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (cleanPhone.length !== 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (pin.length !== 4) {
      setError('Please enter your 4-digit PIN.');
      return;
    }

    const match = state.profiles.find((p) => {
      const pPhone = (p.phone ?? '').replace(/\D/g, '').slice(-10);
      const roleMatch = roleScope === 'owner' ? p.role === 'admin' : p.role !== 'admin';
      return pPhone === cleanPhone && p.pin === pin && roleMatch;
    });

    if (!match) {
      // Friendly fallback check: if owner tries staff tab or vice-versa
      const anyMatch = state.profiles.find(
        (p) => (p.phone ?? '').replace(/\D/g, '').slice(-10) === cleanPhone && p.pin === pin
      );
      if (anyMatch) {
        unlockAudio();
        onLoginSuccess(anyMatch);
        return;
      }
      setError('Invalid mobile number or PIN. Please check and try again.');
      return;
    }

    unlockAudio();
    onLoginSuccess(match);
  };

  const resetForm = (next: AuthMode) => {
    setMode(next);
    setPhone('');
    setPin('');
    setError('');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-8 pt-safe pb-safe">
      <div className="w-full max-w-md mx-auto">
        {/* Brand Header */}
        <div className="text-center mb-7">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-orange-600 text-white shadow-lg shadow-orange-600/25 mb-3">
            <UtensilsCrossed className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">RasoiPOS</h1>
          <p className="text-sm text-slate-500 mt-1">
            Smart Restaurant Billing &amp; Live Kitchen KOT
          </p>
        </div>

        {/* HOME: 3 Primary Options */}
        {mode === 'home' && (
          <div className="space-y-3">
            <button
              onClick={() => resetForm('owner')}
              className="w-full bg-white rounded-2xl border-2 border-slate-200 hover:border-orange-500 p-4 flex items-center gap-4 text-left shadow-sm active:scale-[0.99] transition"
            >
              <div className="w-12 h-12 rounded-xl bg-orange-50 border border-orange-200 text-orange-600 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-slate-900 text-base">Owner Login</div>
                <div className="text-xs text-slate-500">
                  Manage restaurant, menu, staff &amp; reports
                </div>
              </div>
            </button>

            <button
              onClick={() => resetForm('staff')}
              className="w-full bg-white rounded-2xl border-2 border-slate-200 hover:border-blue-500 p-4 flex items-center gap-4 text-left shadow-sm active:scale-[0.99] transition"
            >
              <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center shrink-0">
                <UserCheck className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-slate-900 text-base">Staff Login</div>
                <div className="text-xs text-slate-500">
                  Waiter &amp; Kitchen login with mobile &amp; PIN
                </div>
              </div>
            </button>

            <button
              onClick={() => resetForm('plans')}
              className="w-full bg-orange-600 hover:bg-orange-700 text-white rounded-2xl p-4 flex items-center gap-4 text-left shadow-lg shadow-orange-600/20 active:scale-[0.99] transition"
            >
              <div className="w-12 h-12 rounded-xl bg-white/20 text-white flex items-center justify-center shrink-0">
                <Crown className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-base">New Account &amp; Plans</div>
                <div className="text-xs text-orange-100">
                  Monthly / Yearly plans • Start your restaurant
                </div>
              </div>
            </button>

            <p className="text-center text-[11px] text-slate-400 pt-2">
              Need help? Tap &ldquo;New Account &amp; Plans&rdquo; to contact sales
            </p>
          </div>
        )}

        {/* OWNER / STAFF MOBILE + PIN LOGIN */}
        {(mode === 'owner' || mode === 'staff') && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4 animate-fade-in">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {mode === 'owner' ? (
                  <ShieldCheck className="w-5 h-5 text-orange-600" />
                ) : (
                  <UserCheck className="w-5 h-5 text-blue-600" />
                )}
                <h2 className="font-bold text-slate-900 text-base">
                  {mode === 'owner' ? 'Owner Login' : 'Staff Login'}
                </h2>
              </div>
              <button
                onClick={() => resetForm('home')}
                className="min-h-[40px] px-2.5 text-xs font-semibold text-slate-500 hover:text-slate-900 flex items-center gap-1"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">
                  {mode === 'owner' ? 'Owner Mobile Number' : 'Staff Mobile Number'}
                </label>
                <input
                  type="tel"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="Enter 10-digit mobile"
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 px-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">
                  4-Digit PIN
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="••••"
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 px-3.5 text-center font-mono text-xl tracking-[0.4em] focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
                />
              </div>
            </div>

            {error && <p className="text-xs font-semibold text-red-600">{error}</p>}

            <button
              onClick={() => handleLogin(mode)}
              className={`w-full min-h-[48px] rounded-xl text-white font-bold text-sm transition active:scale-[0.99] ${
                mode === 'owner'
                  ? 'bg-orange-600 hover:bg-orange-700'
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              Login as {mode === 'owner' ? 'Owner' : 'Staff'}
            </button>
          </div>
        )}

        {/* NEW ACCOUNT: MONTHLY / YEARLY PLANS & CONTACT OWNER */}
        {mode === 'plans' && (
          <div className="space-y-3.5 animate-fade-in">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="font-bold text-slate-900 text-base">Choose Your Plan</h2>
              <button
                onClick={() => resetForm('home')}
                className="min-h-[38px] px-2.5 text-xs font-semibold text-slate-500 hover:text-slate-900 flex items-center gap-1"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
            </div>

            {/* Monthly Plan */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-sm font-extrabold text-slate-900">Monthly Plan</div>
                  <div className="text-xs text-slate-500">Flexible month-to-month renewal</div>
                </div>
                <div className="text-right">
                  <div className="text-xl font-extrabold text-slate-900">₹499</div>
                  <div className="text-[10px] font-semibold text-slate-500">per month</div>
                </div>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-600">
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-600" /> Unlimited Orders &amp; Live KOT</li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-600" /> Waiter + Kitchen Multi-Phone Sync</li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-emerald-600" /> WhatsApp &amp; Thermal Print Bills</li>
              </ul>
              <button
                onClick={() => onStartNewAccount('monthly')}
                className="w-full min-h-[44px] rounded-xl border-2 border-orange-600 text-orange-600 hover:bg-orange-50 font-bold text-sm transition"
              >
                Start with Monthly
              </button>
            </div>

            {/* Yearly Plan */}
            <div className="bg-gradient-to-br from-orange-600 to-orange-700 text-white rounded-2xl p-4 shadow-lg shadow-orange-600/20 space-y-3 relative overflow-hidden">
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider bg-white/20 px-2.5 py-0.5 rounded-full">
                <Sparkles className="w-3 h-3" /> Best Value • Save 2 Months
              </span>
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-base font-extrabold">Yearly Plan</div>
                  <div className="text-xs text-orange-100">Full year uninterrupted access</div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-extrabold">₹4,999</div>
                  <div className="text-[10px] font-semibold text-orange-100">per year</div>
                </div>
              </div>
              <ul className="space-y-1.5 text-xs text-orange-50">
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-white" /> Everything in Monthly Plan</li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-white" /> Priority Support &amp; Free Menu Setup</li>
                <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-white" /> All Future Feature Updates</li>
              </ul>
              <button
                onClick={() => onStartNewAccount('yearly')}
                className="w-full min-h-[44px] rounded-xl bg-white text-orange-700 hover:bg-orange-50 font-extrabold text-sm transition"
              >
                Start with Yearly
              </button>
            </div>

            {/* Contact Owner / Sales */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
              <div className="text-xs font-bold text-slate-900">
                Want to purchase or activate your restaurant?
              </div>
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={`https://wa.me/91${SALES_PHONE}?text=${encodeURIComponent(
                    'Hello! I want to activate a RasoiPOS plan for my restaurant.'
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] rounded-xl bg-[#25D366] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" /> WhatsApp Sales
                </a>
                <a
                  href={`tel:+91${SALES_PHONE}`}
                  className="min-h-[44px] rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Phone className="w-4 h-4" /> Call Owner
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
