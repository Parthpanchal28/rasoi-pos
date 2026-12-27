import { useState } from 'react';
import { LogOut, RefreshCw, UtensilsCrossed } from 'lucide-react';
import { ToastProvider } from './context/ToastContext';
import { PosProvider, usePos } from './context/PosContext';
import type { AppScreen, OrderType, Profile } from './types/pos';
import { AuthHome } from './components/AuthHome';
import { SetupWizard } from './components/SetupWizard';
import { BottomNav } from './components/BottomNav';
import { TablesScreen } from './screens/TablesScreen';
import { PosOrderScreen } from './screens/PosOrderScreen';
import { KitchenDisplayScreen } from './screens/KitchenDisplayScreen';
import { BillingScreen } from './screens/BillingScreen';
import { AdminScreen } from './screens/AdminScreen';

function PosAppShell() {
  const { state, isLiveSupabase, isSyncing, refreshNow } = usePos();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [screen, setScreen] = useState<AppScreen>('tables');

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

  const [showSetupWizard, setShowSetupWizard] = useState(false);

  if (showSetupWizard) {
    return (
      <SetupWizard
        onComplete={(owner) => {
          setShowSetupWizard(false);
          setProfile(owner);
          setScreen('admin');
        }}
      />
    );
  }

  if (!profile) {
    return (
      <AuthHome
        onLoginSuccess={(p) => {
          setProfile(p);
          setScreen(p.role === 'kitchen' ? 'kds' : 'tables');
        }}
        onStartNewAccount={() => {
          setShowSetupWizard(true);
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
              onClick={() => setProfile(null)}
              className="min-h-[40px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 shrink-0 transition"
              title="Switch Role / Logout"
            >
              <LogOut className="w-3.5 h-3.5" />
              Switch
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
      <PosProvider>
        <PosAppShell />
      </PosProvider>
    </ToastProvider>
  );
}
