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
import {
  createPendingTenantRequest,
  loadTenants,
  SuperAdminScreen,
} from '../screens/SuperAdminScreen';

type AuthMode = 'home' | 'owner' | 'staff' | 'plans' | 'request' | 'pending_sent' | 'dev_pin' | 'dev_portal';

interface AuthHomeProps {
  onLoginSuccess: (profile: Profile) => void;
  onStartNewAccount: (selectedPlan: 'monthly' | 'yearly' | 'trial') => void;
}

// Product owner sales contact & Super Admin master PIN (change anytime)
const SALES_PHONE = '9876543210';
const DEV_MASTER_PIN = '9999';

export function AuthHome({ onLoginSuccess }: AuthHomeProps) {
  const { state } = usePos();
  const [mode, setMode] = useState<AuthMode>('home');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'yearly'>('monthly');
  const [reqRestName, setReqRestName] = useState('');
  const [reqOwnerName, setReqOwnerName] = useState('');
  const [reqPhone, setReqPhone] = useState('');
  const [reqPin, setReqPin] = useState('');
  const [devPin, setDevPin] = useState('');

  if (mode === 'dev_portal') {
    return <SuperAdminScreen onBack={() => setMode('home')} />;
  }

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
      // Check approved/pending restaurants from Developer Portal (Multi-Tenant login)
      if (roleScope === 'owner') {
        const tenant = loadTenants().find(
          (t) => t.ownerPhone === cleanPhone && t.ownerPin === pin
        );
        if (tenant) {
          if (tenant.status === 'pending') {
            setError('Your account is still waiting for Developer approval.');
            return;
          }
          if (tenant.status === 'suspended') {
            setError('Your account is suspended. Please contact RasoiPOS owner.');
            return;
          }
          if (tenant.status === 'rejected') {
            setError('Your account request was rejected. Please contact sales.');
            return;
          }
          // Approved & Active!
          unlockAudio();
          onLoginSuccess({
            id: tenant.id,
            full_name: tenant.ownerName,
            role: 'admin',
            pin: tenant.ownerPin,
            phone: tenant.ownerPhone,
          });
          return;
        }
      }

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

            <button
              onClick={() => {
                setDevPin('');
                setError('');
                setMode('dev_pin');
              }}
              className="w-full text-center text-[11px] font-semibold text-slate-400 hover:text-orange-600 pt-3 transition"
            >
              Developer / Super Admin Portal
            </button>
          </div>
        )}

        {/* DEVELOPER MASTER PIN */}
        {mode === 'dev_pin' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4 animate-fade-in">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-900 text-base">Developer Portal Login</h2>
              <button
                onClick={() => resetForm('home')}
                className="text-xs font-semibold text-slate-500 flex items-center gap-1"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
            </div>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={devPin}
              onChange={(e) => setDevPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="Master PIN (Default: 9999)"
              className="w-full min-h-[46px] rounded-xl border border-slate-200 px-3.5 text-center font-mono text-lg tracking-widest"
            />
            {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
            <button
              onClick={() => {
                if (devPin === DEV_MASTER_PIN) {
                  setMode('dev_portal');
                } else {
                  setError('Wrong Developer Master PIN.');
                }
              }}
              className="w-full min-h-[46px] rounded-xl bg-slate-900 text-white font-bold text-sm"
            >
              Open Developer Portal
            </button>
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
                onClick={() => {
                  setSelectedPlan('monthly');
                  setError('');
                  setMode('request');
                }}
                className="w-full min-h-[44px] rounded-xl border-2 border-orange-600 text-orange-600 hover:bg-orange-50 font-bold text-sm transition"
              >
                Request Monthly Plan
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
                onClick={() => {
                  setSelectedPlan('yearly');
                  setError('');
                  setMode('request');
                }}
                className="w-full min-h-[44px] rounded-xl bg-white text-orange-700 hover:bg-orange-50 font-extrabold text-sm transition"
              >
                Request Yearly Plan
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
        {/* SUBMIT APPROVAL REQUEST FORM */}
        {mode === 'request' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3.5 animate-fade-in">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-slate-900 text-base">Request Restaurant Account</h2>
                <p className="text-[11px] text-orange-600 font-bold uppercase">
                  Selected: {selectedPlan} Plan ({selectedPlan === 'yearly' ? '₹4,999/yr' : '₹499/mo'})
                </p>
              </div>
              <button
                onClick={() => setMode('plans')}
                className="text-xs font-semibold text-slate-500 flex items-center gap-1"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
            </div>
            <input
              type="text"
              value={reqRestName}
              onChange={(e) => setReqRestName(e.target.value)}
              placeholder="Restaurant Name *"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
            />
            <input
              type="text"
              value={reqOwnerName}
              onChange={(e) => setReqOwnerName(e.target.value)}
              placeholder="Owner Full Name *"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="tel"
                maxLength={10}
                value={reqPhone}
                onChange={(e) => setReqPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="10-digit Mobile *"
                className="min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={reqPin}
                onChange={(e) => setReqPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Set 4-digit PIN *"
                className="min-h-[44px] rounded-xl border border-slate-200 px-3 text-center font-mono text-sm"
              />
            </div>
            {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
            <button
              onClick={() => {
                if (!reqRestName.trim() || !reqOwnerName.trim() || reqPhone.length !== 10 || reqPin.length !== 4) {
                  setError('Please fill all details including 10-digit mobile & 4-digit PIN.');
                  return;
                }
                createPendingTenantRequest({
                  name: reqRestName,
                  ownerName: reqOwnerName,
                  ownerPhone: reqPhone,
                  ownerPin: reqPin,
                  plan: selectedPlan,
                });
                setMode('pending_sent');
              }}
              className="w-full min-h-[46px] rounded-xl bg-orange-600 text-white font-bold text-sm"
            >
              Submit for Approval
            </button>
          </div>
        )}

        {/* APPROVAL PENDING CONFIRMATION */}
        {mode === 'pending_sent' && (
          <div className="bg-white rounded-2xl border border-amber-300 p-6 text-center shadow-sm space-y-3 animate-fade-in">
            <div className="text-4xl">⏳</div>
            <h2 className="text-lg font-extrabold text-slate-900">Approval Request Sent!</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Your <strong>{selectedPlan.toUpperCase()}</strong> plan request for{' '}
              <strong>{reqRestName}</strong> has been sent to the RasoiPOS owner. Once payment is
              verified and approved, your account will be activated.
            </p>
            <a
              href={`https://wa.me/91${SALES_PHONE}?text=${encodeURIComponent(
                `Hi! I submitted a ${selectedPlan.toUpperCase()} plan request for "${reqRestName}" (Owner: ${reqOwnerName}, Mobile: ${reqPhone}). Please approve & activate.`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[46px] rounded-xl bg-[#25D366] text-white font-bold text-sm flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4" /> Send Payment Proof on WhatsApp
            </a>
            <button
              onClick={() => resetForm('home')}
              className="w-full min-h-[42px] rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
            >
              Back to Login
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
