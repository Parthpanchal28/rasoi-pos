import { useEffect, useState } from 'react';
import { LogOut, RefreshCw, UtensilsCrossed } from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { ToastProvider } from './context/ToastContext';
import { PosProvider, usePos } from './context/PosContext';
import type { AppScreen, OrderType, Profile } from './types/pos';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { SupabaseAuthLogin } from './components/SupabaseAuthLogin';
import { SetupWizard } from './components/SetupWizard';
import { BottomNav } from './components/BottomNav';
import { TablesScreen } from './screens/TablesScreen';
import { PosOrderScreen } from './screens/PosOrderScreen';
import { KitchenDisplayScreen } from './screens/KitchenDisplayScreen';
import { BillingScreen } from './screens/BillingScreen';
import { AdminScreen } from './screens/AdminScreen';

function PosAppShell() {
  const { state, isLiveSupabase, isSyncing, refreshNow } = usePos();
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [screen, setScreen] = useState<AppScreen>('tables');

  // Track Supabase Auth session cleanly
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null);
      if (data.session?.user) {
        const email = data.session.user.email ?? 'Admin';
        setProfile({
          id: data.session.user.id,
          full_name: email.split('@')[0],
          role: 'admin',
          pin: '',
        });
      }
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) {
        const email = nextSession.user.email ?? 'Admin';
        setProfile({
          id: nextSession.user.id,
          full_name: email.split('@')[0],
          role: 'admin',
          pin: '',
        });
      } else {
        setProfile(null);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  // Active order context for POS and Billing screens
  const [posContext, setPosContext] = useState<{
    orderType: OrderType;
    tableId: string | null;
    existingOrderId: string | null;
  }>({
    orderType: 'dine_in',
    tableId: 't-1',
    existingOrderId: null,
  });
  const [billingOrderId, setBillingOrderId] = useState<string | null>(null);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm font-semibold text-slate-500">Checking session...</div>
      </div>
    );
  }

  if (!profile) {
    return (
      <SupabaseAuthLogin
        onOwnerSuccess={() => {
          setScreen('tables');
        }}
        onStaffSuccess={(staffProfile) => {
          setProfile(staffProfile);
          setScreen(staffProfile.role === 'kitchen' ? 'kds' : 'tables');
        }}
      />
    );
  }

  if (!state.isInitialized && profile.role === 'admin') {
    return (
      <SetupWizard
        onComplete={(owner) => {
          setProfile(owner);
          setScreen('admin');
        }}
      />
    );
  }

  const currentScreen: AppScreen = profile.role === 'kitchen' ? 'kds' : screen;

  const openTablePos = (tableId: string) => {
    const tbl = state.tables.find((t) => t.id === tableId);
    setPosContext({
      orderType: 'dine_in',
      tableId,
      existingOrderId: tbl?.active_order_id ?? null,
    });
    setScreen('pos');
  };

  const startTakeaway = () => {
    setPosContext({ orderType: 'takeaway', tableId: null, existingOrderId: null });
    setScreen('pos');
  };

  const openTakeawayOrder = (orderId: string) => {
    setPosContext({ orderType: 'takeaway', tableId: null, existingOrderId: orderId });
    setScreen('pos');
  };

  const openBill = (orderId: string) => {
    setBillingOrderId(orderId);
    setScreen('billing');
  };

  const screenTitle: Record<AppScreen, string> = {
    tables: 'Tables & Running Orders',
    pos: 'Order / POS',
    kds: 'Live Kitchen (KOT)',
    billing: 'Billing & Settlement',
    admin: 'Admin Dashboard',
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Compact Sticky App Header (with Android/iOS status bar safe area) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 pt-safe print:hidden">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-orange-600 text-white flex items-center justify-center shrink-0">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-extrabold text-slate-900 truncate leading-tight">
                {screenTitle[currentScreen]}
              </h1>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isLiveSupabase ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                <span className="truncate capitalize">
                  {profile.role} • {profile.full_name.split(' ')[0]}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isLiveSupabase && (
              <button
                onClick={() => void refreshNow()}
                className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition"
                title="Sync Now"
                aria-label="Sync Now"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin text-orange-600' : ''}`} />
              </button>
            )}
            <button
              onClick={() => {
                if (session && supabase) {
                  void supabase.auth.signOut();
                }
                setProfile(null);
              }}
              className="min-h-[40px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 shrink-0 transition"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main
        className={`flex-1 w-full mx-auto px-3.5 pt-4 ${
          currentScreen === 'kds' ? 'max-w-6xl' : 'max-w-3xl'
        }`}
      >
        {currentScreen === 'tables' && (
          <TablesScreen
            onOpenTablePos={openTablePos}
            onOpenTableBill={openBill}
            onStartTakeaway={startTakeaway}
            onOpenTakeawayOrder={openTakeawayOrder}
          />
        )}

        {currentScreen === 'pos' && (
          <PosOrderScreen
            orderType={posContext.orderType}
            tableId={posContext.tableId}
            existingOrderId={posContext.existingOrderId}
            staffName={profile.full_name}
            onBack={() => setScreen('tables')}
            onGoToBill={openBill}
            onKotSent={() => setScreen('tables')}
          />
        )}

        {currentScreen === 'kds' && <KitchenDisplayScreen />}

        {currentScreen === 'billing' && (
          <BillingScreen
            orderId={billingOrderId}
            onSelectOrder={setBillingOrderId}
            onBackToTables={() => setScreen('tables')}
          />
        )}

        {currentScreen === 'admin' && <AdminScreen />}
      </main>

      <BottomNav
        role={profile.role}
        activeScreen={currentScreen}
        onNavigate={(next) => {
          setScreen(next);
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <PosProvider tenantKey="active_session">
        <PosAppShell />
      </PosProvider>
    </ToastProvider>
  );
}
