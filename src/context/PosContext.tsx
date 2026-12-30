import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CartItem,
  Customer,
  DiscountType,
  Kot,
  KotStatus,
  MenuCategory,
  MenuItem,
  Order,
  OrderType,
  PaymentMode,
  PosState,
  Profile,
  RestaurantSettings,
  SplitPaymentDetails,
} from '../types/pos';
import { EMPTY_STATE } from '../data/seed';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  setActiveRestaurantId,
  syncCategoryDelete,
  syncCategoryInsert,
  syncCustomerUpsert,
  syncInitialSetup,
  syncKotInsert,
  syncKotItemDone,
  syncKotStatus,
  syncMenuItemDelete,
  syncMenuItemInsert,
  syncMenuItemUpdate,
  syncOrderUpsert,
  syncProfileDelete,
  syncProfileInsert,
  syncProfilePinUpdate,
  syncTableDelete,
  syncTableInsert,
  syncTableUpdate,
} from '../lib/supabaseSync';
import { calculateBillTotals, playKotAlert, uid } from '../lib/utils';
import { useToast } from './ToastContext';

const STORAGE_KEY = 'rasoi_pos_prod_v1';
const CHANNEL_NAME = 'rasoi-pos-realtime';

interface SendKotPayload {
  orderType: OrderType;
  tableId: string | null;
  tableLabel: string;
  existingOrderId: string | null;
  items: CartItem[];
  createdBy: string;
}

interface SettleOrderPayload {
  orderId: string;
  discount: number;
  discountType: DiscountType;
  gstPercent: number;
  paymentMode: PaymentMode;
  splitDetails?: SplitPaymentDetails | null;
  customerName?: string;
  customerPhone?: string;
}

interface InitialSetupPayload {
  restaurantName: string;
  tagline: string;
  address: string;
  phone: string;
  gstin: string;
  defaultGstPercent: 0 | 5;
  tableCount: number;
  ownerName: string;
  ownerPhone: string;
  ownerPin: string;
  waiterName?: string;
  waiterPin?: string;
  kitchenName?: string;
  kitchenPin?: string;
}

interface PosContextValue {
  state: PosState;
  isLiveSupabase: boolean;
  isSyncing: boolean;
  refreshNow: () => Promise<void>;
  activeOrderForTable: (tableId: string) => Order | undefined;
  kotsForOrder: (orderId: string) => Kot[];
  pendingKotCount: number;
  completeInitialSetup: (payload: InitialSetupPayload) => Profile;
  sendKot: (payload: SendKotPayload) => Order;
  advanceKotStatus: (kotId: string, nextStatus: KotStatus) => void;
  toggleKotItemDone: (kotId: string, kotItemId: string) => void;
  cancelKot: (kotId: string, reason: string) => void;
  markTableBilling: (tableId: string) => void;
  updateOrderDraft: (orderId: string, patch: Partial<Pick<Order, 'discount' | 'discount_type' | 'gst_percent' | 'customer_id'>>) => void;
  settleOrder: (payload: SettleOrderPayload) => Order | null;
  upsertCustomer: (name: string, phone: string) => Customer | null;
  toggleMenuItemAvailability: (itemId: string) => void;
  addMenuItem: (item: Omit<MenuItem, 'id'>) => void;
  updateMenuItem: (itemId: string, patch: Partial<Omit<MenuItem, 'id'>>) => void;
  deleteMenuItem: (itemId: string) => void;
  addCategory: (name: string) => void;
  deleteCategory: (categoryId: string) => void;
  addTable: (label: string, seats: number) => void;
  deleteTable: (tableId: string) => void;
  addStaffProfile: (fullName: string, role: Profile['role'], pin: string, phone?: string) => void;
  deleteStaffProfile: (profileId: string) => void;
  updateSettings: (patch: Partial<RestaurantSettings>) => void;
  updateProfilePin: (profileId: string, pin: string) => void;
  resetDemoData: () => void;
}

const PosContext = createContext<PosContextValue | null>(null);

