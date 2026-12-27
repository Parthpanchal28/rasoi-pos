import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  CreditCard,
  MessageCircle,
  Printer,
  QrCode,
  Split,
  User,
} from 'lucide-react';
import { usePos } from '../context/PosContext';
import type { DiscountType, PaymentMode } from '../types/pos';
import {
  aggregateOrderItems,
  buildWhatsAppBillUrl,
  calculateBillTotals,
  formatINR,
  formatTime,
} from '../lib/utils';
import { VegDot } from '../components/VegDot';
import { ThermalReceipt } from '../components/ThermalReceipt';

interface BillingScreenProps {
  orderId: string | null;
  onSelectOrder: (orderId: string) => void;
  onBackToTables: () => void;
}

const PAYMENT_MODES: { id: PaymentMode; label: string; icon: typeof QrCode }[] = [
  { id: 'upi', label: 'UPI', icon: QrCode },
  { id: 'cash', label: 'Cash', icon: Banknote },
  { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'split', label: 'Split', icon: Split },
];

export function BillingScreen({ orderId, onSelectOrder, onBackToTables }: BillingScreenProps) {
  const { state, kotsForOrder, markTableBilling, settleOrder } = usePos();

  const openOrders = useMemo(
    () =>
      state.orders
        .filter((o) => o.status === 'open')
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()),
    [state.orders]
  );

  // Only treat orderId as selected if it is still OPEN (never keep showing a paid bill!)
  const selectedOrder = orderId
    ? openOrders.find((o) => o.id === orderId)
    : undefined;

  const [discount, setDiscount] = useState<string>('0');
  const [discountType, setDiscountType] = useState<DiscountType>('flat');
  const [gstPercent, setGstPercent] = useState<0 | 5>(state.settings.defaultGstPercent);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('upi');
  const [splitCash, setSplitCash] = useState<string>('0');
  const [splitUpi, setSplitUpi] = useState<string>('0');
  const [splitCard, setSplitCard] = useState<string>('0');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [showKotBreakdown, setShowKotBreakdown] = useState(false);

  // Sync draft values when switching orders
  useEffect(() => {
    if (!selectedOrder) return;
    setDiscount(String(selectedOrder.discount || 0));
    setDiscountType(selectedOrder.discount_type || 'flat');
    setGstPercent(selectedOrder.gst_percent === 0 ? 0 : 5);
    if (selectedOrder.customer_id) {
      const cust = state.customers.find((c) => c.id === selectedOrder.customer_id);
      if (cust) {
        setCustomerPhone(cust.phone);
        setCustomerName(cust.name);
      }
    } else {
      setCustomerPhone('');
      setCustomerName('');
    }
    if (selectedOrder.table_id && selectedOrder.status === 'open') {
      markTableBilling(selectedOrder.table_id);
    }
  }, [selectedOrder?.id]);

  // Auto-lookup existing customer by 10-digit WhatsApp number
  const matchedCustomer = useMemo(() => {
    const clean = customerPhone.replace(/\D/g, '').slice(-10);
    if (clean.length !== 10) return null;
    return state.customers.find((c) => c.phone === clean) ?? null;
  }, [customerPhone, state.customers]);

  useEffect(() => {
    if (matchedCustomer && !customerName) {
      setCustomerName(matchedCustomer.name);
    }
  }, [matchedCustomer]);

  // When no specific bill is opened, show the clean Bill Queue (T1, T2, Parcel...) or "No bills yet"
  if (!selectedOrder) {
    return (
      <div className="space-y-3 pb-24">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-sm font-extrabold text-slate-900">
            Open Bills ({openOrders.length})
          </h2>
          <button
            onClick={onBackToTables}
            className="text-xs font-bold text-orange-600 hover:underline"
          >
            + Tables
          </button>
        </div>

        {openOrders.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center shadow-sm">
            <div className="text-3xl mb-2">🧾</div>
            <p className="text-base font-extrabold text-slate-900">No Bills Yet</p>
            <p className="text-xs text-slate-500 mt-1">
              All bills are cleared! Open a table or parcel order to create a new bill.
            </p>
            <button
              onClick={onBackToTables}
              className="mt-4 min-h-[44px] px-5 rounded-xl bg-orange-600 text-white text-sm font-bold"
            >
              Go to Tables
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {openOrders.map((ord) => {
              const kotCount = kotsForOrder(ord.id).filter((k) => k.status !== 'cancelled').length;
              return (
                <button
                  key={ord.id}
                  onClick={() => onSelectOrder(ord.id)}
                  className="w-full text-left bg-white rounded-2xl border border-slate-200 hover:border-orange-400 p-4 flex items-center justify-between gap-3 shadow-sm active:scale-[0.99] transition"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-extrabold text-slate-900">
                        {ord.order_type === 'takeaway'
                          ? `Parcel #${ord.order_number}`
                          : `Table ${ord.table_label}`}
                      </span>
                      <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                        {kotCount} KOT
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Bill #{ord.order_number} • Started {formatTime(ord.created_at)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-extrabold text-orange-600 tabular-nums">
                      {formatINR(ord.total)}
                    </div>
                    <div className="text-[11px] font-bold text-slate-500">Tap to settle →</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const orderKots = kotsForOrder(selectedOrder.id).filter((k) => k.status !== 'cancelled');
  const aggregatedItems = aggregateOrderItems(orderKots);
  const subtotal = aggregatedItems.reduce((sum, it) => sum + it.total, 0);
  const discountNum = Math.max(0, Number(discount) || 0);
  const totals = calculateBillTotals(subtotal, discountNum, discountType, gstPercent);

  const handleSettle = () => {
    if (selectedOrder.status === 'paid') return;
    settleOrder({
      orderId: selectedOrder.id,
      discount: discountNum,
      discountType,
      gstPercent,
      paymentMode,
      splitDetails:
        paymentMode === 'split'
          ? {
              cash: Number(splitCash) || 0,
              upi: Number(splitUpi) || 0,
              card: Number(splitCard) || 0,
            }
          : null,
      customerName,
      customerPhone,
    });
    // Return to clean bill queue (clearing selected orderId so completed bill disappears immediately!)
    onSelectOrder('');
  };

  const handleWhatsApp = () => {
    const cleanPhone = customerPhone.replace(/\D/g, '').slice(-10);
    if (cleanPhone.length !== 10) {
      alert('Please enter a valid 10-digit WhatsApp number.');
      return;
    }
    const orderForMsg = { ...selectedOrder, gst_percent: gstPercent, payment_mode: paymentMode };
    const url = buildWhatsAppBillUrl(
      cleanPhone,
      orderForMsg,
      aggregatedItems,
      totals,
      state.settings,
      customerName
    );
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handlePrint = () => {
    window.print();
  };

  const previewOrder = {
    ...selectedOrder,
    gst_percent: gstPercent,
    payment_mode: paymentMode,
  };

  return (
    <div className="space-y-4 pb-28">
      {/* Header + Switch between Open Orders */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={onBackToTables}
          className="min-h-[44px] px-3 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-semibold flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          Tables
        </button>
        <div className="text-right">
          <div className="text-sm font-extrabold text-slate-900">
            {selectedOrder.order_type === 'takeaway'
              ? `Parcel #${selectedOrder.order_number}`
              : `Table ${selectedOrder.table_label} • Bill #${selectedOrder.order_number}`}
          </div>
          <div className="text-[11px] text-slate-500">
            {orderKots.length} KOT(s) • Started {formatTime(selectedOrder.created_at)}
          </div>
        </div>
      </div>

      {/* Quick open bill switcher */}
      {openOrders.length > 1 && (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {openOrders.map((ord) => {
            const active = ord.id === selectedOrder.id;
            return (
              <button
                key={ord.id}
                onClick={() => onSelectOrder(ord.id)}
                className={`shrink-0 min-h-[38px] px-3.5 rounded-full text-xs font-bold border transition ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {ord.order_type === 'takeaway' ? `Parcel #${ord.order_number}` : ord.table_label}{' '}
                • {formatINR(ord.total)}
              </button>
            );
          })}
        </div>
      )}

      {/* Itemized Bill Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            Itemized Bill ({aggregatedItems.reduce((s, i) => s + i.quantity, 0)} items)
          </h3>
          <button
            onClick={() => setShowKotBreakdown((v) => !v)}
            className="text-xs font-semibold text-orange-600 hover:underline"
          >
            {showKotBreakdown ? 'Combined View' : 'By KOT'}
          </button>
        </div>

        <div className="p-4 space-y-2.5">
          {!showKotBreakdown ? (
            aggregatedItems.map((it) => (
              <div key={it.key} className="flex items-center justify-between gap-3 text-sm">
                <div className="flex items-center gap-2 min-w-0">
                  <VegDot isVeg={it.is_veg} />
                  <span className="font-medium text-slate-800 truncate">{it.item_name}</span>
                  <span className="text-xs font-bold text-slate-500 shrink-0">×{it.quantity}</span>
                </div>
                <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                  {formatINR(it.total)}
                </span>
              </div>
            ))
          ) : (
            <div className="space-y-3">
              {orderKots.map((k) => (
                <div key={k.id} className="bg-slate-50 rounded-xl p-3 border border-slate-200">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-1.5">
                    <span>KOT #{k.kot_number}</span>
                    <span>{formatTime(k.created_at)}</span>
                  </div>
                  <div className="space-y-1">
                    {k.items.map((it) => (
                      <div key={it.id} className="flex justify-between text-xs text-slate-800">
                        <span>
                          {it.quantity}× {it.item_name}
                        </span>
                        <span className="font-semibold tabular-nums">
                          {formatINR(it.price * it.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Discount & GST Controls */}
        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600">Discount</span>
            <div className="flex items-center gap-1.5">
              <div className="flex rounded-lg border border-slate-200 bg-white overflow-hidden">
                <button
                  onClick={() => setDiscountType('flat')}
                  className={`px-2.5 h-9 text-xs font-bold ${
                    discountType === 'flat' ? 'bg-slate-900 text-white' : 'text-slate-600'
                  }`}
                >
                  ₹
                </button>
                <button
                  onClick={() => setDiscountType('percent')}
                  className={`px-2.5 h-9 text-xs font-bold ${
                    discountType === 'percent' ? 'bg-slate-900 text-white' : 'text-slate-600'
                  }`}
                >
                  %
                </button>
              </div>
              <input
                type="number"
                min="0"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-20 h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-semibold text-right tabular-nums"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600">GST (CGST + SGST)</span>
            <div className="flex rounded-lg border border-slate-200 bg-white overflow-hidden">
              {([0, 5] as const).map((rate) => (
                <button
                  key={rate}
                  onClick={() => setGstPercent(rate)}
                  className={`px-3.5 h-9 text-xs font-bold ${
                    gstPercent === rate ? 'bg-orange-600 text-white' : 'text-slate-600'
                  }`}
                >
                  {rate === 0 ? '0% (No GST)' : '5% GST'}
                </button>
              ))}
            </div>
          </div>

          {/* Totals Breakdown */}
          <div className="pt-2 border-t border-slate-200 space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="tabular-nums font-medium">{formatINR(totals.subtotal, true)}</span>
            </div>
            {totals.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span className="tabular-nums font-semibold">
                  -{formatINR(totals.discountAmount, true)}
                </span>
              </div>
            )}
            {gstPercent > 0 && (
              <>
                <div className="flex justify-between text-slate-500 text-xs">
                  <span>CGST ({gstPercent / 2}%)</span>
                  <span className="tabular-nums">{formatINR(totals.cgst, true)}</span>
                </div>
                <div className="flex justify-between text-slate-500 text-xs">
                  <span>SGST ({gstPercent / 2}%)</span>
                  <span className="tabular-nums">{formatINR(totals.sgst, true)}</span>
                </div>
              </>
            )}
            <div className="flex justify-between items-baseline pt-2 border-t border-slate-300">
              <span className="text-base font-extrabold text-slate-900">Grand Total</span>
              <span className="text-2xl font-extrabold text-orange-600 tabular-nums">
                {formatINR(totals.grandTotal)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Customer Details (WhatsApp CRM) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <User className="w-4 h-4 text-slate-500" />
            Customer Details (Optional)
          </div>
          {matchedCustomer && (
            <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
              Returning • {matchedCustomer.total_visits} visits
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="tel"
            maxLength={10}
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="10-digit WhatsApp No."
            className="min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30"
          />
          <input
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Guest Name"
            className="min-h-[44px] rounded-xl border border-slate-200 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30"
          />
        </div>
      </div>

      {/* Payment Mode */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Payment Mode</h3>
        <div className="grid grid-cols-4 gap-2">
          {PAYMENT_MODES.map((m) => {
            const Icon = m.icon;
            const active = paymentMode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setPaymentMode(m.id)}
                className={`min-h-[60px] rounded-xl border-2 flex flex-col items-center justify-center gap-1 text-xs font-bold transition ${
                  active
                    ? 'bg-orange-50 border-orange-600 text-orange-700'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                <Icon className="w-4 h-4" />
                {m.label}
              </button>
            );
          })}
        </div>

        {paymentMode === 'split' && (
          <div className="grid grid-cols-3 gap-2 pt-1">
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">Cash ₹</label>
              <input
                type="number"
                value={splitCash}
                onChange={(e) => setSplitCash(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-200 px-2.5 text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">UPI ₹</label>
              <input
                type="number"
                value={splitUpi}
                onChange={(e) => setSplitUpi(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-200 px-2.5 text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">Card ₹</label>
              <input
                type="number"
                value={splitCard}
                onChange={(e) => setSplitCard(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-200 px-2.5 text-sm font-semibold tabular-nums"
              />
            </div>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="space-y-2.5">
        <button
          onClick={handleSettle}
          disabled={selectedOrder.status === 'paid'}
          className="w-full min-h-[54px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-extrabold text-base flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 active:scale-[0.99] transition"
        >
          <CheckCircle2 className="w-5 h-5" />
          Mark Paid & Free Table ({formatINR(totals.grandTotal)})
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={handleWhatsApp}
            className="min-h-[48px] rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold text-sm flex items-center justify-center gap-2 transition"
          >
            <MessageCircle className="w-4 h-4" />
            WhatsApp Bill
          </button>
          <button
            onClick={handlePrint}
            className="min-h-[48px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm flex items-center justify-center gap-2 transition"
          >
            <Printer className="w-4 h-4" />
            Print Receipt
          </button>
        </div>
      </div>

      {/* Hidden Thermal Receipt (shown only when printing) */}
      <ThermalReceipt
        settings={state.settings}
        order={previewOrder}
        items={aggregatedItems}
        totals={totals}
        customerName={customerName}
        customerPhone={customerPhone}
      />
    </div>
  );
}
