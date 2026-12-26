import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChefHat,
  ShieldCheck,
  Store,
  UserCheck,
  UtensilsCrossed,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { Profile } from '../types/pos';
import { unlockAudio } from '../lib/utils';

interface SetupWizardProps {
  onComplete: (ownerProfile: Profile) => void;
}

export function SetupWizard({ onComplete }: SetupWizardProps) {
  const { completeInitialSetup } = usePos();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [error, setError] = useState('');

  // Step 1: Restaurant Info
  const [restaurantName, setRestaurantName] = useState('');
  const [tagline, setTagline] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [gstin, setGstin] = useState('');
  const [defaultGstPercent, setDefaultGstPercent] = useState<0 | 5>(5);
  const [tableCount, setTableCount] = useState('8');

  // Step 2: Owner Signup
  const [ownerName, setOwnerName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [ownerPin, setOwnerPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');

  // Step 3: Optional Staff
  const [waiterName, setWaiterName] = useState('');
  const [waiterPin, setWaiterPin] = useState('');
  const [kitchenName, setKitchenName] = useState('');
  const [kitchenPin, setKitchenPin] = useState('');

  const handleNextStep1 = () => {
    setError('');
    if (!restaurantName.trim()) {
      setError('Please enter your restaurant name.');
      return;
    }
    if (phone.replace(/\D/g, '').length < 10) {
      setError('Please enter a valid 10-digit restaurant phone number.');
      return;
    }
    setStep(2);
  };

  const handleNextStep2 = () => {
    setError('');
    if (!ownerName.trim()) {
      setError('Please enter the owner / admin name.');
      return;
    }
    if (ownerPin.length !== 4) {
      setError('Please set a 4-digit Admin PIN.');
      return;
    }
    if (ownerPin !== confirmPin) {
      setError('PINs do not match.');
      return;
    }
    setStep(3);
  };

  const handleFinish = () => {
    setError('');
    if (waiterName.trim() && waiterPin.length !== 4) {
      setError('Waiter PIN must be exactly 4 digits (or leave blank to add later).');
      return;
    }
    if (kitchenName.trim() && kitchenPin.length !== 4) {
      setError('Kitchen PIN must be exactly 4 digits (or leave blank to add later).');
      return;
    }
    unlockAudio();
    const owner = completeInitialSetup({
      restaurantName,
      tagline,
      address,
      phone: phone.replace(/\D/g, '').slice(-10),
      gstin,
      defaultGstPercent,
      tableCount: Math.max(0, Math.min(50, Number(tableCount) || 0)),
      ownerName,
      ownerPhone: ownerPhone.replace(/\D/g, '').slice(-10),
      ownerPin,
      waiterName,
      waiterPin,
      kitchenName,
      kitchenPin,
    });
    onComplete(owner);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-8 pt-safe pb-safe">
      <div className="w-full max-w-md mx-auto">
        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-orange-600 text-white shadow-lg shadow-orange-600/20 mb-3">
            <UtensilsCrossed className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Setup RasoiPOS
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Create your restaurant account from scratch
          </p>
        </div>

        {/* Stepper */}
        <div className="flex items-center justify-center gap-2 mb-5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="flex items-center gap-2">
              <div
                className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center transition ${
                  step === n
                    ? 'bg-orange-600 text-white shadow-sm'
                    : step > n
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-500'
                }`}
              >
                {step > n ? <CheckCircle2 className="w-4 h-4" /> : n}
              </div>
              {n < 3 && (
                <div className={`w-10 h-1 rounded-full ${step > n ? 'bg-emerald-500' : 'bg-slate-200'}`} />
              )}
            </div>
          ))}
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          {step === 1 && (
            <>
              <div className="flex items-center gap-2 text-slate-900 font-bold text-base">
                <Store className="w-5 h-5 text-orange-600" />
                Restaurant Details
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    Restaurant Name *
                  </label>
                  <input
                    type="text"
                    value={restaurantName}
                    onChange={(e) => setRestaurantName(e.target.value)}
                    placeholder="e.g. Royal Spice Kitchen"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    Tagline (Optional)
                  </label>
                  <input
                    type="text"
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    placeholder="e.g. Pure Veg Family Restaurant"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    Address (for Bills/WhatsApp)
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Shop no, Street, City"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">
                      Phone Number *
                    </label>
                    <input
                      type="tel"
                      maxLength={10}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="10-digit mobile"
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">
                      No. of Tables
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={tableCount}
                      onChange={(e) => setTableCount(e.target.value)}
                      placeholder="e.g. 10"
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 items-end">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">
                      GSTIN (Optional)
                    </label>
                    <input
                      type="text"
                      value={gstin}
                      onChange={(e) => setGstin(e.target.value.toUpperCase())}
                      placeholder="29ABCDE1234F1Z5"
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-xs uppercase focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">
                      Default GST
                    </label>
                    <div className="flex rounded-xl border border-slate-200 overflow-hidden h-[44px]">
                      {([0, 5] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setDefaultGstPercent(r)}
                          className={`flex-1 text-xs font-bold ${
                            defaultGstPercent === r
                              ? 'bg-orange-600 text-white'
                              : 'bg-slate-50 text-slate-600'
                          }`}
                        >
                          {r}%
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {error && <p className="text-xs font-semibold text-red-600">{error}</p>}

              <button
                onClick={handleNextStep1}
                className="w-full min-h-[48px] rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          )}

          {step === 2 && (
            <>
              <div className="flex items-center gap-2 text-slate-900 font-bold text-base">
                <ShieldCheck className="w-5 h-5 text-orange-600" />
                Owner / Admin Account
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    Owner Full Name *
                  </label>
                  <input
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    Owner Mobile (Optional)
                  </label>
                  <input
                    type="tel"
                    maxLength={10}
                    value={ownerPhone}
                    onChange={(e) => setOwnerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="10-digit mobile"
                    className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">
                      Set 4-Digit PIN *
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={ownerPin}
                      onChange={(e) => setOwnerPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="••••"
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-center font-mono text-lg tracking-widest focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">
                      Confirm PIN *
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={confirmPin}
                      onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="••••"
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-center font-mono text-lg tracking-widest focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                    />
                  </div>
                </div>
              </div>

              {error && <p className="text-xs font-semibold text-red-600">{error}</p>}

              <div className="flex gap-2">
                <button
                  onClick={() => setStep(1)}
                  className="min-h-[48px] px-4 rounded-xl border border-slate-200 text-slate-700 font-semibold text-sm flex items-center gap-1"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </button>
                <button
                  onClick={handleNextStep2}
                  className="flex-1 min-h-[48px] rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-sm flex items-center justify-center gap-2"
                >
                  Continue
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div>
                <div className="font-bold text-base text-slate-900">
                  Add Staff Logins (Optional)
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  You can skip this and add or edit staff anytime in Admin.
                </p>
              </div>

              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-blue-800">
                    <UserCheck className="w-4 h-4" /> Waiter / Captain
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={waiterName}
                      onChange={(e) => setWaiterName(e.target.value)}
                      placeholder="Name"
                      className="col-span-2 min-h-[42px] rounded-lg border border-blue-200 bg-white px-3 text-sm"
                    />
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={waiterPin}
                      onChange={(e) => setWaiterPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="PIN"
                      className="min-h-[42px] rounded-lg border border-blue-200 bg-white px-2 text-center font-mono text-sm"
                    />
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                    <ChefHat className="w-4 h-4" /> Kitchen Staff
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={kitchenName}
                      onChange={(e) => setKitchenName(e.target.value)}
                      placeholder="Name"
                      className="col-span-2 min-h-[42px] rounded-lg border border-emerald-200 bg-white px-3 text-sm"
                    />
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={kitchenPin}
                      onChange={(e) => setKitchenPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="PIN"
                      className="min-h-[42px] rounded-lg border border-emerald-200 bg-white px-2 text-center font-mono text-sm"
                    />
                  </div>
                </div>
              </div>

              {error && <p className="text-xs font-semibold text-red-600">{error}</p>}

              <div className="flex gap-2">
                <button
                  onClick={() => setStep(2)}
                  className="min-h-[48px] px-4 rounded-xl border border-slate-200 text-slate-700 font-semibold text-sm flex items-center gap-1"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </button>
                <button
                  onClick={handleFinish}
                  className="flex-1 min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Launch My Restaurant
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