export function PosProvider({
  children,
  tenantKey = 'default',
}: {
  children: React.ReactNode;
  tenantKey?: string;
}) {
  const storageKey = `${STORAGE_KEY}_${tenantKey}`;
  const [state, setState] = useState<PosState>(() => {
    try {
      const raw = localStorage.getItem(`${STORAGE_KEY}_${tenantKey}`);
      if (!raw) return EMPTY_STATE;
      const parsed = JSON.parse(raw) as PosState;
      if (!parsed || typeof parsed.isInitialized !== 'boolean') return EMPTY_STATE;
      return parsed;
    } catch {
      return EMPTY_STATE;
    }
  });
  const [isSyncing, setIsSyncing] = useState(false);

  // Keep supabaseSync stamped with the active tenant's restaurant_id
  useEffect(() => {
    setActiveRestaurantId(tenantKey);
  }, [tenantKey]);

  // Switch cleanly to this tenant's isolated state whenever login changes
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) {
        setState(EMPTY_STATE);
        return;
      }
      const parsed = JSON.parse(raw) as PosState;
      setState(parsed && typeof parsed.isInitialized === 'boolean' ? parsed : EMPTY_STATE);
    } catch {
      setState(EMPTY_STATE);
    }
  }, [storageKey]);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const isRemoteUpdateRef = useRef(false);
  const prevPendingIdsRef = useRef<Set<string>>(
    new Set(state.kots.filter((k) => k.status === 'pending').map((k) => k.id))
  );
  const { showToast } = useToast();

  // Persist to tenant-isolated localStorage & broadcast to sibling tabs
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Storage full or unavailable
    }

    if (isRemoteUpdateRef.current) {
      isRemoteUpdateRef.current = false;
      return;
    }

    if (channelRef.current) {
      try {
        channelRef.current.postMessage({ type: 'SYNC_STATE', state });
      } catch {
        // Ignore broadcast errors
      }
    }
  }, [state]);

  // Trigger sound + vibration alert when a brand-new pending KOT arrives
  useEffect(() => {
    const currentPending = state.kots.filter((k) => k.status === 'pending');
    const prevSet = prevPendingIdsRef.current;
    const hasNewPending = currentPending.some((k) => !prevSet.has(k.id));
    if (hasNewPending) {
      playKotAlert(state.settings.soundAlertsEnabled);
    }
    prevPendingIdsRef.current = new Set(currentPending.map((k) => k.id));
  }, [state.kots, state.settings.soundAlertsEnabled]);

  // Listen to BroadcastChannel for live multi-tab sync
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(CHANNEL_NAME);
    channelRef.current = ch;
    ch.onmessage = (event) => {
      if (event.data?.type === 'SYNC_STATE' && event.data?.state) {
        isRemoteUpdateRef.current = true;
        setState(event.data.state as PosState);
      }
    };
    return () => {
      ch.close();
      channelRef.current = null;
    };
  }, []);

  const refreshRef = useRef<() => Promise<void>>(async () => {});
  // Prevent 3s polling from reverting a just-settled order or just-freed table before Supabase confirms write
  const settledOrderGuardRef = useRef<Map<string, number>>(new Map());
  const freedTableGuardRef = useRef<Map<string, number>>(new Map());

  const refreshNow = useCallback(async () => {
    await refreshRef.current();
  }, []);

  // Optional Supabase Realtime subscription + 3s live polling fallback when env vars are configured
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    const refreshFromSupabase = async () => {
      if (!supabase) return;
      setIsSyncing(true);
      try {
        const filterTenant = tenantKey && tenantKey !== 'default' && tenantKey !== 'active_session';
        const q = (table: string) => {
          const base = supabase!.from(table).select('*');
          return filterTenant ? base.eq('restaurant_id', tenantKey) : base;
        };

        const [tablesRes, catsRes, itemsRes, custsRes, ordersRes, kotsRes, kotItemsRes, profRes] =
          await Promise.all([
            q('restaurant_tables').order('sort_order'),
            q('menu_categories').order('sort_order'),
            q('menu_items'),
            q('customers'),
            q('orders').order('created_at', { ascending: false }),
            q('kots').order('created_at', { ascending: true }),
            supabase.from('kot_items').select('*'),
            q('profiles'),
          ]);

        if (tablesRes.data && catsRes.data && itemsRes.data && ordersRes.data && kotsRes.data) {
          const tableLabelMap = new Map<string, string>(
            tablesRes.data.map((t) => [t.id, t.label])
          );
          const kotItemsByKot = new Map<string, Kot['items']>();
          for (const ki of kotItemsRes.data ?? []) {
            const arr = kotItemsByKot.get(ki.kot_id) ?? [];
            arr.push({
              id: ki.id,
              kot_id: ki.kot_id,
              menu_item_id: ki.menu_item_id,
              item_name: ki.item_name,
              price: Number(ki.price),
              quantity: ki.quantity,
              notes: ki.notes ?? '',
              is_done: Boolean(ki.is_done),
              is_veg: Boolean(ki.is_veg),
            });
            kotItemsByKot.set(ki.kot_id, arr);
          }

          const nowMs = Date.now();
          // Clean up expired guards (>15s old)
          for (const [id, ts] of settledOrderGuardRef.current.entries()) {
            if (nowMs - ts > 15000) settledOrderGuardRef.current.delete(id);
          }
          for (const [id, ts] of freedTableGuardRef.current.entries()) {
            if (nowMs - ts > 15000) freedTableGuardRef.current.delete(id);
          }

          const hasRemoteProfiles = (profRes.data ?? []).length > 0;
          isRemoteUpdateRef.current = true;
          setState((prev) => ({
            ...prev,
            isInitialized: hasRemoteProfiles ? true : prev.isInitialized,
            profiles: hasRemoteProfiles ? (profRes.data as Profile[]) : prev.profiles,
            tables: tablesRes.data.map((t) => {
              const guardedFree = freedTableGuardRef.current.has(t.id);
              return {
                id: t.id,
                label: t.label,
                seats: t.seats ?? 4,
                status: guardedFree ? 'available' : t.status,
                active_order_id: guardedFree ? null : t.active_order_id,
                sort_order: t.sort_order ?? 0,
              };
            }),
            categories: catsRes.data as MenuCategory[],
            menuItems: itemsRes.data.map((m) => ({ ...m, price: Number(m.price) })),
            customers: (custsRes.data ?? []).map((c) => ({
              ...c,
              total_spent: Number(c.total_spent),
            })),
            orders: ordersRes.data.map((o) => {
              const guardedPaid = settledOrderGuardRef.current.has(o.id);
              return {
                ...o,
                status: guardedPaid ? 'paid' : o.status,
                table_label: o.table_id ? tableLabelMap.get(o.table_id) ?? 'Table' : 'Takeaway',
                subtotal: Number(o.subtotal),
                discount: Number(o.discount),
                gst_percent: Number(o.gst_percent),
                total: Number(o.total),
              };
            }),
            kots: kotsRes.data.map((k) => ({
              ...k,
              items: kotItemsByKot.get(k.id) ?? [],
            })),
            nextKotNumber:
              Math.max(0, ...kotsRes.data.map((k) => k.kot_number || 0)) + 1 || prev.nextKotNumber,
            nextOrderNumber:
              Math.max(0, ...ordersRes.data.map((o) => o.order_number || 0)) + 1 ||
              prev.nextOrderNumber,
          }));
        }
      } catch {
        // Silently keep local state if network fails
      } finally {
        setIsSyncing(false);
      }
    };

    refreshRef.current = refreshFromSupabase;
    refreshFromSupabase();

    // Live polling fallback (3s) so Android phones never miss a KOT even if WebSocket pauses
    const pollId = window.setInterval(refreshFromSupabase, 3000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshFromSupabase();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const sub = supabase
      .channel('pos-live-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'restaurant_tables' }, refreshFromSupabase)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, refreshFromSupabase)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kots' }, refreshFromSupabase)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kot_items' }, refreshFromSupabase)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_items' }, refreshFromSupabase)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'menu_categories' }, refreshFromSupabase)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, refreshFromSupabase)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'customers' }, refreshFromSupabase)
      .subscribe();

    return () => {
      window.clearInterval(pollId);
      document.removeEventListener('visibilitychange', onVisibility);
      supabase?.removeChannel(sub);
    };
  }, []);

  const activeOrderForTable = useCallback(
    (tableId: string) => {
      const table = state.tables.find((t) => t.id === tableId);
      if (!table?.active_order_id) return undefined;
      return state.orders.find((o) => o.id === table.active_order_id && o.status === 'open');
    },
    [state.tables, state.orders]
  );

  const kotsForOrder = useCallback(
    (orderId: string) =>
      state.kots
        .filter((k) => k.order_id === orderId)
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()),
    [state.kots]
  );

  const pendingKotCount = useMemo(
    () => state.kots.filter((k) => k.status === 'pending' || k.status === 'preparing').length,
    [state.kots]
  );

  const sendKot = useCallback(
    (payload: SendKotPayload): Order => {
      const now = new Date().toISOString();
      const kotId = uid('kot');
      const itemsSubtotal = payload.items.reduce((sum, it) => sum + it.price * it.quantity, 0);

      let resultOrder!: Order;

      const kotToSync: Kot = {
        id: kotId,
        order_id: payload.existingOrderId ?? '',
        kot_number: state.nextKotNumber,
        status: 'pending',
        created_at: now,
        updated_at: now,
        items: payload.items.map((it) => ({
          id: uid('ki'),
          kot_id: kotId,
          menu_item_id: it.menu_item_id,
          item_name: it.item_name,
          price: it.price,
          quantity: it.quantity,
          notes: it.notes,
          is_done: false,
          is_veg: it.is_veg,
        })),
      };

      setState((prev) => {
        const kotNumber = prev.nextKotNumber;
        const kot: Kot = { ...kotToSync, kot_number: kotNumber };

        let nextOrders = [...prev.orders];
        let nextTables = [...prev.tables];
        let nextOrderNumber = prev.nextOrderNumber;

        if (payload.existingOrderId) {
          kot.order_id = payload.existingOrderId;
          nextOrders = nextOrders.map((o) => {
            if (o.id !== payload.existingOrderId) return o;
            const newSubtotal = o.subtotal + itemsSubtotal;
            const calc = calculateBillTotals(newSubtotal, o.discount, o.discount_type, o.gst_percent);
            const updated: Order = { ...o, subtotal: newSubtotal, total: calc.grandTotal };
            resultOrder = updated;
            return updated;
          });
          if (payload.tableId) {
            nextTables = nextTables.map((t) =>
              t.id === payload.tableId ? { ...t, status: 'occupied', active_order_id: payload.existingOrderId } : t
            );
          }
        } else {
          const newOrderId = uid('ord');
          kot.order_id = newOrderId;
          const calc = calculateBillTotals(
            itemsSubtotal,
            0,
            'flat',
            prev.settings.defaultGstPercent
          );
          const newOrder: Order = {
            id: newOrderId,
            order_number: prev.nextOrderNumber,
            table_id: payload.tableId,
            table_label: payload.tableLabel,
            order_type: payload.orderType,
            customer_id: null,
            status: 'open',
            subtotal: itemsSubtotal,
            discount: 0,
            discount_type: 'flat',
            gst_percent: prev.settings.defaultGstPercent,
            total: calc.grandTotal,
            payment_mode: null,
            created_by: payload.createdBy,
            created_at: now,
            paid_at: null,
          };
          resultOrder = newOrder;
          nextOrderNumber += 1;
          nextOrders = [newOrder, ...nextOrders];

          if (payload.tableId) {
            nextTables = nextTables.map((t) =>
              t.id === payload.tableId ? { ...t, status: 'occupied', active_order_id: newOrderId } : t
            );
          }
        }

        // Sync to Supabase cloud in proper FK order (Order -> Table -> KOT -> KOT Items)
        const orderForSync = resultOrder;
        const kotForSync = { ...kot };
        if (orderForSync) {
          void syncOrderUpsert(orderForSync).then(() => {
            if (payload.tableId) {
              void syncTableUpdate(payload.tableId, {
                status: 'occupied',
                active_order_id: orderForSync.id,
              });
            }
            void syncKotInsert(kotForSync);
          });
        }

        return {
          ...prev,
          orders: nextOrders,
          tables: nextTables,
          kots: [...prev.kots, kot],
          nextKotNumber: kotNumber + 1,
          nextOrderNumber,
        };
      });

      showToast(
        `KOT sent to kitchen for ${payload.orderType === 'takeaway' ? 'Takeaway' : payload.tableLabel}!`,
        'success'
      );

      // Fallback return shape if React defers state updater
      return (
        resultOrder ?? {
          id: payload.existingOrderId ?? 'pending',
          order_number: state.nextOrderNumber,
          table_id: payload.tableId,
          table_label: payload.tableLabel,
          order_type: payload.orderType,
          customer_id: null,
          status: 'open',
          subtotal: itemsSubtotal,
          discount: 0,
          discount_type: 'flat',
          gst_percent: state.settings.defaultGstPercent,
          total: Math.round(itemsSubtotal),
          payment_mode: null,
          created_by: payload.createdBy,
          created_at: now,
          paid_at: null,
        }
      );
    },
    [showToast, state.nextOrderNumber, state.settings.defaultGstPercent]
  );

  const advanceKotStatus = useCallback(
    (kotId: string, nextStatus: KotStatus) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        kots: prev.kots.map((k) =>
          k.id === kotId
            ? {
                ...k,
                status: nextStatus,
                updated_at: now,
                items: nextStatus === 'ready' ? k.items.map((i) => ({ ...i, is_done: true })) : k.items,
              }
            : k
        ),
      }));
      void syncKotStatus(kotId, nextStatus);
      showToast(`Ticket marked ${nextStatus.toUpperCase()}`, 'info');
    },
    [showToast]
  );

  const toggleKotItemDone = useCallback((kotId: string, kotItemId: string) => {
    setState((prev) => ({
      ...prev,
      kots: prev.kots.map((k) => {
        if (k.id !== kotId) return k;
        const nextItems = k.items.map((it) => {
          if (it.id !== kotItemId) return it;
          const nextDone = !it.is_done;
          void syncKotItemDone(kotItemId, nextDone);
          return { ...it, is_done: nextDone };
        });
        return {
          ...k,
          items: nextItems,
          updated_at: new Date().toISOString(),
        };
      }),
    }));
  }, []);

  const cancelKot = useCallback(
    (kotId: string, reason: string) => {
      const now = new Date().toISOString();
      setState((prev) => {
        const target = prev.kots.find((k) => k.id === kotId);
        if (!target || target.status === 'cancelled') return prev;
        const cancelledAmount = target.items.reduce((sum, i) => sum + i.price * i.quantity, 0);

        const nextKots = prev.kots.map((k) =>
          k.id === kotId ? { ...k, status: 'cancelled' as KotStatus, cancel_reason: reason, updated_at: now } : k
        );
        const nextOrders = prev.orders.map((o) => {
          if (o.id !== target.order_id) return o;
          const newSub = Math.max(0, o.subtotal - cancelledAmount);
          const calc = calculateBillTotals(newSub, o.discount, o.discount_type, o.gst_percent);
          return { ...o, subtotal: newSub, total: calc.grandTotal };
        });

        return { ...prev, kots: nextKots, orders: nextOrders };
      });
      void syncKotStatus(kotId, 'cancelled', reason);
      showToast('KOT cancelled & logged', 'info');
    },
    [showToast]
  );

  const markTableBilling = useCallback((tableId: string) => {
    setState((prev) => ({
      ...prev,
      tables: prev.tables.map((t) =>
        t.id === tableId && t.status === 'occupied' ? { ...t, status: 'billing' } : t
      ),
    }));
    void syncTableUpdate(tableId, { status: 'billing' });
  }, []);

  const updateOrderDraft = useCallback(
    (
      orderId: string,
      patch: Partial<Pick<Order, 'discount' | 'discount_type' | 'gst_percent' | 'customer_id'>>
    ) => {
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          const merged = { ...o, ...patch };
          const calc = calculateBillTotals(
            merged.subtotal,
            merged.discount,
            merged.discount_type,
            merged.gst_percent
          );
          return { ...merged, total: calc.grandTotal };
        }),
      }));
    },
    []
  );

  const upsertCustomer = useCallback((name: string, phone: string): Customer | null => {
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (cleanPhone.length !== 10) return null;
    const cleanName = name.trim() || 'Guest';

    let matched: Customer | null = null;
    setState((prev) => {
      const existing = prev.customers.find((c) => c.phone === cleanPhone);
      if (existing) {
        matched = { ...existing, name: cleanName || existing.name };
        return {
          ...prev,
          customers: prev.customers.map((c) => (c.id === existing.id ? matched! : c)),
        };
      }
      const created: Customer = {
        id: uid('cust'),
        name: cleanName,
        phone: cleanPhone,
        total_visits: 0,
        total_spent: 0,
        last_visit_at: null,
      };
      matched = created;
      return { ...prev, customers: [created, ...prev.customers] };
    });
    return matched;
  }, []);

  const settleOrder = useCallback(
    (payload: SettleOrderPayload): Order | null => {
      const now = new Date().toISOString();
      let settled: Order | null = null;

      setState((prev) => {
        const ord = prev.orders.find((o) => o.id === payload.orderId);
        if (!ord) return prev;

        const calc = calculateBillTotals(
          ord.subtotal,
          payload.discount,
          payload.discountType,
          payload.gstPercent
        );

        let customerId = ord.customer_id;
        let nextCustomers = [...prev.customers];
        const cleanPhone = (payload.customerPhone ?? '').replace(/\D/g, '').slice(-10);

        if (cleanPhone.length === 10) {
          const existing = nextCustomers.find((c) => c.phone === cleanPhone);
          if (existing) {
            customerId = existing.id;
            nextCustomers = nextCustomers.map((c) =>
              c.id === existing.id
                ? {
                    ...c,
                    name: payload.customerName?.trim() || c.name,
                    total_visits: c.total_visits + 1,
                    total_spent: c.total_spent + calc.grandTotal,
                    last_visit_at: now,
                  }
                : c
            );
          } else {
            const newCust: Customer = {
              id: uid('cust'),
              name: payload.customerName?.trim() || 'Guest',
              phone: cleanPhone,
              total_visits: 1,
              total_spent: calc.grandTotal,
              last_visit_at: now,
            };
            customerId = newCust.id;
            nextCustomers = [newCust, ...nextCustomers];
          }
        }

        const updatedOrder: Order = {
          ...ord,
          customer_id: customerId,
          status: 'paid',
          discount: payload.discount,
          discount_type: payload.discountType,
          gst_percent: payload.gstPercent,
          total: calc.grandTotal,
          payment_mode: payload.paymentMode,
          split_details: payload.paymentMode === 'split' ? payload.splitDetails ?? null : null,
          paid_at: now,
        };
        settled = updatedOrder;

        const nextOrders = prev.orders.map((o) => (o.id === ord.id ? updatedOrder : o));
        const nextTables = ord.table_id
          ? prev.tables.map((t) =>
              t.id === ord.table_id ? { ...t, status: 'available' as const, active_order_id: null } : t
            )
          : prev.tables;

        // Guard against 3s polling reverting this order/table while write is in flight
        settledOrderGuardRef.current.set(ord.id, Date.now());
        if (ord.table_id) {
          freedTableGuardRef.current.set(ord.table_id, Date.now());
        }

        if (customerId) {
          const custObj = nextCustomers.find((c) => c.id === customerId);
          if (custObj) void syncCustomerUpsert(custObj);
        }
        void syncOrderUpsert(updatedOrder);
        if (ord.table_id) {
          void syncTableUpdate(ord.table_id, { status: 'available', active_order_id: null });
        }

        return {
          ...prev,
          orders: nextOrders,
          tables: nextTables,
          customers: nextCustomers,
        };
      });

      showToast('Bill settled & table freed!', 'success');
      return settled;
    },
    [showToast]
  );

  const toggleMenuItemAvailability = useCallback(
    (itemId: string) => {
      setState((prev) => {
        const target = prev.menuItems.find((m) => m.id === itemId);
        if (!target) return prev;
        const nextAvail = !target.is_available;
        void syncMenuItemUpdate(itemId, { is_available: nextAvail });
        showToast(
          `${target.name} marked ${nextAvail ? 'In Stock' : '86 / Out of Stock'}`,
          nextAvail ? 'success' : 'info'
        );
        return {
          ...prev,
          menuItems: prev.menuItems.map((m) =>
            m.id === itemId ? { ...m, is_available: nextAvail } : m
          ),
        };
      });
    },
    [showToast]
  );

  const addMenuItem = useCallback(
    (item: Omit<MenuItem, 'id'>) => {
      const created: MenuItem = { ...item, id: uid('m') };
      setState((prev) => ({
        ...prev,
        menuItems: [...prev.menuItems, created],
      }));
      void syncMenuItemInsert(created);
      showToast(`${item.name} added to menu`, 'success');
    },
    [showToast]
  );

  const updateMenuItem = useCallback(
    (itemId: string, patch: Partial<Omit<MenuItem, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        menuItems: prev.menuItems.map((m) => (m.id === itemId ? { ...m, ...patch } : m)),
      }));
      void syncMenuItemUpdate(itemId, patch);
      showToast('Menu item updated', 'success');
    },
    [showToast]
  );

  const deleteMenuItem = useCallback(
    (itemId: string) => {
      setState((prev) => ({
        ...prev,
        menuItems: prev.menuItems.filter((m) => m.id !== itemId),
      }));
      void syncMenuItemDelete(itemId);
      showToast('Menu item deleted', 'info');
    },
    [showToast]
  );

  const addCategory = useCallback(
    (name: string) => {
      const clean = name.trim();
      if (!clean) return;
      const created: MenuCategory = {
        id: uid('cat'),
        name: clean,
        sort_order: state.categories.length + 1,
      };
      setState((prev) => ({
        ...prev,
        categories: [...prev.categories, created],
      }));
      void syncCategoryInsert(created);
      showToast(`Category "${clean}" added`, 'success');
    },
    [showToast, state.categories.length]
  );

  const deleteCategory = useCallback(
    (categoryId: string) => {
      setState((prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== categoryId),
        menuItems: prev.menuItems.filter((m) => m.category_id !== categoryId),
      }));
      void syncCategoryDelete(categoryId);
      showToast('Category removed', 'info');
    },
    [showToast]
  );

  const updateSettings = useCallback((patch: Partial<RestaurantSettings>) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const updateProfilePin = useCallback(
    (profileId: string, pin: string) => {
      setState((prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) => (p.id === profileId ? { ...p, pin } : p)),
      }));
      void syncProfilePinUpdate(profileId, pin);
      showToast('PIN updated', 'success');
    },
    [showToast]
  );

  const completeInitialSetup = useCallback(
    (payload: InitialSetupPayload): Profile => {
      const ownerProfile: Profile = {
        id: uid('prof'),
        full_name: payload.ownerName.trim(),
        role: 'admin',
        pin: payload.ownerPin.trim(),
        phone: payload.ownerPhone.trim(),
      };

      const profiles: Profile[] = [ownerProfile];
      if (payload.waiterName?.trim() && payload.waiterPin?.trim().length === 4) {
        profiles.push({
          id: uid('prof'),
          full_name: payload.waiterName.trim(),
          role: 'waiter',
          pin: payload.waiterPin.trim(),
        });
      }
      if (payload.kitchenName?.trim() && payload.kitchenPin?.trim().length === 4) {
        profiles.push({
          id: uid('prof'),
          full_name: payload.kitchenName.trim(),
          role: 'kitchen',
          pin: payload.kitchenPin.trim(),
        });
      }

      const count = Math.max(0, Math.min(50, payload.tableCount));
      const tables = Array.from({ length: count }, (_, idx) => ({
        id: uid('tbl'),
        label: `T${idx + 1}`,
        seats: 4,
        status: 'available' as const,
        active_order_id: null,
        sort_order: idx + 1,
      }));

      const freshState: PosState = {
        isInitialized: true,
        settings: {
          name: payload.restaurantName.trim(),
          tagline: payload.tagline.trim(),
          address: payload.address.trim(),
          phone: payload.phone.trim(),
          gstin: payload.gstin.trim().toUpperCase(),
          defaultGstPercent: payload.defaultGstPercent,
          soundAlertsEnabled: true,
        },
        profiles,
        tables,
        categories: [],
        menuItems: [],
        customers: [],
        orders: [],
        kots: [],
        nextKotNumber: 1,
        nextOrderNumber: 1,
      };

      setState(freshState);
      void syncInitialSetup(profiles, tables);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(freshState));
      } catch {
        // Ignore storage error
      }
      showToast(`${payload.restaurantName} is ready! Add your menu to start billing.`, 'success');
      return ownerProfile;
    },
    [showToast]
  );

  const addTable = useCallback(
    (label: string, seats: number) => {
      const clean = label.trim().toUpperCase();
      if (!clean) return;
      const newTable = {
        id: uid('tbl'),
        label: clean,
        seats: Math.max(1, seats || 4),
        status: 'available' as const,
        active_order_id: null,
        sort_order: state.tables.length + 1,
      };
      setState((prev) => ({
        ...prev,
        tables: [...prev.tables, newTable],
      }));
      void syncTableInsert(newTable);
      showToast(`Table ${clean} added`, 'success');
    },
    [showToast, state.tables.length]
  );

  const deleteTable = useCallback(
    (tableId: string) => {
      setState((prev) => ({
        ...prev,
        tables: prev.tables.filter((t) => t.id !== tableId),
      }));
      void syncTableDelete(tableId);
      showToast('Table removed', 'info');
    },
    [showToast]
  );

  const addStaffProfile = useCallback(
    (fullName: string, role: Profile['role'], pin: string, phone?: string) => {
      const cleanName = fullName.trim();
      const cleanPin = pin.replace(/\D/g, '').slice(0, 4);
      if (!cleanName || cleanPin.length !== 4) return;
      const newProfile: Profile = {
        id: uid('prof'),
        full_name: cleanName,
        role,
        pin: cleanPin,
        phone: phone?.trim(),
      };
      setState((prev) => ({
        ...prev,
        profiles: [...prev.profiles, newProfile],
      }));
      void syncProfileInsert(newProfile);
      showToast(`${cleanName} added as ${role}`, 'success');
    },
    [showToast]
  );

  const deleteStaffProfile = useCallback(
    (profileId: string) => {
      setState((prev) => ({
        ...prev,
        profiles: prev.profiles.filter((p) => p.id !== profileId),
      }));
      void syncProfileDelete(profileId);
      showToast('Staff member removed', 'info');
    },
    [showToast]
  );

  const resetDemoData = useCallback(() => {
    setState(EMPTY_STATE);
    localStorage.removeItem(STORAGE_KEY);
    showToast('All data cleared. Starting fresh.', 'info');
  }, [showToast]);

  return (
    <PosContext.Provider
      value={{
        state,
        isLiveSupabase: isSupabaseConfigured,
        isSyncing,
        refreshNow,
        activeOrderForTable,
        kotsForOrder,
        pendingKotCount,
        completeInitialSetup,
        sendKot,
        advanceKotStatus,
        toggleKotItemDone,
        cancelKot,
        markTableBilling,
        updateOrderDraft,
        settleOrder,
        upsertCustomer,
        toggleMenuItemAvailability,
        addMenuItem,
        updateMenuItem,
        deleteMenuItem,
        addCategory,
        deleteCategory,
        addTable,
        deleteTable,
        addStaffProfile,
        deleteStaffProfile,
        updateSettings,
        updateProfilePin,
        resetDemoData,
      }}
    >
      {children}
    </PosContext.Provider>
  );
}

export function usePos() {
  const ctx = useContext(PosContext);
  if (!ctx) throw new Error('usePos must be used within PosProvider');
  return ctx;
}
