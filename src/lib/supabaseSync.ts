import { supabase } from './supabase';
import type {
  Customer,
  Kot,
  MenuCategory,
  MenuItem,
  Order,
  Profile,
  RestaurantTable,
} from '../types/pos';

let activeRestaurantId: string | null = null;

export function setActiveRestaurantId(id: string | null) {
  activeRestaurantId = id && id !== 'default' && id !== 'active_session' ? id : null;
}

function withTenant<T extends Record<string, unknown>>(row: T): T & { restaurant_id?: string } {
  return activeRestaurantId ? { ...row, restaurant_id: activeRestaurantId } : row;
}

function warnIfError(action: string, error: unknown) {
  if (error) {
    console.warn(`[Supabase sync] ${action} failed:`, error);
  }
}

export async function syncInitialSetup(
  profiles: Profile[],
  tables: RestaurantTable[]
) {
  if (!supabase) return;
  try {
    if (profiles.length > 0) {
      const { error } = await supabase.from('profiles').insert(
        profiles.map((p) =>
          withTenant({
            id: p.id,
            full_name: p.full_name,
            role: p.role,
            pin: p.pin,
            phone: p.phone || null,
          })
        )
      );
      warnIfError('insert profiles', error);
    }
    if (tables.length > 0) {
      const { error } = await supabase.from('restaurant_tables').insert(
        tables.map((t) =>
          withTenant({
            id: t.id,
            label: t.label,
            seats: t.seats,
            status: t.status,
            active_order_id: t.active_order_id,
            sort_order: t.sort_order,
          })
        )
      );
      warnIfError('insert tables', error);
    }
  } catch (err) {
    warnIfError('syncInitialSetup', err);
  }
}

export async function syncProfileInsert(p: Profile) {
  if (!supabase) return;
  const { error } = await supabase.from('profiles').insert(
    withTenant({
      id: p.id,
      full_name: p.full_name,
      role: p.role,
      pin: p.pin,
      phone: p.phone || null,
    })
  );
  warnIfError('insert profile', error);
}

export async function syncProfilePinUpdate(id: string, pin: string) {
  if (!supabase) return;
  const { error } = await supabase.from('profiles').update({ pin }).eq('id', id);
  warnIfError('update profile pin', error);
}

export async function syncProfileDelete(id: string) {
  if (!supabase) return;
  const { error } = await supabase.from('profiles').delete().eq('id', id);
  warnIfError('delete profile', error);
}

export async function syncTableInsert(t: RestaurantTable) {
  if (!supabase) return;
  const { error } = await supabase.from('restaurant_tables').insert(
    withTenant({
      id: t.id,
      label: t.label,
      seats: t.seats,
      status: t.status,
      active_order_id: t.active_order_id,
      sort_order: t.sort_order,
    })
  );
  warnIfError('insert table', error);
}

export async function syncTableUpdate(id: string, patch: Partial<RestaurantTable>) {
  if (!supabase) return;
  const { error } = await supabase.from('restaurant_tables').update(patch).eq('id', id);
  warnIfError('update table', error);
}

export async function syncTableDelete(id: string) {
  if (!supabase) return;
  const { error } = await supabase.from('restaurant_tables').delete().eq('id', id);
  warnIfError('delete table', error);
}

export async function syncCategoryInsert(c: MenuCategory) {
  if (!supabase) return;
  const { error } = await supabase.from('menu_categories').insert(
    withTenant({
      id: c.id,
      name: c.name,
      sort_order: c.sort_order,
    })
  );
  warnIfError('insert category', error);
}

export async function syncCategoryDelete(id: string) {
  if (!supabase) return;
  const { error } = await supabase.from('menu_categories').delete().eq('id', id);
  warnIfError('delete category', error);
}

