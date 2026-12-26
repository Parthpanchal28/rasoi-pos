import { ChefHat, LayoutGrid, ReceiptText, Settings2, ShoppingBag } from 'lucide-react';
import type { AppScreen, UserRole } from '../types/pos';
import { usePos } from '../context/PosContext';

interface BottomNavProps {
  role: UserRole;
  activeScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
}

export function BottomNav({ role, activeScreen, onNavigate }: BottomNavProps) {
  const { pendingKotCount } = usePos();

  if (role === 'kitchen') return null;

  const items: { id: AppScreen; label: string; icon: typeof LayoutGrid; badge?: number }[] =
    role === 'admin'
      ? [
          { id: 'tables', label: 'Tables', icon: LayoutGrid },
          { id: 'pos', label: 'Order', icon: ShoppingBag },
          { id: 'kds', label: 'Kitchen', icon: ChefHat, badge: pendingKotCount },
          { id: 'billing', label: 'Bill', icon: ReceiptText },
          { id: 'admin', label: 'Admin', icon: Settings2 },
        ]
      : [
          { id: 'tables', label: 'Tables', icon: LayoutGrid },
          { id: 'pos', label: 'Order', icon: ShoppingBag },
          { id: 'billing', label: 'Bill', icon: ReceiptText },
        ];

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 pb-safe print:hidden"
      aria-label="Primary Navigation"
    >
      <div className={`max-w-3xl mx-auto grid ${items.length === 5 ? 'grid-cols-5' : 'grid-cols-3'}`}>
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeScreen === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`relative flex flex-col items-center justify-center min-h-[56px] gap-0.5 text-[11px] font-semibold transition-colors ${
                active ? 'text-orange-600' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <span className="relative">
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.5]' : ''}`} />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {item.badge}
                  </span>
                )}
              </span>
              <span>{item.label}</span>
              {active && (
                <span className="absolute top-0 inset-x-3 h-0.5 rounded-full bg-orange-600" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
