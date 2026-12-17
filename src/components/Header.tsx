import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  Database,
  Moon,
  Plus,
  Sun,
  Wallet,
} from 'lucide-react';
import { CloudSyncStatus } from '../hooks/useFinanceData';
import { ThemePreference } from '../types/finance';
import { formatMonthLabel } from '../utils/currency';

interface HeaderProps {
  selectedMonth: string;
  onChangeMonth: (delta: number) => void;
  theme: ThemePreference;
  onToggleTheme: () => void;
  onOpenBackup: () => void;
  onOpenCloudSync: () => void;
  cloudStatus: CloudSyncStatus;
  onOpenNewEntry: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  selectedMonth,
  onChangeMonth,
  theme,
  onToggleTheme,
  onOpenBackup,
  onOpenCloudSync,
  cloudStatus,
  onOpenNewEntry,
}) => {
  const isDark = theme === 'dark';
  const isCloudSynced = cloudStatus === 'synced';

  return (
    <header className="app-header">
      <div className="header-inner">
        <div className="brand">
          <div className="brand-icon" aria-hidden="true">
            <Wallet size={20} />
          </div>
          <div>
            <h1 className="brand-title">Minhas Finanças</h1>
            <p className="brand-subtitle">Controle pessoal de despesas, baixas e crédito</p>
          </div>
        </div>

        <div className="month-switcher" role="group" aria-label="Selecionar mês">
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => onChangeMonth(-1)}
            aria-label="Mês anterior"
            title="Mês anterior"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="month-label" aria-live="polite">
            {formatMonthLabel(selectedMonth)}
          </span>
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => onChangeMonth(1)}
            aria-label="Próximo mês"
            title="Próximo mês"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-icon"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Ativar tema claro' : 'Ativar tema escuro'}
            title={isDark ? 'Tema claro' : 'Tema escuro'}
          >
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          <button
            type="button"
            className="btn"
            onClick={onOpenCloudSync}
            title={isCloudSynced ? 'Nuvem sincronizada em tempo real' : 'Conectar sincronização na nuvem'}
          >
            {isCloudSynced ? (
              <Cloud size={17} className="text-success" />
            ) : (
              <CloudOff size={17} />
            )}
            <span className="hide-mobile">{isCloudSynced ? 'Nuvem' : 'Conectar'}</span>
          </button>

          <button
            type="button"
            className="btn"
            onClick={onOpenBackup}
            title="Backup, exportar Excel/JSON e opções do mês"
          >
            <Database size={17} />
            <span className="hide-mobile">Backup</span>
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={onOpenNewEntry}
          >
            <Plus size={18} />
            <span>Novo</span>
          </button>
        </div>
      </div>
    </header>
  );
};