export async function syncMenuItemInsert(m: MenuItem) {
  if (!supabase) return;
  const { error } = await supabase.from('menu_items').insert(
    withTenant({
      id: m.id,
      category_id: m.category_id,
      name: m.name,
      price: m.price,
      is_veg: m.is_veg,
      is_available: m.is_available,
    })
  );
  warnIfError('insert menu_item', error);
}

export async function syncMenuItemUpdate(id: string, patch: Partial<MenuItem>) {
  if (!supabase) return;
  const { error } = await supabase.from('menu_items').update(patch).eq('id', id);
  warnIfError('update menu_item', error);
}

export async function syncMenuItemDelete(id: string) {
  if (!supabase) return;
  const { error } = await supabase.from('menu_items').delete().eq('id', id);
  warnIfError('delete menu_item', error);
}

export async function syncOrderUpsert(o: Order): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('orders').upsert(
    withTenant({
      id: o.id,
      order_number: o.order_number,
      table_id: o.table_id,
      order_type: o.order_type,
      customer_id: o.customer_id,
      status: o.status,
      subtotal: o.subtotal,
      discount: o.discount,
      discount_type: o.discount_type,
      gst_percent: o.gst_percent,
      total: o.total,
      payment_mode: o.payment_mode,
      split_details: o.split_details ?? null,
      created_by: o.created_by ?? null,
      created_at: o.created_at,
      paid_at: o.paid_at,
    })
  );
  if (error) {
    warnIfError('upsert order', error);
    return error.message;
  }
  return null;
}

export async function syncKotInsert(k: Kot): Promise<string | null> {
  if (!supabase) return null;
  const { error: kotErr } = await supabase.from('kots').upsert(
    withTenant({
      id: k.id,
      order_id: k.order_id,
      kot_number: k.kot_number,
      status: k.status,
      cancel_reason: k.cancel_reason ?? null,
      created_at: k.created_at,
      updated_at: k.updated_at,
    })
  );
  if (kotErr) {
    warnIfError('insert kot', kotErr);
    return kotErr.message;
  }

  if (k.items.length > 0) {
    const rows = k.items.map((it) => ({
      id: it.id,
      kot_id: it.kot_id,
      menu_item_id: it.menu_item_id || null,
      item_name: it.item_name,
      price: it.price,
      quantity: it.quantity,
      notes: it.notes || null,
      is_done: it.is_done,
      is_veg: it.is_veg,
    }));
    const { error: itemsErr } = await supabase.from('kot_items').upsert(rows);
    if (itemsErr) {
      warnIfError('insert kot_items (retrying without menu_item_id FK)', itemsErr);
      // Retry with null menu_item_id so item_name/price/qty still reach the Kitchen immediately
      const fallbackRows = rows.map((r) => ({ ...r, menu_item_id: null }));
      const { error: retryErr } = await supabase.from('kot_items').upsert(fallbackRows);
      if (retryErr) {
        warnIfError('insert kot_items retry', retryErr);
        return retryErr.message;
      }
    }
  }
  return null;
}

export async function syncKotStatus(id: string, status: Kot['status'], cancelReason?: string) {
  if (!supabase) return;
  const patch: Record<string, unknown> = { status };
  if (cancelReason !== undefined) patch.cancel_reason = cancelReason;
  const { error } = await supabase.from('kots').update(patch).eq('id', id);
  warnIfError('update kot status', error);
}

export async function syncKotItemDone(id: string, isDone: boolean) {
  if (!supabase) return;
  const { error } = await supabase.from('kot_items').update({ is_done: isDone }).eq('id', id);
  warnIfError('update kot_item is_done', error);
}

export async function syncCustomerUpsert(c: Customer) {
  if (!supabase) return;
  const { error } = await supabase.from('customers').upsert(
    withTenant({
      id: c.id,
      name: c.name,
      phone: c.phone,
      total_visits: c.total_visits,
      total_spent: c.total_spent,
      last_visit_at: c.last_visit_at,
    })
  );
  warnIfError('upsert customer', error);
}
