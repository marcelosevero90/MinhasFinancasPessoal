import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, CreditCard, FileSpreadsheet, Printer } from 'lucide-react';
import { CATEGORY_MAP } from '../data/categories';
import { exportMonthCSV, exportYearCSV } from '../services/storage';
import { AppData, CreditCardAccount, FinancialSummary, MonthData } from '../types/finance';
import {
  calculateAnnualReport,
  calculatePaymentMethodBreakdown,
  getEffectivePaidAmount,
} from '../utils/calculations';
import { formatBRL, formatMonthLabel, roundMoney } from '../utils/currency';

interface ReportViewProps {
  appData: AppData;
  currentMonth: MonthData;
  summary: FinancialSummary;
  creditCards?: CreditCardAccount[];
  onSelectMonth: (monthKey: string) => void;
  onNotify: (msg: string) => void;
}

type ReportScope = 'monthly' | 'annual';

function downloadCSV(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export const ReportView: React.FC<ReportViewProps> = ({
  appData,
  currentMonth,
  summary,
  creditCards,
  onSelectMonth,
  onNotify,
}) => {
  const currentYear = Number.parseInt(currentMonth.monthKey.slice(0, 4), 10) || new Date().getFullYear();
  const [scope, setScope] = useState<ReportScope>('monthly');
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);

  useEffect(() => {
    setSelectedYear(currentYear);
  }, [currentYear]);

  const annualReport = useMemo(
    () => calculateAnnualReport(appData, selectedYear),
    [appData, selectedYear],
  );

  const paymentBreakdown = useMemo(
    () => calculatePaymentMethodBreakdown(currentMonth, creditCards),
    [currentMonth, creditCards],
  );

  const topExpenses = useMemo(
    () =>
      currentMonth.entries
        .filter((e) => e.type === 'expense' && e.amount > 0)
        .slice()
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 10),
    [currentMonth.entries],
  );

  const maxAnnualVal = Math.max(
    1,
    ...annualReport.months.flatMap((m) => [m.totalIncome, m.totalExpense]),
  );

  const handleExport = () => {
    if (scope === 'monthly') {
      const csv = exportMonthCSV(currentMonth);
      downloadCSV(`relatorio-${currentMonth.monthKey}.csv`, csv);
      onNotify('Relatório mensal exportado em CSV!');
    } else {
      const csv = exportYearCSV(appData, selectedYear);
      downloadCSV(`relatorio-anual-${selectedYear}.csv`, csv);
      onNotify(`Relatório anual ${selectedYear} exportado em CSV!`);
    }
  };

  return (
    <div className="page-stack">
      {/* Barra de controle do relatório */}
      <section className="card report-toolbar">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div className="pills-row" role="group" aria-label="Tipo de relatório">
            <button
              type="button"
              className="pill"
              aria-pressed={scope === 'monthly'}
              onClick={() => setScope('monthly')}
            >
              Relatório Mensal ({formatMonthLabel(currentMonth.monthKey)})
            </button>
            <button
              type="button"
              className="pill"
              aria-pressed={scope === 'annual'}
              onClick={() => setScope('annual')}
            >
              Visão Anual (12 meses)
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }} className="no-print">
            {scope === 'annual' && (
              <div className="month-switcher" style={{ width: 'auto' }}>
                <button
                  type="button"
                  className="btn btn-icon btn-sm"
                  onClick={() => setSelectedYear((y) => y - 1)}
                  aria-label="Ano anterior"
                >
                  <ChevronLeft size={16} />
                </button>
                <span style={{ fontWeight: 700, paddingInline: '0.5rem', fontSize: '0.9rem' }}>
                  {selectedYear}
                </span>
                <button
                  type="button"
                  className="btn btn-icon btn-sm"
                  onClick={() => setSelectedYear((y) => y + 1)}
                  aria-label="Próximo ano"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}

            <button type="button" className="btn btn-sm" onClick={handleExport}>
              <FileSpreadsheet size={15} />
              <span>Exportar CSV</span>
            </button>

            <button type="button" className="btn btn-sm btn-primary" onClick={() => window.print()}>
              <Printer size={15} />
              <span>Imprimir / PDF</span>
            </button>
          </div>
        </div>
      </section>

      {scope === 'monthly' ? (
        <>
          {/* KPIs do relatório mensal */}
          <section className="kpi-grid" aria-label="Resumo mensal">
            <article className="kpi-card">
              <div className="kpi-top">Receitas</div>
              <div className="kpi-value text-success">{formatBRL(summary.totalIncome)}</div>
              <div className="kpi-sub">
                <span>Recebido: {formatBRL(summary.receivedIncome)}</span>
                <span>{summary.receivedPercent}%</span>
              </div>
            </article>
            <article className="kpi-card">
              <div className="kpi-top">Despesas</div>
              <div className="kpi-value text-danger">{formatBRL(summary.totalExpense)}</div>
              <div className="kpi-sub">
                <span>Pago: {formatBRL(summary.paidExpense)}</span>
                <span>Falta: {formatBRL(summary.pendingExpense)}</span>
              </div>
            </article>
            <article className="kpi-card">
              <div className="kpi-top">Saldo Previsto</div>
              <div className={`kpi-value ${summary.balance >= 0 ? 'text-success' : 'text-danger'}`}>
                {formatBRL(summary.balance)}
              </div>
              <div className="kpi-sub">
                <span>Margem: {summary.savingsRate.toFixed(1)}%</span>
              </div>
            </article>
            <article className="kpi-card">
              <div className="kpi-top">Saldo em Caixa</div>
              <div className={`kpi-value ${summary.realizedBalance >= 0 ? 'text-success' : 'text-danger'}`}>
                {formatBRL(summary.realizedBalance)}
              </div>
              <div className="kpi-sub">
                <span>No crédito: {formatBRL(summary.creditCardTotal)}</span>
              </div>
            </article>
          </section>

          {/* Tabela por Categoria */}
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">Resumo por Categoria — {formatMonthLabel(currentMonth.monthKey)}</h2>
            </div>

            {summary.byCategory.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-soft)', fontSize: '0.9rem' }}>
                Nenhuma despesa lançada neste mês ainda.
              </p>
            ) : (
              <div tabIndex={0} role="region" aria-label="Tabela de despesas por categoria" className="table-wrapper">
                <table className="report-table">
                  <thead>
                    <tr>
                      <th>Categoria</th>
                      <th>Itens</th>
                      <th className="num-col">Previsto</th>
                      <th className="num-col">Já Pago</th>
                      <th className="num-col">Pendente</th>
                      <th className="num-col">% Gastos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.byCategory.map((cat) => {
                      const pending = roundMoney(Math.max(0, cat.total - cat.paid));
                      return (
                        <tr key={cat.categoryId}>
                          <td>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                              <span className="category-dot" style={{ background: cat.color }} />
                              {cat.name}
                            </span>
                          </td>
                          <td>{cat.count}</td>
                          <td className="num-col">{formatBRL(cat.total)}</td>
                          <td className="num-col text-success">{formatBRL(cat.paid)}</td>
                          <td className={`num-col ${pending > 0 ? 'text-danger' : ''}`}>
                            {formatBRL(pending)}
                          </td>
                          <td className="num-col">{cat.percentOfExpense.toFixed(1)}%</td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td><strong>Total</strong></td>
                      <td>—</td>
                      <td className="num-col"><strong>{formatBRL(summary.totalExpense)}</strong></td>
                      <td className="num-col text-success"><strong>{formatBRL(summary.paidExpense)}</strong></td>
                      <td className="num-col text-danger"><strong>{formatBRL(summary.pendingExpense)}</strong></td>
                      <td className="num-col"><strong>100%</strong></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>

          <div className="dashboard-two-col">
            {/* Formas de pagamento */}
            <section className="card">
              <div className="card-header">
                <h2 className="card-title">Por Forma de Pagamento</h2>
              </div>
              {paymentBreakdown.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--text-soft)', fontSize: '0.9rem' }}>
                  Sem lançamentos no mês.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {paymentBreakdown.map((item) => (
                    <div
                      key={item.key}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '0.55rem 0.75rem',
                        background: 'var(--surface-muted)',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '0.88rem',
                      }}
                    >
                      <div>
                        <strong>{item.label}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-soft)' }}>
                          {item.count} conta(s) • Baixado: {formatBRL(item.paid)}
                        </div>
                      </div>
                      <strong>{formatBRL(item.total)}</strong>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Top 10 Despesas */}
            <section className="card">
              <div className="card-header">
                <h2 className="card-title">Maiores Gastos do Mês</h2>
              </div>
              {topExpenses.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--text-soft)', fontSize: '0.9rem' }}>
                  Sem despesas lançadas.
                </p>
              ) : (
                <ol style={{ margin: 0, paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.88rem' }}>
                  {topExpenses.map((item) => {
                    const paid = getEffectivePaidAmount(item);
                    const cat = CATEGORY_MAP[item.categoryId]?.name ?? '';
                    return (
                      <li key={item.id}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                          <span>
                            <strong>{item.name}</strong>{' '}
                            <span style={{ color: 'var(--text-soft)', fontSize: '0.78rem' }}>({cat})</span>
                          </span>
                          <span style={{ whiteSpace: 'nowrap', fontWeight: 700 }}>
                            {formatBRL(item.amount)}
                            {paid >= item.amount ? ' ✓' : ''}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          </div>

          {/* Faturas de Cartão no Mês */}
          {summary.creditCardByCard.length > 0 && (
            <section className="card">
              <div className="card-header">
                <h2 className="card-title">
                  <CreditCard size={18} className="text-credit" />
                  <span>Faturas de Cartão no Mês</span>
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
                    <span className="text-credit" style={{ fontSize: '1.1rem', fontWeight: 800 }}>
                      {formatBRL(card.total)}
                    </span>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-soft)' }}>
                      {card.count} lançamento(s) • Já pago: {formatBRL(card.paid)}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      ) : (
        <>
          {/* KPIs Anuais */}
          <section className="kpi-grid" aria-label={`Resumo anual ${selectedYear}`}>
            <article className="kpi-card">
              <div className="kpi-top">Receitas {selectedYear}</div>
              <div className="kpi-value text-success">{formatBRL(annualReport.yearIncome)}</div>
              <div className="kpi-sub">
                <span>Média/mês: {formatBRL(annualReport.avgMonthlyIncome)}</span>
              </div>
            </article>
            <article className="kpi-card">
              <div className="kpi-top">Despesas {selectedYear}</div>
              <div className="kpi-value text-danger">{formatBRL(annualReport.yearExpense)}</div>
              <div className="kpi-sub">
                <span>Pago: {formatBRL(annualReport.yearPaidExpense)}</span>
              </div>
            </article>
            <article className="kpi-card">
              <div className="kpi-top">Saldo Acumulado</div>
              <div className={`kpi-value ${annualReport.yearBalance >= 0 ? 'text-success' : 'text-danger'}`}>
                {formatBRL(annualReport.yearBalance)}
              </div>
              <div className="kpi-sub">
                <span>Meses c/ dados: {annualReport.activeMonthsCount}/12</span>
              </div>
            </article>
            <article className="kpi-card">
              <div className="kpi-top">Média Mensal Gastos</div>
              <div className="kpi-value">{formatBRL(annualReport.avgMonthlyExpense)}</div>
              <div className="kpi-sub">
                <span>
                  Melhor mês: {annualReport.bestMonth ? `${annualReport.bestMonth.label}` : '—'}
                </span>
              </div>
            </article>
          </section>

          {/* Gráfico Anual 12 meses */}
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">Evolução Mensal — {selectedYear}</h2>
            </div>
            <div className="annual-chart-grid" aria-label="Gráfico mensal de receitas e despesas">
              {annualReport.months.map((m) => {
                const incH = Math.round((m.totalIncome / maxAnnualVal) * 110);
                const expH = Math.round((m.totalExpense / maxAnnualVal) * 110);
                return (
                  <button
                    key={m.monthKey}
                    type="button"
                    className="annual-bar-col"
                    onClick={() => onSelectMonth(m.monthKey)}
                    title={`${m.label}/${selectedYear} — Receitas: ${formatBRL(m.totalIncome)} | Despesas: ${formatBRL(m.totalExpense)}`}
                  >
                    <div className="annual-bars">
                      <span
                        className="annual-bar-inc"
                        style={{ height: `${m.totalIncome > 0 ? Math.max(4, incH) : 2}px` }}
                      />
                      <span
                        className="annual-bar-exp"
                        style={{ height: `${m.totalExpense > 0 ? Math.max(4, expH) : 2}px` }}
                      />
                    </div>
                    <span className="annual-bar-label">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Tabela Anual Jan-Dez */}
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">Comparativo Mês a Mês ({selectedYear})</h2>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-soft)' }}>
                Toque em um mês para abrir seus lançamentos
              </span>
            </div>
            <div tabIndex={0} role="region" aria-label="Tabela comparativa anual" className="table-wrapper">
              <table className="report-table">
                <thead>
                  <tr>
                    <th>Mês</th>
                    <th className="num-col">Receitas</th>
                    <th className="num-col">Despesas</th>
                    <th className="num-col">Já Pago</th>
                    <th className="num-col">Saldo</th>
                    <th className="num-col">Margem</th>
                  </tr>
                </thead>
                <tbody>
                  {annualReport.months.map((row) => (
                    <tr
                      key={row.monthKey}
                      style={{ opacity: row.hasData ? 1 : 0.55 }}
                    >
                      <td>
                        <button
                          type="button"
                          className="link-month-btn"
                          onClick={() => onSelectMonth(row.monthKey)}
                        >
                          {row.label}/{selectedYear}
                        </button>
                      </td>
                      <td className="num-col text-success">{formatBRL(row.totalIncome)}</td>
                      <td className="num-col text-danger">{formatBRL(row.totalExpense)}</td>
                      <td className="num-col">{formatBRL(row.paidExpense)}</td>
                      <td className={`num-col ${row.balance >= 0 ? 'text-success' : 'text-danger'}`}>
                        <strong>{formatBRL(row.balance)}</strong>
                      </td>
                      <td className="num-col">
                        {row.totalIncome > 0 ? `${row.savingsRate.toFixed(0)}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
