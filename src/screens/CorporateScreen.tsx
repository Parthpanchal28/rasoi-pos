import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  MessageCircle,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import { useToast } from '../context/ToastContext';
import { formatINR, uid } from '../lib/utils';

interface CorporateCompany {
  id: string;
  name: string;
  hrName: string;
  hrPhone: string;
  gstin?: string;
}

interface CorporateOrder {
  id: string;
  companyId: string;
  date: string; // YYYY-MM-DD
  itemName: string;
  quantity: number;
  rate: number;
}

const CORP_STORAGE_KEY = 'rasoi_pos_corporate_v1';

interface CorpStore {
  companies: CorporateCompany[];
  orders: CorporateOrder[];
}

function loadCorpStore(): CorpStore {
  try {
    const raw = localStorage.getItem(CORP_STORAGE_KEY);
    if (!raw) return { companies: [], orders: [] };
    const parsed = JSON.parse(raw) as CorpStore;
    return {
      companies: Array.isArray(parsed.companies) ? parsed.companies : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
    };
  } catch {
    return { companies: [], orders: [] };
  }
}

export function CorporateScreen() {
  const { state } = usePos();
  const { showToast } = useToast();
  const [store, setStore] = useState<CorpStore>(loadCorpStore);

  const todayStr = new Date().toISOString().slice(0, 10);
  const currentMonthStr = todayStr.slice(0, 7);

  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('all');

  // Add Company Modal
  const [showAddCompany, setShowAddCompany] = useState(false);
  const [compName, setCompName] = useState('');
  const [hrName, setHrName] = useState('');
  const [hrPhone, setHrPhone] = useState('');

  // Add Daily Order Modal
  const [showAddOrder, setShowAddOrder] = useState(false);
  const [ordCompanyId, setOrdCompanyId] = useState('');
  const [ordDate, setOrdDate] = useState(todayStr);
  const [ordItem, setOrdItem] = useState('');
  const [ordQty, setOrdQty] = useState('10');
  const [ordRate, setOrdRate] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(CORP_STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Ignore storage error
    }
  }, [store]);

  const companyMap = useMemo(
    () => new Map(store.companies.map((c) => [c.id, c])),
    [store.companies]
  );

  const monthOrders = useMemo(() => {
    return store.orders
      .filter((o) => {
        if (!o.date.startsWith(selectedMonth)) return false;
        if (selectedCompanyId !== 'all' && o.companyId !== selectedCompanyId) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [store.orders, selectedMonth, selectedCompanyId]);

  const totalPlates = monthOrders.reduce((s, o) => s + o.quantity, 0);
  const totalAmount = monthOrders.reduce((s, o) => s + o.quantity * o.rate, 0);

  const handleSaveCompany = () => {
    const cleanPhone = hrPhone.replace(/\D/g, '').slice(-10);
    if (!compName.trim() || cleanPhone.length !== 10) {
      showToast('Enter company name & 10-digit HR WhatsApp number', 'error');
      return;
    }
    const created: CorporateCompany = {
      id: uid('corp'),
      name: compName.trim(),
      hrName: hrName.trim() || 'HR',
      hrPhone: cleanPhone,
    };
    setStore((prev) => ({ ...prev, companies: [created, ...prev.companies] }));
    setCompName('');
    setHrName('');
    setHrPhone('');
    setShowAddCompany(false);
    showToast(`${created.name} added!`, 'success');
  };

  const handleSaveOrder = () => {
    const cid = ordCompanyId || store.companies[0]?.id;
    const qty = Number(ordQty);
    const rate = Number(ordRate);
    if (!cid || !ordItem.trim() || qty <= 0 || rate <= 0) {
      showToast('Fill company, item, quantity & rate', 'error');
      return;
    }
    const created: CorporateOrder = {
      id: uid('cord'),
      companyId: cid,
      date: ordDate,
      itemName: ordItem.trim(),
      quantity: qty,
      rate,
    };
    setStore((prev) => ({ ...prev, orders: [created, ...prev.orders] }));
    setOrdItem('');
    setOrdQty('10');
    setOrdRate('');
    setShowAddOrder(false);
    showToast('Daily corporate order recorded!', 'success');
  };

  const sendDailyProof = (ord: CorporateOrder) => {
    const comp = companyMap.get(ord.companyId);
    if (!comp) return;
    const amt = ord.quantity * ord.rate;
    const msg = [
      `*${state.settings.name || 'RasoiPOS'} — Daily Order Confirmation*`,
      `Date: ${ord.date}`,
      `Company: ${comp.name}`,
      `-------------------------`,
      `${ord.itemName}`,
      `Qty: ${ord.quantity} × ${formatINR(ord.rate)} = *${formatINR(amt)}*`,
      `-------------------------`,
      `Thank you! Delivered as confirmed.`,
    ].join('\n');
    window.open(
      `https://wa.me/91${comp.hrPhone}?text=${encodeURIComponent(msg)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const sendMonthlyStatement = (comp: CorporateCompany) => {
    const rows = store.orders
      .filter((o) => o.companyId === comp.id && o.date.startsWith(selectedMonth))
      .sort((a, b) => a.date.localeCompare(b.date));
    if (rows.length === 0) {
      showToast('No orders for this company in selected month', 'info');
      return;
    }
    const grand = rows.reduce((s, r) => s + r.quantity * r.rate, 0);
    const qtySum = rows.reduce((s, r) => s + r.quantity, 0);
    const msg = [
      `*${state.settings.name || 'RasoiPOS'} — Monthly Corporate Bill*`,
      `Month: ${selectedMonth}`,
      `Company: ${comp.name} (Attn: ${comp.hrName})`,
      `-------------------------`,
      ...rows.map(
        (r) =>
          `${r.date.slice(5)}: ${r.quantity}x ${r.itemName} = ${formatINR(r.quantity * r.rate)}`
      ),
      `-------------------------`,
      `Total Plates/Qty: ${qtySum}`,
      `*Grand Total Payable: ${formatINR(grand)}*`,
      `Thank you for your business!`,
    ].join('\n');
    window.open(
      `https://wa.me/91${comp.hrPhone}?text=${encodeURIComponent(msg)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const activeCompanyObj =
    selectedCompanyId !== 'all' ? companyMap.get(selectedCompanyId) : undefined;

  return (
    <div className="space-y-3.5 pb-6">
      {/* Quick Action Buttons */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => {
            if (store.companies.length === 0) {
              setShowAddCompany(true);
            } else {
              setOrdCompanyId(
                selectedCompanyId !== 'all' ? selectedCompanyId : store.companies[0].id
              );
              setShowAddOrder(true);
            }
          }}
          className="min-h-[46px] rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
        >
          <Plus className="w-4 h-4" /> Add Daily Order
        </button>
        <button
          onClick={() => setShowAddCompany(true)}
          className="min-h-[46px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"
        >
          <Building2 className="w-4 h-4" /> + Add Company
        </button>
      </div>

      {/* Filters: Month & Company */}
      <div className="grid grid-cols-2 gap-2">
        <div className="relative">
          <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="w-full min-h-[42px] bg-white border border-slate-200 rounded-xl pl-8 pr-2 text-xs font-semibold"
          />
        </div>
        <select
          value={selectedCompanyId}
          onChange={(e) => setSelectedCompanyId(e.target.value)}
          className="w-full min-h-[42px] bg-white border border-slate-200 rounded-xl px-2.5 text-xs font-semibold"
        >
          <option value="all">All Companies ({store.companies.length})</option>
          {store.companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Monthly Summary Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold text-slate-500 uppercase">
            {selectedMonth} Total
          </div>
          <div className="text-xl font-extrabold text-slate-900 tabular-nums mt-0.5">
            {formatINR(totalAmount)}
          </div>
          <div className="text-[11px] text-slate-500">
            {monthOrders.length} entries • {totalPlates} plates/items
          </div>
        </div>
        {activeCompanyObj && (
          <button
            onClick={() => sendMonthlyStatement(activeCompanyObj)}
            className="min-h-[42px] px-3.5 rounded-xl bg-[#25D366] text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
          >
            <MessageCircle className="w-4 h-4" />
            Monthly Bill
          </button>
        )}
      </div>

      {/* Daily Orders List */}
      <div className="space-y-2">
        {monthOrders.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
            <p className="text-sm font-bold text-slate-700">No Corporate Orders</p>
            <p className="text-xs text-slate-500 mt-1">
              Add a company and record daily bulk orders to send WhatsApp proof to HR.
            </p>
          </div>
        ) : (
          monthOrders.map((ord) => {
            const comp = companyMap.get(ord.companyId);
            const total = ord.quantity * ord.rate;
            return (
              <div
                key={ord.id}
                className="bg-white rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between gap-2 shadow-sm"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-slate-900 truncate">
                      {comp?.name ?? 'Company'}
                    </span>
                    <span className="text-[10px] font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                      {ord.date}
                    </span>
                  </div>
                  <div className="text-xs text-slate-700 mt-0.5">
                    <strong>{ord.quantity}×</strong> {ord.itemName} @ {formatINR(ord.rate)} ={' '}
                    <strong className="text-orange-600">{formatINR(total)}</strong>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => sendDailyProof(ord)}
                    className="min-h-[38px] px-2.5 rounded-lg bg-[#25D366] text-white text-[11px] font-bold flex items-center gap-1"
                    title="Send daily proof to HR on WhatsApp"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    HR
                  </button>
                  <button
                    onClick={() =>
                      setStore((prev) => ({
                        ...prev,
                        orders: prev.orders.filter((x) => x.id !== ord.id),
                      }))
                    }
                    className="w-9 h-9 rounded-lg border border-slate-200 text-red-500 flex items-center justify-center hover:bg-red-50"
                    aria-label="Delete entry"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Company Modal */}
      {showAddCompany && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          onClick={() => setShowAddCompany(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl p-5 space-y-3 shadow-2xl animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Add Corporate Company</h3>
              <button
                onClick={() => setShowAddCompany(false)}
                className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={compName}
              onChange={(e) => setCompName(e.target.value)}
              placeholder="Company Name (e.g. Zain Pvt. Ltd.)"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={hrName}
                onChange={(e) => setHrName(e.target.value)}
                placeholder="HR Name"
                className="min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
              />
              <input
                type="tel"
                maxLength={10}
                value={hrPhone}
                onChange={(e) => setHrPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="HR WhatsApp No."
                className="min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
              />
            </div>
            <button
              onClick={handleSaveCompany}
              className="w-full min-h-[46px] rounded-xl bg-orange-600 text-white text-sm font-bold"
            >
              Save Company
            </button>
          </div>
        </div>
      )}

      {/* Add Daily Order Modal */}
      {showAddOrder && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          onClick={() => setShowAddOrder(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl p-5 space-y-3 shadow-2xl animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Record Daily Corporate Order</h3>
              <button
                onClick={() => setShowAddOrder(false)}
                className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={ordCompanyId}
                onChange={(e) => setOrdCompanyId(e.target.value)}
                className="min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm bg-white"
              >
                {store.companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={ordDate}
                onChange={(e) => setOrdDate(e.target.value)}
                className="min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <input
              type="text"
              value={ordItem}
              onChange={(e) => setOrdItem(e.target.value)}
              placeholder="Item Name (e.g. Punjabi Dish / Veg Combo)"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={1}
                value={ordQty}
                onChange={(e) => setOrdQty(e.target.value)}
                placeholder="Qty (e.g. 10)"
                className="min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
              />
              <input
                type="number"
                min={1}
                value={ordRate}
                onChange={(e) => setOrdRate(e.target.value)}
                placeholder="Rate / plate (₹)"
                className="min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm"
              />
            </div>
            {Number(ordQty) > 0 && Number(ordRate) > 0 && (
              <div className="text-right text-sm font-extrabold text-orange-600">
                Total: {formatINR(Number(ordQty) * Number(ordRate))}
              </div>
            )}
            <button
              onClick={handleSaveOrder}
              className="w-full min-h-[46px] rounded-xl bg-orange-600 text-white text-sm font-bold"
            >
              Save Daily Order
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
