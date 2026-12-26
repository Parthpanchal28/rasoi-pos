import type { DiscountType, Kot, Order, RestaurantSettings } from '../types/pos';

export function formatINR(amount: number, showDecimals = false): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(amount);
}

export function getElapsedMinutes(isoDate: string): number {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  return Math.max(0, Math.floor(diffMs / 60000));
}

export function formatElapsed(isoDate: string): string {
  const totalSec = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs.toString().padStart(2, '0')}s`;
  return `${secs}s`;
}

export function formatTime(isoDate: string): string {
  return new Date(isoDate).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatShortDate(isoDate: string | null): string {
  if (!isoDate) return '—';
  return new Date(isoDate).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function uid(_prefix?: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export interface BillTotals {
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  cgst: number;
  sgst: number;
  gstTotal: number;
  rawTotal: number;
  grandTotal: number;
  roundOff: number;
}

export function calculateBillTotals(
  subtotal: number,
  discount: number,
  discountType: DiscountType,
  gstPercent: number
): BillTotals {
  const discountAmount =
    discountType === 'percent'
      ? Math.min(subtotal, (subtotal * Math.max(0, discount)) / 100)
      : Math.min(subtotal, Math.max(0, discount));

  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const gstTotal = (taxableAmount * Math.max(0, gstPercent)) / 100;
  const cgst = gstTotal / 2;
  const sgst = gstTotal / 2;
  const rawTotal = taxableAmount + gstTotal;
  const grandTotal = Math.round(rawTotal);
  const roundOff = grandTotal - rawTotal;

  return {
    subtotal,
    discountAmount,
    taxableAmount,
    cgst,
    sgst,
    gstTotal,
    rawTotal,
    grandTotal,
    roundOff,
  };
}

export interface AggregatedBillItem {
  key: string;
  item_name: string;
  price: number;
  quantity: number;
  total: number;
  is_veg: boolean;
}

export function aggregateOrderItems(kots: Kot[]): AggregatedBillItem[] {
  const map = new Map<string, AggregatedBillItem>();
  for (const kot of kots) {
    if (kot.status === 'cancelled') continue;
    for (const item of kot.items) {
      const key = `${item.menu_item_id}-${item.price}`;
      const existing = map.get(key);
      if (existing) {
        existing.quantity += item.quantity;
        existing.total = existing.quantity * existing.price;
      } else {
        map.set(key, {
          key,
          item_name: item.item_name,
          price: item.price,
          quantity: item.quantity,
          total: item.quantity * item.price,
          is_veg: item.is_veg,
        });
      }
    }
  }
  return Array.from(map.values());
}

export function buildWhatsAppBillUrl(
  phone: string,
  order: Order,
  items: AggregatedBillItem[],
  totals: BillTotals,
  settings: RestaurantSettings,
  customerName?: string
): string {
  const cleanPhone = phone.replace(/\D/g, '').slice(-10);
  const lines: string[] = [
    `*${settings.name}*`,
    settings.address,
    `-------------------------`,
    `Bill #${order.order_number} | ${order.order_type === 'takeaway' ? 'Takeaway / Parcel' : `Table ${order.table_label}`}`,
    `Date: ${new Date().toLocaleDateString('en-IN')} ${formatTime(new Date().toISOString())}`,
    customerName ? `Guest: ${customerName}` : '',
    `-------------------------`,
    ...items.map((it) => `${it.quantity}x ${it.item_name} — ${formatINR(it.total)}`),
    `-------------------------`,
    `Subtotal: ${formatINR(totals.subtotal, true)}`,
    totals.discountAmount > 0 ? `Discount: -${formatINR(totals.discountAmount, true)}` : '',
    order.gst_percent > 0
      ? `CGST (${order.gst_percent / 2}%): ${formatINR(totals.cgst, true)}\nSGST (${order.gst_percent / 2}%): ${formatINR(totals.sgst, true)}`
      : '',
    `*Grand Total: ${formatINR(totals.grandTotal)}*`,
    order.payment_mode ? `Paid via: ${order.payment_mode.toUpperCase()}` : '',
    `-------------------------`,
    `Thank you for dining with us! Visit again soon.`,
  ].filter(Boolean);

  return `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
}

let audioCtx: AudioContext | null = null;

export function unlockAudio() {
  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!audioCtx && AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  } catch {
    // AudioContext unavailable
  }
}

export function playKotAlert(soundEnabled: boolean) {
  if ('vibrate' in navigator) {
    try {
      navigator.vibrate([200, 100, 200]);
    } catch {
      // Vibration blocked
    }
  }
  if (!soundEnabled) return;
  try {
    unlockAudio();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    // Crisp two-tone kitchen service bell chime
    const playTone = (freq: number, start: number, duration: number) => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.32, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(start);
      osc.stop(start + duration);
    };

    playTone(880, now, 0.25);
    playTone(1174.66, now + 0.16, 0.45);
  } catch {
    // Silently ignore audio errors
  }
}

export function isToday(isoDate: string | null): boolean {
  if (!isoDate) return false;
  const d = new Date(isoDate);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}
