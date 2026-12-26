import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  MessageSquarePlus,
  Minus,
  Plus,
  ReceiptText,
  Search,
  Send,
  X,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { CartItem, MenuItem, OrderType } from '../types/pos';
import { formatINR } from '../lib/utils';
import { VegDot } from '../components/VegDot';

const QUICK_NOTES = ['Less spicy', 'Jain', 'Extra butter', 'No onion/garlic', 'Well done', 'Parcel'];

interface PosOrderScreenProps {
  orderType: OrderType;
  tableId: string | null;
  existingOrderId: string | null;
  staffName: string;
  onBack: () => void;
  onGoToBill: (orderId: string) => void;
  onKotSent: () => void;
}

export function PosOrderScreen({
  orderType,
  tableId,
  existingOrderId,
  staffName,
  onBack,
  onGoToBill,
  onKotSent,
}: PosOrderScreenProps) {
  const { state, sendKot, kotsForOrder } = usePos();
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [cart, setCart] = useState<Record<string, CartItem>>({});
  const [noteTarget, setNoteTarget] = useState<MenuItem | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const table = tableId ? state.tables.find((t) => t.id === tableId) : null;
  const existingOrder = existingOrderId
    ? state.orders.find((o) => o.id === existingOrderId)
    : table?.active_order_id
      ? state.orders.find((o) => o.id === table.active_order_id && o.status === 'open')
      : undefined;

  const existingKots = existingOrder
    ? kotsForOrder(existingOrder.id).filter((k) => k.status !== 'cancelled')
    : [];

  const tableLabel =
    orderType === 'takeaway' ? 'Takeaway' : table?.label ?? existingOrder?.table_label ?? 'Table';

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.menuItems.filter((item) => {
      if (selectedCat !== 'all' && item.category_id !== selectedCat) return false;
      if (vegOnly && !item.is_veg) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [state.menuItems, selectedCat, vegOnly, search]);

  const updateQty = (item: MenuItem, delta: number) => {
    if (!item.is_available && delta > 0) return;
    setCart((prev) => {
      const current = prev[item.id];
      const nextQty = (current?.quantity ?? 0) + delta;
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      }
      return {
        ...prev,
        [item.id]: {
          menu_item_id: item.id,
          item_name: item.name,
          price: item.price,
          quantity: nextQty,
          notes: current?.notes ?? '',
          is_veg: item.is_veg,
        },
      };
    });
  };

  const openNoteModal = (item: MenuItem) => {
    setNoteTarget(item);
    setNoteDraft(cart[item.id]?.notes ?? '');
  };

  const saveNote = () => {
    if (!noteTarget) return;
    setCart((prev) => {
      const existing = prev[noteTarget.id];
      if (!existing) {
        return {
          ...prev,
          [noteTarget.id]: {
            menu_item_id: noteTarget.id,
            item_name: noteTarget.name,
            price: noteTarget.price,
            quantity: 1,
            notes: noteDraft.trim(),
            is_veg: noteTarget.is_veg,
          },
        };
      }
      return {
        ...prev,
        [noteTarget.id]: { ...existing, notes: noteDraft.trim() },
      };
    });
    setNoteTarget(null);
  };

  const toggleQuickNote = (chip: string) => {
    setNoteDraft((prev) => {
      const parts = prev
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (parts.includes(chip)) {
        return parts.filter((p) => p !== chip).join(', ');
      }
      return [...parts, chip].join(', ');
    });
  };

  const cartItems = Object.values(cart);
  const cartCount = cartItems.reduce((sum, it) => sum + it.quantity, 0);
  const cartSubtotal = cartItems.reduce((sum, it) => sum + it.price * it.quantity, 0);

  const handleSendKot = () => {
    if (cartItems.length === 0) return;
    sendKot({
      orderType,
      tableId: orderType === 'takeaway' ? null : tableId,
      tableLabel,
      existingOrderId: existingOrder?.id ?? null,
      items: cartItems,
      createdBy: staffName,
    });
    setCart({});
    onKotSent();
  };

  return (
    <div className="pb-40">
      {/* Top Order Context Bar */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={onBack}
            className="w-11 h-11 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-50 shrink-0"
            aria-label="Back to tables"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 truncate">
                {orderType === 'takeaway' ? 'Takeaway / Parcel' : `Table ${tableLabel}`}
              </h2>
              {existingOrder && (
                <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full shrink-0">
                  Adding KOT #{existingKots.length + 1}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              {existingOrder
                ? `Running Bill: ${formatINR(existingOrder.total)} (${existingKots.length} KOT sent)`
                : 'New order — select items below'}
            </p>
          </div>
        </div>

        {existingOrder && (
          <button
            onClick={() => onGoToBill(existingOrder.id)}
            className="min-h-[44px] px-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 text-xs font-bold flex items-center gap-1.5 shrink-0 hover:bg-blue-100"
          >
            <ReceiptText className="w-4 h-4" />
            Bill
          </button>
        )}
      </div>

      {/* Search + Veg Filter */}
      <div className="flex items-center gap-2 mb-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dishes (e.g. Paneer, Naan)..."
            className="w-full min-h-[44px] bg-white border border-slate-200 rounded-xl pl-10 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <button
          onClick={() => setVegOnly((v) => !v)}
          className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 shrink-0 transition ${
            vegOnly
              ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
              : 'bg-white border-slate-200 text-slate-600'
          }`}
        >
          <VegDot isVeg={true} />
          Veg
        </button>
      </div>

      {/* Category Pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2 mb-2">
        <button
          onClick={() => setSelectedCat('all')}
          className={`shrink-0 min-h-[38px] px-4 rounded-full text-xs font-semibold border transition ${
            selectedCat === 'all'
              ? 'bg-orange-600 text-white border-orange-600'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          All ({state.menuItems.length})
        </button>
        {state.categories.map((cat) => {
          const active = selectedCat === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setSelectedCat(cat.id)}
              className={`shrink-0 min-h-[38px] px-4 rounded-full text-xs font-semibold border transition ${
                active
                  ? 'bg-orange-600 text-white border-orange-600'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {cat.name}
            </button>
          );
        })}
      </div>

      {/* Menu Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {filteredItems.map((item) => {
          const entry = cart[item.id];
          const qty = entry?.quantity ?? 0;
          const outOfStock = !item.is_available;

          return (
            <div
              key={item.id}
              className={`bg-white rounded-2xl border p-3.5 transition ${
                outOfStock
                  ? 'border-slate-200 bg-slate-50/70 opacity-75'
                  : qty > 0
                    ? 'border-orange-400 ring-1 ring-orange-200 shadow-sm'
                    : 'border-slate-200 shadow-sm'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <VegDot isVeg={item.is_veg} />
                    <h3 className="font-semibold text-sm text-slate-900 leading-snug">
                      {item.name}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="text-sm font-bold text-slate-900 tabular-nums">
                      {formatINR(item.price)}
                    </span>
                    {outOfStock && (
                      <span className="text-[10px] font-bold uppercase tracking-wide bg-red-100 text-red-700 px-2 py-0.5 rounded-full">
                        86 / Out of Stock
                      </span>
                    )}
                  </div>
                </div>

                {/* Quantity Stepper */}
                <div className="flex items-center shrink-0">
                  {outOfStock ? (
                    <span className="text-[11px] font-semibold text-slate-400 px-2">
                      Unavailable
                    </span>
                  ) : qty === 0 ? (
                    <button
                      onClick={() => updateQty(item, 1)}
                      className="min-h-[44px] min-w-[76px] px-3 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 font-bold text-sm flex items-center justify-center gap-1 active:scale-95 transition"
                    >
                      <Plus className="w-4 h-4" />
                      Add
                    </button>
                  ) : (
                    <div className="flex items-center rounded-xl border border-orange-500 bg-orange-50 overflow-hidden">
                      <button
                        onClick={() => updateQty(item, -1)}
                        className="w-11 h-11 flex items-center justify-center text-orange-700 hover:bg-orange-100 active:bg-orange-200"
                        aria-label={`Decrease ${item.name}`}
                      >
                        <Minus className="w-4 h-4 stroke-[2.5]" />
                      </button>
                      <span className="w-7 text-center text-sm font-extrabold text-orange-900 tabular-nums">
                        {qty}
                      </span>
                      <button
                        onClick={() => updateQty(item, 1)}
                        className="w-11 h-11 flex items-center justify-center text-orange-700 hover:bg-orange-100 active:bg-orange-200"
                        aria-label={`Increase ${item.name}`}
                      >
                        <Plus className="w-4 h-4 stroke-[2.5]" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Note Row (shown when added to cart) */}
              {qty > 0 && (
                <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    onClick={() => openNoteModal(item)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-orange-700 min-h-[32px]"
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                    {entry?.notes ? (
                      <span className="text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md font-semibold">
                        {entry.notes}
                      </span>
                    ) : (
                      <span>Add kitchen note (Jain / Less spicy)</span>
                    )}
                  </button>
                  <span className="text-xs font-bold text-slate-700 tabular-nums">
                    {formatINR(item.price * qty)}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {filteredItems.length === 0 && (
        <div className="text-center py-12 bg-white rounded-2xl border border-slate-200 mt-2">
          <p className="text-sm font-medium text-slate-500">No dishes found.</p>
        </div>
      )}

      {/* Sticky Send KOT Bar */}
      {cartCount > 0 && (
        <div className="fixed bottom-[64px] inset-x-0 z-30 px-3 pb-2 pointer-events-none">
          <div className="max-w-3xl mx-auto pointer-events-auto animate-slide-up">
            <button
              onClick={handleSendKot}
              className="w-full min-h-[58px] bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white rounded-2xl px-4 py-3 flex items-center justify-between shadow-xl shadow-slate-900/25 transition"
            >
              <div className="text-left">
                <div className="text-xs font-medium text-slate-300">
                  {cartCount} {cartCount === 1 ? 'item' : 'items'} • {tableLabel}
                </div>
                <div className="text-base font-extrabold tabular-nums">
                  {formatINR(cartSubtotal)}
                </div>
              </div>
              <div className="flex items-center gap-2 bg-orange-600 px-4 py-2.5 rounded-xl font-bold text-sm">
                <Send className="w-4 h-4" />
                Send to Kitchen (KOT)
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Item Notes Modal */}
      {noteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          onClick={() => setNoteTarget(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl p-5 shadow-2xl animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-bold text-slate-900">Kitchen Note</h3>
                <p className="text-xs text-slate-500">{noteTarget.name}</p>
              </div>
              <button
                onClick={() => setNoteTarget(null)}
                className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2 mb-3">
              {QUICK_NOTES.map((chip) => {
                const selected = noteDraft.toLowerCase().includes(chip.toLowerCase());
                return (
                  <button
                    key={chip}
                    onClick={() => toggleQuickNote(chip)}
                    className={`min-h-[38px] px-3 rounded-full text-xs font-semibold border transition ${
                      selected
                        ? 'bg-amber-100 border-amber-500 text-amber-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Custom instruction for chef..."
              className="w-full min-h-[44px] border border-slate-200 rounded-xl px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
            />

            <div className="flex gap-2 mt-4">
              <button
                onClick={() => setNoteDraft('')}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-sm font-medium text-slate-600"
              >
                Clear
              </button>
              <button
                onClick={saveNote}
                className="flex-1 min-h-[44px] rounded-xl bg-orange-600 text-white text-sm font-bold hover:bg-orange-700"
              >
                Save Note
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
