import { useMemo, useState } from 'react';
import {
  BarChart3,
  Building2,
  Camera,
  MessageCircle,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Trash2,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { MenuItem } from '../types/pos';
import { formatINR, formatShortDate, formatTime, isToday } from '../lib/utils';
import { VegDot } from '../components/VegDot';
import { MenuScannerModal } from '../components/MenuScannerModal';
import { CorporateScreen } from './CorporateScreen';

type AdminTab = 'reports' | 'menu' | 'crm' | 'corporate' | 'settings';

export function AdminScreen() {
  const {
    state,
    isLiveSupabase,
    toggleMenuItemAvailability,
    addMenuItem,
    updateMenuItem,
    deleteMenuItem,
    addCategory,
    addTable,
    deleteTable,
    addStaffProfile,
    deleteStaffProfile,
    updateSettings,
    updateProfilePin,
    resetDemoData,
  } = usePos();

  const [tab, setTab] = useState<AdminTab>('menu');
  const [menuSearch, setMenuSearch] = useState('');
  const [showScanner, setShowScanner] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [crmSearch, setCrmSearch] = useState('');
  const [newTableLabel, setNewTableLabel] = useState('');
  const [newTableSeats, setNewTableSeats] = useState('4');
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffPhone, setNewStaffPhone] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<'waiter' | 'kitchen' | 'admin'>('waiter');
  const [newStaffPin, setNewStaffPin] = useState('');

  // Menu Item Modal
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [showItemModal, setShowItemModal] = useState(false);
  const [itemName, setItemName] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [itemCatId, setItemCatId] = useState(state.categories[0]?.id ?? '');
  const [itemIsVeg, setItemIsVeg] = useState(true);

  const openAddItem = () => {
    setEditingItem(null);
    setItemName('');
    setItemPrice('');
    setItemCatId(state.categories[0]?.id ?? '');
    setItemIsVeg(true);
    setShowItemModal(true);
  };

  const openEditItem = (item: MenuItem) => {
    setEditingItem(item);
    setItemName(item.name);
    setItemPrice(String(item.price));
    setItemCatId(item.category_id);
    setItemIsVeg(item.is_veg);
    setShowItemModal(true);
  };

  const handleSaveItem = () => {
    const cleanName = itemName.trim();
    const price = Number(itemPrice);
    if (!cleanName || Number.isNaN(price) || price <= 0) return;

    let targetCatId = itemCatId || state.categories[0]?.id || '';
    if (!targetCatId && !editingItem) {
      addCategory('General');
      targetCatId = '';
    }

    if (editingItem) {
      updateMenuItem(editingItem.id, {
        name: cleanName,
        price,
        category_id: targetCatId,
        is_veg: itemIsVeg,
      });
    } else {
      addMenuItem({
        name: cleanName,
        price,
        category_id: targetCatId,
        is_veg: itemIsVeg,
        is_available: true,
      });
    }
    setShowItemModal(false);
  };

  // Day-End Summary Metrics
  const report = useMemo(() => {
    const paidToday = state.orders.filter(
      (o) => o.status === 'paid' && isToday(o.paid_at || o.created_at)
    );
    const revenue = paidToday.reduce((sum, o) => sum + o.total, 0);
    const payments = { cash: 0, upi: 0, card: 0, split: 0 };
    for (const o of paidToday) {
      if (o.payment_mode === 'split' && o.split_details) {
        payments.cash += o.split_details.cash;
        payments.upi += o.split_details.upi;
        payments.card += o.split_details.card;
      } else if (o.payment_mode) {
        payments[o.payment_mode] += o.total;
      }
    }

    const dishMap = new Map<string, { name: string; qty: number; rev: number; isVeg: boolean }>();
    for (const kot of state.kots) {
      if (kot.status === 'cancelled') continue;
      for (const it of kot.items) {
        const cur = dishMap.get(it.item_name);
        if (cur) {
          cur.qty += it.quantity;
          cur.rev += it.price * it.quantity;
        } else {
          dishMap.set(it.item_name, {
            name: it.item_name,
            qty: it.quantity,
            rev: it.price * it.quantity,
            isVeg: it.is_veg,
          });
        }
      }
    }
    const topDishes = Array.from(dishMap.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    const cancelledKots = state.kots
      .filter((k) => k.status === 'cancelled')
      .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());

    return {
      orderCount: paidToday.length,
      revenue,
      avgOrder: paidToday.length > 0 ? Math.round(revenue / paidToday.length) : 0,
      payments,
      topDishes,
      cancelledKots,
    };
  }, [state.orders, state.kots]);

  const filteredMenu = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return state.menuItems.filter((m) => !q || m.name.toLowerCase().includes(q));
  }, [state.menuItems, menuSearch]);

  const filteredCustomers = useMemo(() => {
    const q = crmSearch.trim().toLowerCase();
    return state.customers
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.phone.includes(q)
      )
      .sort((a, b) => b.total_spent - a.total_spent);
  }, [state.customers, crmSearch]);

  const categoryMap = useMemo(
    () => new Map(state.categories.map((c) => [c.id, c.name])),
    [state.categories]
  );

  return (
    <div className="space-y-4 pb-24">
      {/* Admin Sub-Navigation */}
      <div className="grid grid-cols-5 gap-1 bg-slate-200/70 p-1 rounded-2xl">
        {(
          [
            { id: 'reports', label: 'Reports', icon: BarChart3 },
            { id: 'menu', label: 'Menu', icon: Utensils },
            { id: 'crm', label: 'CRM', icon: Users },
            { id: 'corporate', label: 'Corp', icon: Building2 },
            { id: 'settings', label: 'Staff', icon: Settings },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition ${
                active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* REPORTS TAB */}
      {tab === 'reports' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
              <div className="text-[11px] font-semibold text-slate-500">Revenue</div>
              <div className="text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
                {formatINR(report.revenue)}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
              <div className="text-[11px] font-semibold text-slate-500">Orders</div>
              <div className="text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
                {report.orderCount}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
              <div className="text-[11px] font-semibold text-slate-500">Avg Bill</div>
              <div className="text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
                {formatINR(report.avgOrder)}
              </div>
            </div>
          </div>

          {/* Payment Breakdown */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Payment Breakdown (Today)</h3>
            {(
              [
                { label: 'UPI', value: report.payments.upi, color: 'bg-orange-500' },
                { label: 'Cash', value: report.payments.cash, color: 'bg-emerald-500' },
                { label: 'Card', value: report.payments.card, color: 'bg-blue-500' },
              ] as const
            ).map((row) => {
              const pct = report.revenue > 0 ? Math.round((row.value / report.revenue) * 100) : 0;
              return (
                <div key={row.label} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-700">{row.label}</span>
                    <span className="tabular-nums text-slate-900">
                      {formatINR(row.value)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${row.color}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Top 5 Selling Dishes */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900">Top 5 Selling Dishes</h3>
            {report.topDishes.map((d, idx) => (
              <div
                key={d.name}
                className="flex items-center justify-between gap-3 py-2 border-b border-slate-100 last:border-0"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-slate-100 text-xs font-bold text-slate-600 flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <VegDot isVeg={d.isVeg} />
                  <span className="text-sm font-semibold text-slate-900 truncate">{d.name}</span>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-extrabold text-slate-900 tabular-nums">{d.qty} sold</div>
                  <div className="text-[11px] text-slate-500 tabular-nums">{formatINR(d.rev)}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Cancelled KOT Log */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900">
              Cancelled KOT Log ({report.cancelledKots.length})
            </h3>
            {report.cancelledKots.length === 0 ? (
              <p className="text-xs text-slate-500">No cancelled KOTs today.</p>
            ) : (
              report.cancelledKots.map((k) => (
                <div
                  key={k.id}
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs space-y-1"
                >
                  <div className="flex justify-between font-bold text-red-900">
                    <span>KOT #{k.kot_number}</span>
                    <span>{formatTime(k.updated_at)}</span>
                  </div>
                  <div className="text-red-800">
                    {k.items.map((i) => `${i.quantity}× ${i.item_name}`).join(', ')}
                  </div>
                  {k.cancel_reason && (
                    <div className="text-red-700 font-medium">Reason: {k.cancel_reason}</div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* MENU MANAGER TAB */}
      {tab === 'menu' && (
        <div className="space-y-3">
          {/* AI Menu Card Photo Scanner Banner */}
          <button
            onClick={() => setShowScanner(true)}
            className="w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-orange-600 to-amber-500 text-white px-4 py-3 flex items-center justify-between shadow-md shadow-orange-600/20 active:scale-[0.99] transition"
          >
            <div className="flex items-center gap-2.5 text-left">
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <Camera className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-extrabold leading-tight">Scan Menu Card Photo</div>
                <div className="text-[11px] text-orange-100">Auto-add categories &amp; dishes from photo</div>
              </div>
            </div>
            <span className="text-xs font-bold bg-white/20 px-2.5 py-1 rounded-full shrink-0">
              AI Scan
            </span>
          </button>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                placeholder="Search menu items..."
                className="w-full min-h-[44px] bg-white border border-slate-200 rounded-xl pl-10 pr-3 text-sm"
              />
            </div>
            <button
              onClick={openAddItem}
              className="min-h-[44px] px-4 rounded-xl bg-orange-600 text-white text-sm font-bold flex items-center gap-1.5 shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add Dish
            </button>
          </div>

          {/* Add category quick row */}
          <div className="flex gap-2">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="New category name (e.g. Combos)..."
              className="flex-1 min-h-[40px] bg-white border border-slate-200 rounded-xl px-3 text-xs"
            />
            <button
              onClick={() => {
                if (newCatName.trim()) {
                  addCategory(newCatName);
                  setNewCatName('');
                }
              }}
              className="min-h-[40px] px-3 rounded-xl bg-slate-900 text-white text-xs font-bold"
            >
              + Category
            </button>
          </div>

          <div className="space-y-2">
            {filteredMenu.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200 p-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <VegDot isVeg={item.is_veg} />
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {item.name}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {categoryMap.get(item.category_id) ?? 'Menu'} •{' '}
                    <span className="font-bold text-slate-800">{formatINR(item.price)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => toggleMenuItemAvailability(item.id)}
                    className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-bold border ${
                      item.is_available
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-red-600 border-red-600 text-white'
                    }`}
                  >
                    {item.is_available ? 'In Stock' : '86'}
                  </button>
                  <button
                    onClick={() => openEditItem(item)}
                    className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50"
                    aria-label={`Edit ${item.name}`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => deleteMenuItem(item.id)}
                    className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center text-red-500 hover:bg-red-50"
                    aria-label={`Delete ${item.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CUSTOMER CRM TAB */}
      {tab === 'crm' && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={crmSearch}
              onChange={(e) => setCrmSearch(e.target.value)}
              placeholder="Search customer by name or phone..."
              className="w-full min-h-[44px] bg-white border border-slate-200 rounded-xl pl-10 pr-4 text-sm"
            />
          </div>

          <div className="space-y-2.5">
            {filteredCustomers.map((c) => (
              <div
                key={c.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 text-sm truncate">{c.name}</div>
                  <div className="text-xs text-slate-500 font-mono mt-0.5">+91 {c.phone}</div>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-600 mt-1.5">
                    <span>
                      Visits: <strong>{c.total_visits}</strong>
                    </span>
                    <span>
                      Spent: <strong>{formatINR(c.total_spent)}</strong>
                    </span>
                    <span>Last: {formatShortDate(c.last_visit_at)}</span>
                  </div>
                </div>
                <a
                  href={`https://wa.me/91${c.phone}?text=${encodeURIComponent(
                    `Namaste ${c.name}! Thank you for visiting ${state.settings.name}. We hope to serve you again soon!`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-11 h-11 rounded-xl bg-[#25D366] text-white flex items-center justify-center shrink-0 hover:bg-[#20bd5a]"
                  aria-label={`Message ${c.name} on WhatsApp`}
                >
                  <MessageCircle className="w-5 h-5" />
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CORPORATE / DAILY TIFFIN LEDGER TAB */}
      {tab === 'corporate' && <CorporateScreen />}

      {/* SETTINGS & STAFF TAB */}
      {tab === 'settings' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Restaurant Info (Receipts)</h3>
            <div className="space-y-2.5">
              <input
                type="text"
                value={state.settings.name}
                onChange={(e) => updateSettings({ name: e.target.value })}
                placeholder="Restaurant Name"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm"
              />
              <input
                type="text"
                value={state.settings.address}
                onChange={(e) => updateSettings({ address: e.target.value })}
                placeholder="Address"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={state.settings.phone}
                  onChange={(e) => updateSettings({ phone: e.target.value })}
                  placeholder="Phone"
                  className="min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm"
                />
                <input
                  type="text"
                  value={state.settings.gstin}
                  onChange={(e) => updateSettings({ gstin: e.target.value })}
                  placeholder="GSTIN"
                  className="min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm"
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-semibold text-slate-600">Default GST</span>
                <div className="flex rounded-lg border border-slate-200 overflow-hidden">
                  {([0, 5] as const).map((r) => (
                    <button
                      key={r}
                      onClick={() => updateSettings({ defaultGstPercent: r })}
                      className={`px-3.5 h-9 text-xs font-bold ${
                        state.settings.defaultGstPercent === r
                          ? 'bg-orange-600 text-white'
                          : 'bg-white text-slate-600'
                      }`}
                    >
                      {r}%
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900">Manage Tables ({state.tables.length})</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={newTableLabel}
                onChange={(e) => setNewTableLabel(e.target.value)}
                placeholder="Table label (e.g. T9)"
                className="flex-1 min-h-[42px] rounded-xl border border-slate-200 px-3 text-sm"
              />
              <input
                type="number"
                min={1}
                max={20}
                value={newTableSeats}
                onChange={(e) => setNewTableSeats(e.target.value)}
                placeholder="Seats"
                className="w-16 min-h-[42px] rounded-xl border border-slate-200 px-2 text-center text-sm"
              />
              <button
                onClick={() => {
                  if (newTableLabel.trim()) {
                    addTable(newTableLabel, Number(newTableSeats) || 4);
                    setNewTableLabel('');
                  }
                }}
                className="min-h-[42px] px-3.5 rounded-xl bg-orange-600 text-white text-xs font-bold"
              >
                + Add
              </button>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {state.tables.map((t) => (
                <div
                  key={t.id}
                  className="inline-flex items-center gap-1.5 bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-800"
                >
                  <span>{t.label} ({t.seats})</span>
                  {t.status === 'available' && (
                    <button
                      onClick={() => deleteTable(t.id)}
                      className="text-red-500 hover:text-red-700"
                      aria-label={`Delete ${t.label}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Staff Accounts &amp; Mobile Login</h3>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  state.profiles.length >= 3
                    ? 'bg-red-50 text-red-700 border-red-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}
              >
                {state.profiles.length} / 3 Users
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              Standard plan includes <strong>1 Owner + 2 Staff</strong> (Waiter/Kitchen). Cannot create another Owner.
            </p>
            {state.profiles.length >= 3 ? (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold">
                User limit reached (3/3). Extra staff users carry an additional charge per user — contact RasoiPOS Owner to unlock more slots.
              </div>
            ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  placeholder="Staff name"
                  className="min-h-[42px] rounded-xl border border-slate-200 px-3 text-xs"
                />
                <input
                  type="tel"
                  maxLength={10}
                  value={newStaffPhone}
                  onChange={(e) => setNewStaffPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="10-digit mobile"
                  className="min-h-[42px] rounded-xl border border-slate-200 px-3 text-xs"
                />
              </div>
              <div className="flex gap-2">
                <select
                  value={newStaffRole}
                  onChange={(e) => setNewStaffRole(e.target.value as 'waiter' | 'kitchen')}
                  className="flex-1 min-h-[42px] rounded-xl border border-slate-200 px-2.5 text-xs bg-white"
                >
                  <option value="waiter">Waiter / Captain</option>
                  <option value="kitchen">Kitchen Staff</option>
                </select>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={newStaffPin}
                  onChange={(e) => setNewStaffPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="PIN"
                  className="w-20 min-h-[42px] rounded-xl border border-slate-200 px-2 text-center font-mono text-xs"
                />
                <button
                  onClick={() => {
                    if (
                      state.profiles.length < 3 &&
                      newStaffName.trim() &&
                      newStaffPhone.length === 10 &&
                      newStaffPin.length === 4
                    ) {
                      addStaffProfile(newStaffName, newStaffRole, newStaffPin, newStaffPhone);
                      setNewStaffName('');
                      setNewStaffPhone('');
                      setNewStaffPin('');
                    }
                  }}
                  className="min-h-[42px] px-4 rounded-xl bg-orange-600 text-white text-xs font-bold"
                >
                  Add
                </button>
              </div>
            </div>
            )}
            {state.profiles.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 py-1.5 border-t border-slate-100 first:border-0">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{p.full_name}</div>
                  <div className="text-[11px] text-slate-500">
                    <span className="uppercase font-bold text-slate-400">{p.role}</span>
                    {p.phone ? ` • +91 ${p.phone}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    maxLength={4}
                    value={p.pin}
                    onChange={(e) => updateProfilePin(p.id, e.target.value.replace(/\D/g, '').slice(0, 4))}
                    className="w-16 h-9 text-center font-mono font-bold rounded-xl border border-slate-200 text-xs"
                  />
                  {state.profiles.length > 1 && (
                    <button
                      onClick={() => deleteStaffProfile(p.id)}
                      className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center text-red-500 hover:bg-red-50"
                      aria-label={`Remove ${p.full_name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
            <h3 className="text-sm font-bold text-slate-900">Backend & Sync Status</h3>
            <p className="text-xs text-slate-600">
              {isLiveSupabase
                ? 'Connected to Supabase PostgreSQL & Realtime.'
                : 'Running locally on device with instant multi-tab sync. Add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY to connect cloud Supabase.'}
            </p>
            <button
              onClick={() => {
                if (window.confirm('Clear all restaurant data and restart from Signup?')) {
                  resetDemoData();
                }
              }}
              className="mt-2 min-h-[44px] w-full rounded-xl border border-red-200 text-red-600 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-red-50"
            >
              <RotateCcw className="w-4 h-4" />
              Factory Reset (Start From Zero)
            </button>
          </div>
        </div>
      )}

      {showScanner && <MenuScannerModal onClose={() => setShowScanner(false)} />}

      {/* Add / Edit Menu Item Modal */}
      {showItemModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          onClick={() => setShowItemModal(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl p-5 shadow-2xl space-y-3 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">
                {editingItem ? 'Edit Dish' : 'Add New Dish'}
              </h3>
              <button
                onClick={() => setShowItemModal(false)}
                className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Dish name (e.g. Shahi Paneer)"
              className="w-full min-h-[44px] border border-slate-200 rounded-xl px-3.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                value={itemPrice}
                onChange={(e) => setItemPrice(e.target.value)}
                placeholder="Price (₹)"
                className="min-h-[44px] border border-slate-200 rounded-xl px-3.5 text-sm"
              />
              <select
                value={itemCatId}
                onChange={(e) => setItemCatId(e.target.value)}
                className="min-h-[44px] border border-slate-200 rounded-xl px-3 text-sm bg-white"
              >
                {state.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setItemIsVeg(true)}
                className={`flex-1 min-h-[42px] rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                  itemIsVeg
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                <VegDot isVeg={true} /> Veg
              </button>
              <button
                onClick={() => setItemIsVeg(false)}
                className={`flex-1 min-h-[42px] rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                  !itemIsVeg
                    ? 'bg-red-50 border-red-500 text-red-800'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                <VegDot isVeg={false} /> Non-Veg
              </button>
            </div>
            <button
              onClick={handleSaveItem}
              className="w-full min-h-[46px] rounded-xl bg-orange-600 text-white text-sm font-bold hover:bg-orange-700"
            >
              {editingItem ? 'Save Changes' : 'Add to Menu'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
