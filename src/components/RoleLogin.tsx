import { useState } from 'react';
import { ChefHat, Delete, ShieldCheck, UserCheck, UtensilsCrossed } from 'lucide-react';
import type { Profile, UserRole } from '../types/pos';
import { usePos } from '../context/PosContext';
import { unlockAudio } from '../lib/utils';

interface RoleLoginProps {
  onSelectProfile: (profile: Profile) => void;
}

const ROLE_META: Record<UserRole, { label: string; color: string; bg: string; icon: typeof ShieldCheck }> = {
  admin: {
    label: 'Owner / Admin',
    color: 'text-orange-700',
    bg: 'bg-orange-50 border-orange-200',
    icon: ShieldCheck,
  },
  waiter: {
    label: 'Waiter / Captain',
    color: 'text-blue-700',
    bg: 'bg-blue-50 border-blue-200',
    icon: UserCheck,
  },
  kitchen: {
    label: 'Kitchen Staff',
    color: 'text-emerald-700',
    bg: 'bg-emerald-50 border-emerald-200',
    icon: ChefHat,
  },
};

export function RoleLogin({ onSelectProfile }: RoleLoginProps) {
  const { state, isLiveSupabase } = usePos();
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleDigit = (d: string) => {
    setError('');
    if (!selectedProfile || pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    if (next.length === 4) {
      if (selectedProfile.pin === next) {
        unlockAudio();
        onSelectProfile(selectedProfile);
      } else {
        setError('Incorrect PIN. Please try again.');
        window.setTimeout(() => setPin(''), 420);
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-8 pt-safe pb-safe">
      <div className="w-full max-w-md mx-auto">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-orange-600 text-white shadow-lg shadow-orange-600/20 mb-3">
            <UtensilsCrossed className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {state.settings.name || 'RasoiPOS'}
          </h1>
          {state.settings.tagline && (
            <p className="text-sm text-slate-500 mt-0.5">{state.settings.tagline}</p>
          )}
          <div className="inline-flex items-center gap-1.5 mt-2.5 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-xs font-medium text-slate-600">
            <span
              className={`w-2 h-2 rounded-full ${isLiveSupabase ? 'bg-emerald-500' : 'bg-amber-500'}`}
            />
            {isLiveSupabase ? 'Cloud Sync Connected' : 'Offline Ready • Local Device'}
          </div>
        </div>

        {!selectedProfile ? (
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-1">
              Sign In With Staff Account
            </p>
            {state.profiles.map((profile) => {
              const meta = ROLE_META[profile.role];
              const Icon = meta.icon;
              return (
                <button
                  key={profile.id}
                  onClick={() => {
                    setSelectedProfile(profile);
                    setPin('');
                    setError('');
                  }}
                  className="w-full text-left bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:border-orange-400 active:scale-[0.99] transition flex items-center gap-3.5"
                >
                  <div
                    className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${meta.bg} ${meta.color}`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-slate-900 text-base truncate">
                      {profile.full_name}
                    </div>
                    <div className="text-xs text-slate-500 font-medium">{meta.label}</div>
                  </div>
                  <span className="text-xs font-bold text-orange-600 bg-orange-50 px-3 py-1.5 rounded-lg">
                    Enter PIN
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm animate-fade-in">
            <div className="flex items-center justify-between mb-4">
              <div className="min-w-0">
                <h2 className="font-bold text-slate-900 truncate">{selectedProfile.full_name}</h2>
                <p className="text-xs text-slate-500">
                  {ROLE_META[selectedProfile.role].label} • Enter 4-digit PIN
                </p>
              </div>
              <button
                onClick={() => setSelectedProfile(null)}
                className="min-h-[44px] px-3 text-sm font-medium text-slate-600 hover:text-slate-900"
              >
                Back
              </button>
            </div>

            <div className="flex items-center justify-center gap-3 py-4">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={`w-4 h-4 rounded-full border-2 transition-all ${
                    pin.length > i
                      ? 'bg-orange-600 border-orange-600 scale-110'
                      : 'bg-slate-100 border-slate-300'
                  }`}
                />
              ))}
            </div>

            {error && <p className="text-center text-xs font-semibold text-red-600 mb-3">{error}</p>}

            <div className="grid grid-cols-3 gap-2.5 mt-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  onClick={() => handleDigit(digit)}
                  className="h-14 rounded-xl bg-slate-50 hover:bg-slate-100 active:bg-orange-100 text-xl font-semibold text-slate-900 border border-slate-200 transition"
                >
                  {digit}
                </button>
              ))}
              <button
                onClick={() => setPin('')}
                className="h-14 rounded-xl bg-slate-50 hover:bg-slate-100 text-sm font-medium text-slate-500 border border-slate-200"
              >
                Clear
              </button>
              <button
                onClick={() => handleDigit('0')}
                className="h-14 rounded-xl bg-slate-50 hover:bg-slate-100 active:bg-orange-100 text-xl font-semibold text-slate-900 border border-slate-200 transition"
              >
                0
              </button>
              <button
                onClick={() => setPin((p) => p.slice(0, -1))}
                className="h-14 rounded-xl bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-600 border border-slate-200"
                aria-label="Backspace"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
