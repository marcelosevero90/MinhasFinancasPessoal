import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowRight,
  ArrowUpCircle,
  CheckCircle2,
  CreditCard,
  Info,
  PiggyBank,
  TrendingUp,
} from 'lucide-react';
import { AppData, FinancialSummary, MonthData, Suggestion } from '../types/finance';
import { formatBRL, formatShortMonthLabel, roundMoney, shiftMonthKey } from '../utils/currency';
import { TabKey } from './Navigation';

interface DashboardViewProps {
  summary: FinancialSummary;
  suggestions: Suggestion[];
  currentMonth: MonthData;
  appData: AppData;
  onNavigate: (tab: TabKey) => void;
  onOpenNewEntry: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  summary,
  suggestions,
  currentMonth,
  appData,
  onNavigate,
  onOpenNewEntry,
}) => {
  const recentMonths = useMemo(
    () =>
      [-3, -2, -1, 0].map((delta) => {
        const key = shiftMonthKey(currentMonth.monthKey, delta);
        const month = appData.months[key];
        const income = month
          ? roundMoney(
              month.entries
                .filter((e) => e.type === 'income')
                .reduce((acc, e) => acc + Math.max(0, e.amount), 0),
            )
          : 0;
        const expense = month
          ? roundMoney(
              month.entries
                .filter((e) => e.type === 'expense')
                .reduce((acc, e) => acc + Math.max(0, e.amount), 0),
            )
          : 0;
        return { key, label: formatShortMonthLabel(key), income, expense };
      }),
    [appData.months, currentMonth.monthKey],
  );

  const maxChartVal = Math.max(1, ...recentMonths.flatMap((m) => [m.income, m.expense]));

  const severityIcon = (sev: Suggestion['severity']) => {
    if (sev === 'danger' || sev === 'warning') return <AlertTriangle size={16} />;
    if (sev === 'success') return <CheckCircle2 size={16} />;
    return <Info size={16} />;
  };

  return (
    <div className="page-stack">
      {/* 4 KPI Cards */}
      <section className="kpi-grid" aria-label="Indicadores do mês">
        <article className="kpi-card">
          <div className="kpi-top">
            <span>Receitas do Mês</span>
            <ArrowUpCircle size={18} className="text-success" />
          </div>
          <div className="kpi-value text-success">{formatBRL(summary.totalIncome)}</div>
          <div className="progress-track" aria-hidden="true">
            <div
              className="progress-fill"
              style={{ width: `${summary.receivedPercent}%`, background: 'var(--success)' }}
            />
          </div>
          <div className="kpi-sub">
            <span>Já recebido: <strong>{formatBRL(summary.receivedIncome)}</strong></span>
            <span>{summary.receivedPercent}%</span>
          </div>
        </article>

        <article className="kpi-card">
          <div className="kpi-top">
            <span>Despesas do Mês</span>
            <ArrowDownCircle size={18} className="text-danger" />
          </div>
          <div className="kpi-value text-danger">{formatBRL(summary.totalExpense)}</div>
          <div className="progress-track" aria-hidden="true">
            <div
              className="progress-fill"
              style={{ width: `${summary.paidPercent}%`, background: 'var(--primary)' }}
            />
          </div>
          <div className="kpi-sub">
            <span>Baixado: <strong>{formatBRL(summary.paidExpense)}</strong></span>
            <span>Falta: <strong>{formatBRL(summary.pendingExpense)}</strong></span>
          </div>
        </article>

        <article className="kpi-card">
          <div className="kpi-top">
            <span>Saldo Real em Caixa</span>
            <PiggyBank size={18} style={{ color: 'var(--primary)' }} />
          </div>
          <div className={`kpi-value ${summary.realizedBalance >= 0 ? 'text-success' : 'text-danger'}`}>
            {formatBRL(summary.realizedBalance)}
          </div>
          <div className="kpi-sub">
            <span>Saldo previsto: <strong>{formatBRL(summary.balance)}</strong></span>
            <span>Margem: <strong>{summary.savingsRate.toFixed(0)}%</strong></span>
          </div>
        </article>

        <article className="kpi-card">
          <div className="kpi-top">
            <span>Comprometimento & Crédito</span>
            <CreditCard size={18} className="text-credit" />
          </div>
          <div
            className={`kpi-value ${
              summary.incomeCommitment > 90
                ? 'text-danger'
                : summary.incomeCommitment > 75
                  ? 'text-warning'
                  : ''
            }`}
          >
            {summary.totalIncome > 0 ? `${summary.incomeCommitment.toFixed(0)}%` : '—'}
          </div>
          <div className="kpi-sub">
            <span>No crédito: <strong className="text-credit">{formatBRL(summary.creditCardTotal)}</strong></span>
            <span>Score: <strong>{summary.healthScore}/100</strong></span>
          </div>
        </article>
      </section>

      {/* Atalho rápido se o mês ainda está zerado */}
      {summary.totalIncome === 0 && summary.totalExpense === 0 && (
        <section className="card" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
          <div>
            <h2 className="card-title">Sua planilha já está carregada!</h2>
            <p style={{ margin: '0.35rem 0 0', color: 'var(--text-muted)', fontSize: '0.92rem' }}>
              Todos os seus 46 itens de despesa e 9 fontes de receita já estão cadastrados. Lance os valores e dê baixa conforme for pagando.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button type="button" className="btn btn-primary" onClick={() => onNavigate('expenses')}>
              Lançar Despesas
            </button>
            <button type="button" className="btn" onClick={() => onNavigate('incomes')}>
              Lançar Receitas
            </button>
            <button type="button" className="btn" onClick={onOpenNewEntry}>
              + Novo Lançamento
            </button>
          </div>
        </section>
      )}

      {/* Gráficos e distribuições */}
      <div className="dashboard-two-col">
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Despesas por Categoria</h2>
            <button type="button" className="btn btn-sm" onClick={() => onNavigate('expenses')}>
              <span>Ver todas</span>
              <ArrowRight size={15} />
            </button>
          </div>

          {summary.byCategory.length === 0 ? (
            <p style={{ color: 'var(--text-soft)', margin: 0, fontSize: '0.9rem' }}>
              Lance valores na aba Despesas para visualizar a distribuição por categoria.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
              {summary.byCategory.map((cat) => (
                <div key={cat.categoryId} style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', fontSize: '0.88rem' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                      <span className="category-dot" style={{ background: cat.color }} />
                      {cat.name}
                    </span>
                    <span style={{ fontWeight: 700 }}>
                      {formatBRL(cat.total)}{' '}
                      <span style={{ color: 'var(--text-soft)', fontWeight: 500 }}>
                        ({cat.percentOfExpense.toFixed(0)}%)
                      </span>
                    </span>
                  </div>
                  <div className="progress-track" aria-hidden="true">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${Math.min(100, cat.percentOfExpense)}%`,
                        background: cat.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <h2 className="card-title">
              <TrendingUp size={18} />
              <span>Receitas × Despesas (4 meses)</span>
            </h2>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: '0.75rem',
              alignItems: 'end',
              height: '185px',
              paddingTop: '1rem',
            }}
          >
            {recentMonths.map((m) => {
              const incHeight = Math.round((m.income / maxChartVal) * 125);
              const expHeight = Math.round((m.expense / maxChartVal) * 125);
              return (
                <div
                  key={m.key}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '0.45rem',
                    height: '100%',
                    justifyContent: 'flex-end',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: '6px', height: '130px' }}>
                    <div
                      title={`Receitas ${m.label}: ${formatBRL(m.income)}`}
                      style={{
                        width: '18px',
                        height: `${Math.max(4, incHeight)}px`,
                        background: 'var(--success)',
                        borderRadius: '6px 6px 0 0',
                      }}
                    />
                    <div
                      title={`Despesas ${m.label}: ${formatBRL(m.expense)}`}
                      style={{
                        width: '18px',
                        height: `${Math.max(4, expHeight)}px`,
                        background: 'var(--danger)',
                        borderRadius: '6px 6px 0 0',
                      }}
                    />
                  </div>
                  <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    {m.label}
                  </span>
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', marginTop: '0.75rem', fontSize: '0.82rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span className="category-dot" style={{ background: 'var(--success)' }} /> Receitas
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span className="category-dot" style={{ background: 'var(--danger)' }} /> Despesas
            </span>
          </div>
        </section>
      </div>

      {/* Cartões de Crédito utilizados no mês */}
      {summary.creditCardByCard.length > 0 && (
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">
              <CreditCard size={18} className="text-credit" />
              <span>Compras e Baixas no Cartão de Crédito</span>
            </h2>
            <strong className="text-credit">{formatBRL(summary.creditCardTotal)}</strong>
          </div>
          <div className="kpi-grid">
            {summary.creditCardByCard.map((card) => (
              <div
                key={card.cardName}
                style={{
                  background: 'var(--surface-muted)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '0.8rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.25rem',
                }}
              >
                <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>{card.cardName}</span>
                <span className="text-credit" style={{ fontSize: '1.15rem', fontWeight: 800 }}>
                  {formatBRL(card.total)}
                </span>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-soft)' }}>
                  {card.count} lançamento(s) • Já baixado: {formatBRL(card.paid)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Principais Sugestões */}
      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Sugestões Inteligentes</h2>
          <button type="button" className="btn btn-sm btn-soft-primary" onClick={() => onNavigate('suggestions')}>
            <span>Ver diagnóstico completo</span>
            <ArrowRight size={15} />
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {suggestions.slice(0, 3).map((sug) => (
            <article key={sug.id} className="suggestion-card" data-severity={sug.severity}>
              <div className="suggestion-head">
                <h3 className="suggestion-title">
                  {severityIcon(sug.severity)}
                  <span>{sug.title}</span>
                </h3>
                {sug.metric && <span className="badge">{sug.metric}</span>}
              </div>
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)' }}>{sug.message}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
