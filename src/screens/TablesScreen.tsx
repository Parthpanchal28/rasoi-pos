import { useEffect, useMemo, useState } from 'react';
import { Clock, Package, ReceiptText, Search, Users } from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { TableStatus } from '../types/pos';
import { formatElapsed, formatINR } from '../lib/utils';

interface TablesScreenProps {
  onOpenTablePos: (tableId: string) => void;
  onOpenTableBill: (orderId: string) => void;
  onStartTakeaway: () => void;
  onOpenTakeawayOrder: (orderId: string) => void;
}

const STATUS_STYLES: Record<
  TableStatus,
  { card: string; badge: string; label: string; dot: string }
> = {
  available: {
    card: 'bg-white border-slate-200 hover:border-emerald-400',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    label: 'Available',
    dot: 'bg-emerald-500',
  },
  occupied: {
    card: 'bg-amber-50/70 border-amber-300 hover:border-amber-500',
    badge: 'bg-amber-100 text-amber-800 border-amber-300',
    label: 'Running',
    dot: 'bg-amber-500',
  },
  billing: {
    card: 'bg-blue-50/80 border-blue-300 hover:border-blue-500',
    badge: 'bg-blue-100 text-blue-800 border-blue-300',
    label: 'Bill Req',
    dot: 'bg-blue-600',
  },
};

export function TablesScreen({
  onOpenTablePos,
  onOpenTableBill,
  onStartTakeaway,
  onOpenTakeawayOrder,
}: TablesScreenProps) {
  const { state, activeOrderForTable } = usePos();
  const [filter, setFilter] = useState<'all' | TableStatus>('all');
  const [search, setSearch] = useState('');
  const [, setTick] = useState(0);

  // Tick every 15s to keep elapsed timers fresh
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 15000);
    return () => window.clearInterval(id);
  }, []);

  const openTakeaways = useMemo(
    () => state.orders.filter((o) => o.order_type === 'takeaway' && o.status === 'open'),
    [state.orders]
  );

  const counts = useMemo(() => {
    const c = { all: state.tables.length, available: 0, occupied: 0, billing: 0 };
    for (const t of state.tables) c[t.status] += 1;
    return c;
  }, [state.tables]);

  const filteredTables = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.tables.filter((t) => {
      if (filter !== 'all' && t.status !== filter) return false;
      if (q && !t.label.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [state.tables, filter, search]);

  return (
    <div className="space-y-4 pb-24">
      {/* Quick Takeaway / Parcel Banner */}
      <button
        onClick={onStartTakeaway}
        className="w-full min-h-[54px] bg-orange-600 hover:bg-orange-700 active:scale-[0.99] text-white rounded-2xl px-4 py-3 flex items-center justify-between shadow-md shadow-orange-600/20 transition"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
            <Package className="w-5 h-5" />
          </div>
          <div className="text-left">
            <div className="text-sm font-bold leading-tight">New Takeaway / Parcel</div>
            <div className="text-[11px] text-orange-100">Fast counter order & direct KOT</div>
          </div>
        </div>
        <span className="text-xs font-semibold bg-white/20 px-3 py-1.5 rounded-full">
          + Start
        </span>
      </button>

      {/* Open Takeaway Orders (if any) */}
      {openTakeaways.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Active Takeaways ({openTakeaways.length})
            </h2>
          </div>
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {openTakeaways.map((ord) => (
              <button
                key={ord.id}
                onClick={() => onOpenTakeawayOrder(ord.id)}
                className="shrink-0 min-w-[160px] text-left bg-white border border-amber-300 rounded-xl p-3 shadow-sm hover:border-amber-500"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">Parcel #{ord.order_number}</span>
                  <span className="text-[10px] font-semibold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                    Open
                  </span>
                </div>
                <div className="mt-1.5 text-sm font-bold text-slate-900 tabular-nums">
                  {formatINR(ord.total)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {formatElapsed(ord.created_at)}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search + Filter Pills */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search table (e.g. T4, T12)..."
            className="w-full min-h-[44px] bg-white border border-slate-200 rounded-xl pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { id: 'all', label: `All (${counts.all})` },
              { id: 'available', label: `Available (${counts.available})` },
              { id: 'occupied', label: `Running (${counts.occupied})` },
              { id: 'billing', label: `Bill Req (${counts.billing})` },
            ] as const
          ).map((pill) => {
            const active = filter === pill.id;
            return (
              <button
                key={pill.id}
                onClick={() => setFilter(pill.id)}
                className={`shrink-0 min-h-[38px] px-3.5 rounded-full text-xs font-semibold border transition ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tables Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {filteredTables.map((table) => {
          const style = STATUS_STYLES[table.status];
          const order = activeOrderForTable(table.id);
          return (
            <div
              key={table.id}
              onClick={() => {
                if (table.status === 'billing' && order) {
                  onOpenTableBill(order.id);
                } else {
                  onOpenTablePos(table.id);
                }
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  if (table.status === 'billing' && order) {
                    onOpenTableBill(order.id);
                  } else {
                    onOpenTablePos(table.id);
                  }
                }
              }}
              className={`rounded-2xl border-2 p-3.5 flex flex-col justify-between min-h-[126px] cursor-pointer active:scale-[0.98] transition shadow-sm ${style.card}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xl font-extrabold tracking-tight text-slate-900">
                    {table.label}
                  </span>
                  <div className="flex items-center gap-1 text-[11px] text-slate-500 mt-0.5">
                    <Users className="w-3 h-3" /> {table.seats} seats
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${style.badge}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                  {style.label}
                </span>
              </div>

              {order ? (
                <div className="mt-3 pt-2.5 border-t border-slate-900/10 flex items-end justify-between gap-2">
                  <div>
                    <div className="text-base font-extrabold text-slate-900 tabular-nums leading-none">
                      {formatINR(order.total)}
                    </div>
                    <div className="flex items-center gap-1 text-[11px] font-medium text-slate-600 mt-1 tabular-nums">
                      <Clock className="w-3 h-3" /> {formatElapsed(order.created_at)}
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenTableBill(order.id);
                    }}
                    className="w-9 h-9 rounded-lg bg-white/90 border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-white shadow-sm"
                    title="View / Generate Bill"
                    aria-label={`Bill for ${table.label}`}
                  >
                    <ReceiptText className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="mt-3 pt-2.5 border-t border-slate-100 text-xs font-medium text-slate-400">
                  Tap to start order
                </div>
              )}
            </div>
          );
        })}
      </div>

      {filteredTables.length === 0 && (
        <div className="text-center py-12 bg-white rounded-2xl border border-slate-200">
          <p className="text-sm font-medium text-slate-500">No tables match your filter.</p>
        </div>
      )}
    </div>
  );
}
