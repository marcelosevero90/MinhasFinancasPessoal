import React from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BarChart3,
  Bot,
  Calculator,
  CreditCard,
  LayoutDashboard,
  Lightbulb,
} from 'lucide-react';

export type TabKey =
  | 'dashboard'
  | 'expenses'
  | 'cards'
  | 'incomes'
  | 'report'
  | 'suggestions'
  | 'simulator'
  | 'ai';

interface NavigationProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  pendingExpensesCount: number;
  alertsCount: number;
}

const NAV_ITEMS: Array<{ key: TabKey; label: string; icon: React.ComponentType<{ size?: number }> }> = [
  { key: 'dashboard', label: 'Resumo', icon: LayoutDashboard },
  { key: 'expenses', label: 'Despesas', icon: ArrowDownCircle },
  { key: 'cards', label: 'Cartões', icon: CreditCard },
  { key: 'incomes', label: 'Receitas', icon: ArrowUpCircle },
  { key: 'report', label: 'Relatório', icon: BarChart3 },
  { key: 'simulator', label: 'Simular', icon: Calculator },
  { key: 'suggestions', label: 'Sugestões', icon: Lightbulb },
  { key: 'ai', label: 'Chat IA', icon: Bot },
];

export const Navigation: React.FC<NavigationProps> = ({
  activeTab,
  onSelectTab,
  pendingExpensesCount,
  alertsCount,
}) => {
  const getBadge = (key: TabKey) => {
    if (key === 'expenses' && pendingExpensesCount > 0) {
      return { count: pendingExpensesCount, alert: true };
    }
    if (key === 'suggestions' && alertsCount > 0) {
      return { count: alertsCount, alert: true };
    }
    return null;
  };

  return (
    <>
      <nav className="desktop-nav" aria-label="Navegação principal">
        <div className="desktop-nav-inner">
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
            const badge = getBadge(key);
            return (
              <button
                key={key}
                type="button"
                className="nav-tab"
                aria-current={activeTab === key ? 'page' : undefined}
                onClick={() => onSelectTab(key)}
              >
                <Icon size={18} />
                <span>{label}</span>
                {badge && (
                  <span className={`nav-badge ${badge.alert ? 'nav-badge-alert' : ''}`}>
                    {badge.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      <nav className="mobile-bottom-nav" aria-label="Navegação móvel">
        {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
          const badge = getBadge(key);
          return (
            <button
              key={key}
              type="button"
              className="mobile-nav-btn"
              aria-current={activeTab === key ? 'page' : undefined}
              onClick={() => onSelectTab(key)}
            >
              <Icon size={20} />
              <span>{label}</span>
              {badge && <span className="mobile-nav-badge">{badge.count}</span>}
            </button>
          );
        })}
      </nav>
    </>
  );
};
