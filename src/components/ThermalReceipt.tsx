import type { Order, RestaurantSettings } from '../types/pos';
import { formatINR, formatTime } from '../lib/utils';
import type { AggregatedBillItem, BillTotals } from '../lib/utils';

interface ThermalReceiptProps {
  settings: RestaurantSettings;
  order: Order;
  items: AggregatedBillItem[];
  totals: BillTotals;
  customerName?: string;
  customerPhone?: string;
}

export function ThermalReceipt({
  settings,
  order,
  items,
  totals,
  customerName,
  customerPhone,
}: ThermalReceiptProps) {
  return (
    <div id="thermal-receipt-root" className="thermal-receipt">
      <div style={{ textAlign: 'center', marginBottom: '6px' }}>
        <div style={{ fontSize: '15px', fontWeight: 700, letterSpacing: '0.5px' }}>
          {settings.name.toUpperCase()}
        </div>
        <div style={{ fontSize: '10px' }}>{settings.address}</div>
        <div style={{ fontSize: '10px' }}>Ph: +91 {settings.phone}</div>
        {settings.gstin && <div style={{ fontSize: '10px' }}>GSTIN: {settings.gstin}</div>}
      </div>

      <div style={{ borderTop: '1px dashed #000', borderBottom: '1px dashed #000', padding: '4px 0', margin: '4px 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>Bill #{order.order_number}</span>
          <span>{order.order_type === 'takeaway' ? 'TAKEAWAY' : `TABLE: ${order.table_label}`}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>{new Date().toLocaleDateString('en-IN')}</span>
          <span>{formatTime(new Date().toISOString())}</span>
        </div>
        {(customerName || customerPhone) && (
          <div>Guest: {customerName || '—'} {customerPhone ? `(${customerPhone})` : ''}</div>
        )}
      </div>

      <table style={{ width: '100%', borderCollapse: 'collapse', margin: '4px 0' }}>
        <thead>
          <tr style={{ borderBottom: '1px dashed #000' }}>
            <th style={{ textAlign: 'left', paddingBottom: '2px' }}>Item</th>
            <th style={{ textAlign: 'right', paddingBottom: '2px' }}>Qty</th>
            <th style={{ textAlign: 'right', paddingBottom: '2px' }}>Amt</th>
          </tr>
        </thead>
        <tbody>
          {items.map((it) => (
            <tr key={it.key}>
              <td style={{ paddingTop: '3px', paddingRight: '4px' }}>{it.item_name}</td>
              <td style={{ textAlign: 'right', paddingTop: '3px', verticalAlign: 'top' }}>
                {it.quantity}
              </td>
              <td style={{ textAlign: 'right', paddingTop: '3px', verticalAlign: 'top' }}>
                {it.total.toFixed(0)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div style={{ borderTop: '1px dashed #000', paddingTop: '4px', marginTop: '4px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>Subtotal</span>
          <span>{formatINR(totals.subtotal, true)}</span>
        </div>
        {totals.discountAmount > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Discount</span>
            <span>-{formatINR(totals.discountAmount, true)}</span>
          </div>
        )}
        {order.gst_percent > 0 && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>CGST ({order.gst_percent / 2}%)</span>
              <span>{formatINR(totals.cgst, true)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>SGST ({order.gst_percent / 2}%)</span>
              <span>{formatINR(totals.sgst, true)}</span>
            </div>
          </>
        )}
        {Math.abs(totals.roundOff) > 0.001 && (
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span>Round Off</span>
            <span>{totals.roundOff >= 0 ? '+' : ''}{totals.roundOff.toFixed(2)}</span>
          </div>
        )}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontWeight: 700,
            fontSize: '14px',
            borderTop: '1px solid #000',
            borderBottom: '1px solid #000',
            padding: '4px 0',
            marginTop: '4px',
          }}
        >
          <span>GRAND TOTAL</span>
          <span>{formatINR(totals.grandTotal)}</span>
        </div>
        {order.payment_mode && (
          <div style={{ textAlign: 'center', marginTop: '4px', fontSize: '10px' }}>
            Paid via {order.payment_mode.toUpperCase()}
          </div>
        )}
      </div>

      <div style={{ textAlign: 'center', marginTop: '8px', fontSize: '10px' }}>
        <div>*** Thank You! Visit Again ***</div>
        <div>Powered by RasoiPOS</div>
      </div>
    </div>
  );
}
