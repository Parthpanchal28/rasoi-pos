import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Check,
  CheckCheck,
  Clock,
  Flame,
  Search,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { Kot, KotStatus } from '../types/pos';
import { formatElapsed, getElapsedMinutes, unlockAudio } from '../lib/utils';
import { VegDot } from '../components/VegDot';

const CANCEL_REASONS = [
  'Guest changed mind',
  'Item out of stock (86)',
  'Duplicate entry',
  'Wrong table entered',
];

export function KitchenDisplayScreen() {
  const {
    state,
    advanceKotStatus,
    toggleKotItemDone,
    cancelKot,
    toggleMenuItemAvailability,
    updateSettings,
  } = usePos();

  const [statusFilter, setStatusFilter] = useState<'active' | 'pending' | 'preparing' | 'ready'>('active');
  const [showStockSheet, setShowStockSheet] = useState(false);
  const [stockSearch, setStockSearch] = useState('');
  const [cancelTarget, setCancelTarget] = useState<Kot | null>(null);
  const [cancelReason, setCancelReason] = useState(CANCEL_REASONS[0]);
  const [, setTick] = useState(0);

  // Live timer tick every second
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const orderMap = useMemo(
    () => new Map(state.orders.map((o) => [o.id, o])),
    [state.orders]
  );

  // FIFO: oldest first
  const visibleKots = useMemo(() => {
    return state.kots
      .filter((k) => {
        if (k.status === 'cancelled') return false;
        if (statusFilter === 'active') return k.status === 'pending' || k.status === 'preparing';
        return k.status === statusFilter;
      })
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  }, [state.kots, statusFilter]);

  const counts = useMemo(() => {
    const c = { pending: 0, preparing: 0, ready: 0 };
    for (const k of state.kots) {
      if (k.status === 'pending' || k.status === 'preparing' || k.status === 'ready') {
        c[k.status] += 1;
      }
    }
    return c;
  }, [state.kots]);

  const outOfStockCount = useMemo(
    () => state.menuItems.filter((m) => !m.is_available).length,
    [state.menuItems]
  );

  const filteredStockItems = useMemo(() => {
    const q = stockSearch.trim().toLowerCase();
    return state.menuItems.filter((m) => !q || m.name.toLowerCase().includes(q));
  }, [state.menuItems, stockSearch]);

  const handleToggleSound = () => {
    const next = !state.settings.soundAlertsEnabled;
    if (next) unlockAudio();
    updateSettings({ soundAlertsEnabled: next });
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Kitchen Controls Bar */}
      <div className="flex items-center gap-2">
        <button
          onClick={handleToggleSound}
          className={`flex-1 min-h-[44px] px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition ${
            state.settings.soundAlertsEnabled
              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
              : 'bg-white border-slate-200 text-slate-600'
          }`}
        >
          {state.settings.soundAlertsEnabled ? (
            <Volume2 className="w-4 h-4" />
          ) : (
            <VolumeX className="w-4 h-4" />
          )}
          Sound Alert: {state.settings.soundAlertsEnabled ? 'ON' : 'OFF'}
        </button>

        <button
          onClick={() => setShowStockSheet(true)}
          className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition shrink-0 ${
            outOfStockCount > 0
              ? 'bg-red-50 border-red-300 text-red-700'
              : 'bg-white border-slate-200 text-slate-700'
          }`}
        >
          <Ban className="w-4 h-4" />
          86 Stock {outOfStockCount > 0 ? `(${outOfStockCount})` : ''}
        </button>
      </div>

      {/* Status Filter Pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {(
          [
            { id: 'active', label: `Active (${counts.pending + counts.preparing})` },
            { id: 'pending', label: `Pending (${counts.pending})` },
            { id: 'preparing', label: `Preparing (${counts.preparing})` },
            { id: 'ready', label: `Ready (${counts.ready})` },
          ] as const
        ).map((pill) => (
          <button
            key={pill.id}
            onClick={() => setStatusFilter(pill.id)}
            className={`shrink-0 min-h-[38px] px-3.5 rounded-full text-xs font-semibold border transition ${
              statusFilter === pill.id
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {/* Ticket Grid (FIFO oldest first) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {visibleKots.map((kot) => {
          const order = orderMap.get(kot.order_id);
          const mins = getElapsedMinutes(kot.created_at);
          const isUrgent = kot.status !== 'ready' && mins >= 15;
          const isWarning = kot.status !== 'ready' && mins >= 10 && mins < 15;
          const allDone = kot.items.length > 0 && kot.items.every((i) => i.is_done);

          const headerColor =
            kot.status === 'ready'
              ? 'bg-emerald-600 text-white'
              : isUrgent
                ? 'bg-red-600 text-white'
                : kot.status === 'preparing'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-900 text-white';

          const nextStatus: KotStatus | null =
            kot.status === 'pending'
              ? 'preparing'
              : kot.status === 'preparing'
                ? 'ready'
                : null;

          return (
            <div
              key={kot.id}
              className={`bg-white rounded-2xl border-2 overflow-hidden shadow-sm flex flex-col ${
                isUrgent
                  ? 'border-red-500 animate-pulse-ring'
                  : kot.status === 'ready'
                    ? 'border-emerald-300'
                    : isWarning
                      ? 'border-amber-400'
                      : 'border-slate-200'
              }`}
            >
              {/* Ticket Header */}
              <div className={`px-4 py-3 flex items-center justify-between gap-2 ${headerColor}`}>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-extrabold tracking-tight">
                      {order?.order_type === 'takeaway'
                        ? `PARCEL #${order.order_number}`
                        : `TABLE ${order?.table_label ?? '—'}`}
                    </span>
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-black/20">
                      KOT #{kot.kot_number}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="flex items-center gap-1 text-sm font-extrabold tabular-nums">
                    {isUrgent ? <AlertTriangle className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                    {formatElapsed(kot.created_at)}
                  </div>
                  {isUrgent && (
                    <div className="text-[10px] font-bold uppercase tracking-wider opacity-90">
                      Over 15m!
                    </div>
                  )}
                </div>
              </div>

              {/* Ticket Items (No pricing clutter!) */}
              <div className="p-3.5 space-y-2 flex-1">
                {kot.items.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => toggleKotItemDone(kot.id, item.id)}
                    className={`w-full text-left rounded-xl p-2.5 border transition flex items-start gap-3 min-h-[48px] ${
                      item.is_done
                        ? 'bg-emerald-50/70 border-emerald-200 opacity-65'
                        : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <span
                      className={`mt-0.5 w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border ${
                        item.is_done
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white border-slate-300 text-transparent'
                      }`}
                    >
                      <Check className="w-4 h-4 stroke-[3]" />
                    </span>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-lg font-extrabold tabular-nums leading-none ${
                            item.is_done ? 'line-through text-slate-500' : 'text-orange-600'
                          }`}
                        >
                          {item.quantity}×
                        </span>
                        <VegDot isVeg={item.is_veg} />
                        <span
                          className={`text-sm font-bold leading-snug ${
                            item.is_done ? 'line-through text-slate-500' : 'text-slate-900'
                          }`}
                        >
                          {item.item_name}
                        </span>
                      </div>
                      {item.notes && (
                        <div className="mt-1.5 inline-flex items-center gap-1 bg-amber-100 border border-amber-300 text-amber-900 text-xs font-extrabold px-2 py-0.5 rounded-md">
                          ★ {item.notes}
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>

              {/* Ticket Actions */}
              <div className="px-3.5 pb-3.5 flex items-center gap-2">
                {kot.status !== 'ready' && (
                  <button
                    onClick={() => {
                      setCancelTarget(kot);
                      setCancelReason(CANCEL_REASONS[0]);
                    }}
                    className="min-h-[46px] px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition"
                    title="Cancel KOT"
                  >
                    Cancel
                  </button>
                )}

                {nextStatus === 'preparing' && (
                  <button
                    onClick={() => advanceKotStatus(kot.id, 'preparing')}
                    className="flex-1 min-h-[46px] rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                  >
                    <Flame className="w-4 h-4" />
                    Start Preparing
                  </button>
                )}

                {nextStatus === 'ready' && (
                  <button
                    onClick={() => advanceKotStatus(kot.id, 'ready')}
                    className={`flex-1 min-h-[46px] rounded-xl font-extrabold text-sm flex items-center justify-center gap-1.5 active:scale-[0.98] transition ${
                      allDone
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-emerald-500 hover:bg-emerald-600 text-white'
                    }`}
                  >
                    <CheckCheck className="w-4 h-4" />
                    Mark Ready
                  </button>
                )}

                {kot.status === 'ready' && (
                  <div className="flex-1 min-h-[44px] rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-xs flex items-center justify-center gap-1.5">
                    <CheckCheck className="w-4 h-4" />
                    Ready for Pickup
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {visibleKots.length === 0 && (
        <div className="text-center py-14 bg-white rounded-2xl border border-slate-200">
          <p className="text-base font-bold text-slate-700">All caught up! 👨‍🍳</p>
          <p className="text-xs text-slate-500 mt-1">No tickets in this queue right now.</p>
        </div>
      )}

      {/* 86 / Out of Stock Quick Sheet */}
      {showStockSheet && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowStockSheet(false)}
        >
          <div
            className="w-full max-w-lg max-h-[82vh] bg-white rounded-t-3xl sm:rounded-2xl p-5 flex flex-col shadow-2xl animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-bold text-slate-900">Quick 86 / Stock Switch</h3>
                <p className="text-xs text-slate-500">Tap to disable items instantly on waiter phones</p>
              </div>
              <button
                onClick={() => setShowStockSheet(false)}
                className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative mb-3">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={stockSearch}
                onChange={(e) => setStockSearch(e.target.value)}
                placeholder="Search dish..."
                className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30"
              />
            </div>

            <div className="overflow-y-auto space-y-2 flex-1 pr-1">
              {filteredStockItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-white"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <VegDot isVeg={item.is_veg} />
                    <span className={`text-sm font-semibold truncate ${item.is_available ? 'text-slate-900' : 'text-red-700 line-through'}`}>
                      {item.name}
                    </span>
                  </div>
                  <button
                    onClick={() => toggleMenuItemAvailability(item.id)}
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-bold border shrink-0 transition ${
                      item.is_available
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                        : 'bg-red-600 border-red-600 text-white'
                    }`}
                  >
                    {item.is_available ? 'In Stock' : '86 / Out'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Cancel KOT Reason Modal */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setCancelTarget(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl p-5 shadow-2xl animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-bold text-slate-900">Cancel KOT #{cancelTarget.kot_number}?</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              This will deduct the items from the bill and log the reason for Admin review.
            </p>
            <div className="space-y-2 mt-3">
              {CANCEL_REASONS.map((r) => (
                <button
                  key={r}
                  onClick={() => setCancelReason(r)}
                  className={`w-full text-left min-h-[42px] px-3 rounded-xl border text-xs font-semibold ${
                    cancelReason === r
                      ? 'bg-red-50 border-red-400 text-red-800'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="flex gap-2 mt-4">
              <button
                onClick={() => setCancelTarget(null)}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
              >
                Keep
              </button>
              <button
                onClick={() => {
                  cancelKot(cancelTarget.id, cancelReason);
                  setCancelTarget(null);
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-red-600 text-white text-sm font-bold hover:bg-red-700"
              >
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
