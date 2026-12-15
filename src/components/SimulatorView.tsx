import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Plus,
  RotateCcw,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { AppData } from '../types/finance';
import { formatBRL, formatMonthLabel, parseBRL, roundMoney, shiftMonthKey } from '../utils/currency';
import { projectFutureMonths, SimulatedPlanItem } from '../utils/simulation';

interface SimulatorViewProps {
  appData: AppData;
  selectedMonth: string;
  plans: SimulatedPlanItem[];
  onAddPlan: (plan: SimulatedPlanItem) => void;
  onRemovePlan: (id: string) => void;
  onClearPlans: () => void;
}

export const SimulatorView: React.FC<SimulatorViewProps> = ({
  appData,
  selectedMonth,
  plans,
  onAddPlan,
  onRemovePlan,
  onClearPlans,
}) => {
  const [description, setDescription] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [installments, setInstallments] = useState<number>(6);
  const [startMonthKey, setStartMonthKey] = useState<string>(() => shiftMonthKey(selectedMonth, 1));
  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  const [horizonMonths, setHorizonMonths] = useState<number>(12);
  const [formError, setFormError] = useState('');

  const monthOptions = useMemo(() => {
    return Array.from({ length: 13 }, (_, idx) => {
      const mKey = shiftMonthKey(selectedMonth, idx);
      return { value: mKey, label: formatMonthLabel(mKey) };
    });
  }, [selectedMonth]);

  const draftAmount = parseBRL(amountInput);

  // Pré-visualização combina planos salvos + o rascunho atual (se valor > 0)
  const effectivePlans = useMemo(() => {
    if (draftAmount > 0) {
      const draftItem: SimulatedPlanItem = {
        id: '__draft__',
        description: description.trim() || (kind === 'expense' ? 'Compra simulada' : 'Receita simulada'),
        totalAmount: draftAmount,
        installments,
        startMonthKey,
        kind,
      };
      return [...plans, draftItem];
    }
    return plans;
  }, [plans, draftAmount, description, installments, startMonthKey, kind]);

  const projection = useMemo(
    () => projectFutureMonths(appData, selectedMonth, horizonMonths, effectivePlans),
    [appData, selectedMonth, horizonMonths, effectivePlans],
  );

  const handleAddToScenario = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftAmount <= 0) {
      setFormError('Informe um valor maior que R$ 0,00 para adicionar ao cenário.');
      return;
    }
    onAddPlan({
      id: `sim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      description: description.trim() || (kind === 'expense' ? 'Compra simulada' : 'Receita simulada'),
      totalAmount: draftAmount,
      installments,
      startMonthKey,
      kind,
    });
    setDescription('');
    setAmountInput('');
    setFormError('');
  };

  const monthlyDraftValue = draftAmount > 0 ? roundMoney(draftAmount / Math.max(1, installments)) : 0;
  const diffCumulative = roundMoney(projection.finalCumulativeSimulated - projection.finalCumulativeBase);

  return (
    <div className="page-stack">
      {/* Formulário de Simulação */}
      <section className="card">
        <div className="card-header" style={{ marginBlockEnd: '0.75rem' }}>
          <div>
            <h2 className="card-title">
              <Calculator size={19} className="text-primary" />
              <span>Simulador de Saldo para Planos Futuros</span>
            </h2>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.84rem', color: 'var(--text-soft)' }}>
              Simule compras parceladas ou receitas futuras sem alterar seus lançamentos reais. A tabela abaixo atualiza em tempo real conforme você digita.
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <label htmlFor="sim-horizon" className="form-label" style={{ margin: 0, whiteSpace: 'nowrap' }}>
              Horizonte:
            </label>
            <select
              id="sim-horizon"
              className="select"
              style={{ width: 'auto', minHeight: '36px' }}
              value={horizonMonths}
              onChange={(e) => setHorizonMonths(Number(e.target.value))}
            >
              <option value={6}>6 meses</option>
              <option value={12}>12 meses</option>
              <option value={18}>18 meses</option>
              <option value={24}>24 meses</option>
            </select>
          </div>
        </div>

        <form onSubmit={handleAddToScenario} style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }} noValidate>
          <div className="card-form-grid">
            <div className="form-field">
              <label htmlFor="sim-kind" className="form-label">Tipo</label>
              <select
                id="sim-kind"
                className="select"
                value={kind}
                onChange={(e) => setKind(e.target.value === 'income' ? 'income' : 'expense')}
              >
                <option value="expense">Compra / Despesa</option>
                <option value="income">Receita Extra</option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="sim-desc" className="form-label">Descrição do plano</label>
              <input
                id="sim-desc"
                type="text"
                className="input"
                placeholder="Ex.: Geladeira, Viagem, Notebook..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="sim-amount" className="form-label">Valor total (R$) *</label>
              <input
                id="sim-amount"
                type="text"
                inputMode="decimal"
                className="input"
                placeholder="Ex.: 3.600,00"
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  if (formError) setFormError('');
                }}
              />
            </div>

            <div className="form-field">
              <label htmlFor="sim-installments" className="form-label">Parcelas</label>
              <select
                id="sim-installments"
                className="select"
                value={installments}
                onChange={(e) => setInstallments(Number(e.target.value))}
              >
                <option value={1}>1x (à vista)</option>
                {Array.from({ length: 35 }, (_, idx) => idx + 2).map((n) => (
                  <option key={n} value={n}>
                    {n}x
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="sim-start" className="form-label">Mês inicial</label>
              <select
                id="sim-start"
                className="select"
                value={startMonthKey}
                onChange={(e) => setStartMonthKey(e.target.value)}
              >
                {monthOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field" style={{ justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                <Plus size={16} />
                <span>Fixar no cenário</span>
              </button>
            </div>
          </div>

          {draftAmount > 0 && (
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              Pré-visualização ativa: {installments}x de <strong>{formatBRL(monthlyDraftValue)}</strong>/mês a partir de{' '}
              <strong>{formatMonthLabel(startMonthKey)}</strong>
            </div>
          )}

          {formError && (
            <div className="text-danger" role="alert" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
              {formError}
            </div>
          )}
        </form>

        {plans.length > 0 && (
          <div style={{ marginTop: '0.9rem', paddingTop: '0.75rem', borderTop: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <strong style={{ fontSize: '0.86rem' }}>Itens fixados no cenário ({plans.length})</strong>
              <button type="button" className="btn btn-sm" onClick={onClearPlans}>
                <RotateCcw size={13} />
                <span>Limpar cenário</span>
              </button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
              {plans.map((p) => (
                <span
                  key={p.id}
                  className="badge"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.35rem 0.6rem',
                    background: p.kind === 'expense' ? 'var(--danger-soft)' : 'var(--success-soft)',
                  }}
                >
                  <span>
                    {p.description}: {formatBRL(p.totalAmount)} ({p.installments}x)
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemovePlan(p.id)}
                    aria-label={`Remover simulação ${p.description}`}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      color: 'inherit',
                      display: 'inline-flex',
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Resumo Comparativo */}
      <section className="settlement-banner" aria-label="Resumo da simulação">
        <div className="settlement-metric">
          <span className="settlement-label">Saldo Acumulado Atual ({horizonMonths}m)</span>
          <span className={`settlement-num ${projection.finalCumulativeBase >= 0 ? 'text-success' : 'text-danger'}`}>
            {formatBRL(projection.finalCumulativeBase)}
          </span>
        </div>

        <div className="settlement-metric">
          <span className="settlement-label">Saldo Acumulado Simulado</span>
          <span className={`settlement-num ${projection.finalCumulativeSimulated >= 0 ? 'text-success' : 'text-danger'}`}>
            {formatBRL(projection.finalCumulativeSimulated)}
          </span>
        </div>

        <div className="settlement-metric">
          <span className="settlement-label">Impacto no Período</span>
          <span className={`settlement-num ${diffCumulative >= 0 ? 'text-success' : 'text-danger'}`}>
            {diffCumulative >= 0 ? `+${formatBRL(diffCumulative)}` : formatBRL(diffCumulative)}
          </span>
        </div>

        <div className="settlement-metric">
          <span className="settlement-label">Saúde da Projeção</span>
          {projection.negativeMonthsSimulated > 0 ? (
            <span className="text-danger" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700, fontSize: '0.9rem' }}>
              <AlertTriangle size={16} />
              <span>{projection.negativeMonthsSimulated} mês(es) no vermelho</span>
            </span>
          ) : (
            <span className="text-success" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700, fontSize: '0.9rem' }}>
              <CheckCircle2 size={16} />
              <span>Todos os meses positivos</span>
            </span>
          )}
        </div>
      </section>

      {/* Tabela Mês a Mês */}
      <section className="card">
        <div className="card-header" style={{ marginBlockEnd: '0.65rem' }}>
          <h2 className="card-title">
            {diffCumulative >= 0 ? <TrendingUp size={18} className="text-success" /> : <TrendingDown size={18} className="text-danger" />}
            <span>Projeção mês a mês ({horizonMonths} meses)</span>
          </h2>
          {projection.worstSimulatedMonth && (
            <span className="badge">
              Menor saldo: {projection.worstSimulatedMonth.label} ({formatBRL(projection.worstSimulatedMonth.simulatedBalance)})
            </span>
          )}
        </div>

        <div className="table-scroll">
          <table className="report-table">
            <thead>
              <tr>
                <th>Mês</th>
                <th>Receitas</th>
                <th>Despesas Atuais</th>
                <th>Simulação</th>
                <th>Novo Saldo Mês</th>
                <th>Saldo Acumulado</th>
              </tr>
            </thead>
            <tbody>
              {projection.rows.map((row) => {
                const netDelta = roundMoney(row.simulatedIncomeDelta - row.simulatedExpenseDelta);
                return (
                  <tr key={row.monthKey}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <strong>{row.label}</strong>
                        {row.isProjected && (
                          <span className="badge" style={{ fontSize: '0.68rem' }} title="Mês sem lançamentos; projetado com base no último mês ativo">
                            Projetado
                          </span>
                        )}
                      </div>
                      {row.activeItems.length > 0 && (
                        <div style={{ fontSize: '0.73rem', color: 'var(--text-soft)', marginTop: '0.15rem' }}>
                          {row.activeItems.map((it, idx) => (
                            <span key={`${row.monthKey}-${idx}`}>
                              {idx > 0 ? ' • ' : ''}
                              {it.description} ({it.installmentLabel})
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>{formatBRL(row.baseIncome)}</td>
                    <td style={{ fontVariantNumeric: 'tabular-nums' }}>{formatBRL(row.baseExpense)}</td>
                    <td
                      className={netDelta < 0 ? 'text-danger' : netDelta > 0 ? 'text-success' : undefined}
                      style={{ fontVariantNumeric: 'tabular-nums', fontWeight: netDelta !== 0 ? 700 : 400 }}
                    >
                      {netDelta === 0 ? '—' : netDelta > 0 ? `+${formatBRL(netDelta)}` : formatBRL(netDelta)}
                    </td>
                    <td
                      className={row.simulatedBalance >= 0 ? 'text-success' : 'text-danger'}
                      style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}
                    >
                      {formatBRL(row.simulatedBalance)}
                    </td>
                    <td
                      className={row.cumulativeSimulatedBalance >= 0 ? 'text-success' : 'text-danger'}
                      style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}
                    >
                      {formatBRL(row.cumulativeSimulatedBalance)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
