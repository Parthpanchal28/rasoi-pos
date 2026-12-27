import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Crown,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  ShieldAlert,
  Users,
  XCircle,
} from 'lucide-react';
import { formatShortDate, uid } from '../lib/utils';

export type PlanTier = 'monthly' | 'yearly';
export type AccountStatus = 'pending' | 'active' | 'suspended' | 'rejected';

export interface RestaurantTenant {
  id: string;
  name: string;
  ownerName: string;
  ownerPhone: string;
  ownerPin: string;
  plan: PlanTier;
  status: AccountStatus;
  maxUsers: number; // default 3 (1 owner + 2 staff)
  currentUsers: number;
  createdAt: string;
  expiresAt: string | null;
}

export const TENANTS_STORAGE_KEY = 'rasoi_pos_tenants_v1';

export function loadTenants(): RestaurantTenant[] {
  try {
    const raw = localStorage.getItem(TENANTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTenants(tenants: RestaurantTenant[]) {
  try {
    localStorage.setItem(TENANTS_STORAGE_KEY, JSON.stringify(tenants));
  } catch {
    // Ignore storage error
  }
}

export function createPendingTenantRequest(params: {
  name: string;
  ownerName: string;
  ownerPhone: string;
  ownerPin: string;
  plan: PlanTier;
}): RestaurantTenant {
  const existing = loadTenants();
  const created: RestaurantTenant = {
    id: uid('rest'),
    name: params.name.trim(),
    ownerName: params.ownerName.trim(),
    ownerPhone: params.ownerPhone.replace(/\D/g, '').slice(-10),
    ownerPin: params.ownerPin.trim(),
    plan: params.plan,
    status: 'pending',
    maxUsers: 3, // Default: 1 Owner + 2 Staff (Waiter / Kitchen)
    currentUsers: 1,
    createdAt: new Date().toISOString(),
    expiresAt: null,
  };
  saveTenants([created, ...existing]);
  return created;
}

interface SuperAdminScreenProps {
  onBack: () => void;
}

export function SuperAdminScreen({ onBack }: SuperAdminScreenProps) {
  const [tenants, setTenants] = useState<RestaurantTenant[]>(loadTenants);
  const [tab, setTab] = useState<'pending' | 'active' | 'all'>('pending');

  useEffect(() => {
    saveTenants(tenants);
  }, [tenants]);

  const pendingList = tenants.filter((t) => t.status === 'pending');
  const activeList = tenants.filter((t) => t.status === 'active');

  const approveTenant = (id: string) => {
    setTenants((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const days = t.plan === 'yearly' ? 365 : 30;
        const expiresAt = new Date(Date.now() + days * 86400 * 1000).toISOString();
        return { ...t, status: 'active', expiresAt };
      })
    );
  };

  const rejectTenant = (id: string) => {
    setTenants((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: 'rejected' } : t))
    );
  };

  const toggleSuspend = (id: string) => {
    setTenants((prev) =>
      prev.map((t) =>
        t.id === id
          ? { ...t, status: t.status === 'suspended' ? 'active' : 'suspended' }
          : t
      )
    );
  };

  const addExtraUserSlot = (id: string) => {
    setTenants((prev) =>
      prev.map((t) => (t.id === id ? { ...t, maxUsers: t.maxUsers + 1 } : t))
    );
  };

  const renewTenant = (id: string, days: number) => {
    setTenants((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const base =
          t.expiresAt && new Date(t.expiresAt).getTime() > Date.now()
            ? new Date(t.expiresAt).getTime()
            : Date.now();
        return {
          ...t,
          status: 'active',
          expiresAt: new Date(base + days * 86400 * 1000).toISOString(),
        };
      })
    );
  };

  const visible =
    tab === 'pending' ? pendingList : tab === 'active' ? activeList : tenants;

  return (
    <div className="min-h-screen bg-slate-50 pt-safe pb-safe px-4 py-5">
      <div className="max-w-lg mx-auto space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={onBack}
            className="min-h-[42px] px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <div className="text-right">
            <div className="text-sm font-extrabold text-slate-900 flex items-center justify-end gap-1.5">
              <Crown className="w-4 h-4 text-orange-600" />
              Developer Portal
            </div>
            <div className="text-[11px] text-slate-500">Approve &amp; Manage Restaurants</div>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-3 gap-2">
          <div className="bg-white rounded-2xl border border-amber-200 p-3 text-center">
            <div className="text-xl font-extrabold text-amber-600">{pendingList.length}</div>
            <div className="text-[10px] font-bold text-slate-500 uppercase">Pending</div>
          </div>
          <div className="bg-white rounded-2xl border border-emerald-200 p-3 text-center">
            <div className="text-xl font-extrabold text-emerald-600">{activeList.length}</div>
            <div className="text-[10px] font-bold text-slate-500 uppercase">Active</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-3 text-center">
            <div className="text-xl font-extrabold text-slate-900">{tenants.length}</div>
            <div className="text-[10px] font-bold text-slate-500 uppercase">Total</div>
          </div>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-1.5 bg-slate-200/70 p-1 rounded-2xl">
          {(
            [
              { id: 'pending', label: `Pending (${pendingList.length})` },
              { id: 'active', label: `Active (${activeList.length})` },
              { id: 'all', label: `All (${tenants.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`min-h-[40px] rounded-xl text-xs font-bold transition ${
                tab === item.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* List */}
        <div className="space-y-3">
          {visible.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
              <ShieldAlert className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-700">No restaurants here</p>
              <p className="text-xs text-slate-500 mt-1">
                New signup requests will appear here for your approval.
              </p>
            </div>
          ) : (
            visible.map((t) => (
              <div
                key={t.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-slate-900 text-base">{t.name}</div>
                    <div className="text-xs text-slate-600">
                      Owner: <strong>{t.ownerName}</strong> • +91 {t.ownerPhone}
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                      t.status === 'active'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : t.status === 'pending'
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-red-50 text-red-700 border-red-200'
                    }`}
                  >
                    {t.status}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2 text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1 bg-slate-100 px-2 py-1 rounded-lg font-semibold">
                    <Crown className="w-3 h-3 text-orange-600" />
                    Plan: {t.plan.toUpperCase()}
                  </span>
                  <span className="inline-flex items-center gap-1 bg-slate-100 px-2 py-1 rounded-lg font-semibold">
                    <Users className="w-3 h-3 text-blue-600" />
                    Users: {t.currentUsers} / {t.maxUsers}
                  </span>
                  <span className="inline-flex items-center gap-1 bg-slate-100 px-2 py-1 rounded-lg font-semibold">
                    <Clock className="w-3 h-3 text-slate-500" />
                    {t.expiresAt ? `Expires ${formatShortDate(t.expiresAt)}` : 'Not activated'}
                  </span>
                </div>

                {t.status === 'pending' && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      onClick={() => approveTenant(t.id)}
                      className="min-h-[42px] rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Approve &amp; Activate
                    </button>
                    <button
                      onClick={() => rejectTenant(t.id)}
                      className="min-h-[42px] rounded-xl border border-red-200 text-red-600 text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" /> Reject
                    </button>
                  </div>
                )}

                {t.status !== 'pending' && (
                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    <button
                      onClick={() => addExtraUserSlot(t.id)}
                      className="min-h-[38px] rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-bold flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> +1 User
                    </button>
                    <button
                      onClick={() => renewTenant(t.id, t.plan === 'yearly' ? 365 : 30)}
                      className="min-h-[38px] rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold flex items-center justify-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" /> Renew
                    </button>
                    <button
                      onClick={() => toggleSuspend(t.id)}
                      className="min-h-[38px] rounded-lg bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-bold flex items-center justify-center gap-1"
                    >
                      {t.status === 'suspended' ? (
                        <>
                          <PlayCircle className="w-3.5 h-3.5 text-emerald-600" /> Activate
                        </>
                      ) : (
                        <>
                          <PauseCircle className="w-3.5 h-3.5 text-amber-600" /> Suspend
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
