import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldCheck, Sparkles } from 'lucide-react';
import { FinancialSummary, Suggestion } from '../types/finance';
import { formatBRL, roundMoney } from '../utils/currency';

interface SuggestionsViewProps {
  summary: FinancialSummary;
  suggestions: Suggestion[];
}

export const SuggestionsView: React.FC<SuggestionsViewProps> = ({ summary, suggestions }) => {
  const [cutPercent, setCutPercent] = useState<number>(10);

  const scoreColor =
    summary.healthScore >= 75
      ? 'var(--success)'
      : summary.healthScore >= 50
        ? 'var(--warning)'
        : 'var(--danger)';

  const scoreLabel =
    summary.healthScore >= 80
      ? 'Saúde Financeira Excelente'
      : summary.healthScore >= 60
        ? 'Situação Estável (com pontos de melhoria)'
        : summary.healthScore >= 40
          ? 'Atenção: Orçamento Pressionado'
          : 'Alerta Crítico: Requer Ação Imediata';

  const simulatedMonthlySavings = roundMoney(summary.totalExpense * (cutPercent / 100));
  const simulated6Months = roundMoney(simulatedMonthlySavings * 6);
  const simulated12Months = roundMoney(simulatedMonthlySavings * 12);

  const renderIcon = (severity: Suggestion['severity']) => {
    if (severity === 'danger' || severity === 'warning') return <AlertTriangle size={18} />;
    if (severity === 'success') return <CheckCircle2 size={18} />;
    return <Info size={18} />;
  };

  return (
    <div className="page-stack">
      <div className="dashboard-two-col">
        {/* Score de Saúde Financeira */}
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">
              <ShieldCheck size={20} style={{ color: scoreColor }} />
              <span>Score de Saúde Financeira</span>
            </h2>
            <strong style={{ fontSize: '1.4rem', color: scoreColor }}>{summary.healthScore}/100</strong>
          </div>

          <div className="progress-track" style={{ height: '14px' }} aria-hidden="true">
            <div
              className="progress-fill"
              style={{ width: `${summary.healthScore}%`, background: scoreColor }}
            />
          </div>

          <p style={{ margin: '0.75rem 0 0', fontWeight: 700 }}>{scoreLabel}</p>

          <div
            className="mini-metrics-grid"
            style={{
              marginTop: '1rem',
              fontSize: '0.84rem',
            }}
          >
            <div style={{ background: 'var(--surface-muted)', padding: '0.65rem', borderRadius: 'var(--radius-sm)' }}>
              <div style={{ color: 'var(--text-soft)' }}>Essenciais</div>
              <strong>{summary.rule503020.essentialPercent}%</strong>
              <div style={{ color: 'var(--text-soft)', fontSize: '0.76rem' }}>
                {formatBRL(summary.rule503020.essentialTotal)}
              </div>
            </div>
            <div style={{ background: 'var(--surface-muted)', padding: '0.65rem', borderRadius: 'var(--radius-sm)' }}>
              <div style={{ color: 'var(--text-soft)' }}>Dívidas / Cartões</div>
              <strong className={summary.rule503020.debtPercent > 30 ? 'text-danger' : ''}>
                {summary.rule503020.debtPercent}%
              </strong>
              <div style={{ color: 'var(--text-soft)', fontSize: '0.76rem' }}>
                {formatBRL(summary.rule503020.debtTotal)}
              </div>
            </div>
            <div style={{ background: 'var(--surface-muted)', padding: '0.65rem', borderRadius: 'var(--radius-sm)' }}>
              <div style={{ color: 'var(--text-soft)' }}>Família / Outros</div>
              <strong>{summary.rule503020.lifestylePercent}%</strong>
              <div style={{ color: 'var(--text-soft)', fontSize: '0.76rem' }}>
                {formatBRL(summary.rule503020.lifestyleTotal)}
              </div>
            </div>
          </div>
        </section>

        {/* Simulador de Economia */}
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Sparkles size={19} style={{ color: 'var(--primary)' }} />
              <span>Simulador de Economia</span>
            </h2>
            <span className="badge">-{cutPercent}% nos gastos</span>
          </div>

          <div className="form-field">
            <label htmlFor="cut-slider" className="form-label">
              Se você reduzir suas despesas em {cutPercent}%:
            </label>
            <input
              id="cut-slider"
              type="range"
              min={5}
              max={35}
              step={5}
              value={cutPercent}
              onChange={(e) => setCutPercent(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--primary)', minHeight: '36px' }}
            />
          </div>

          <div
            className="mini-metrics-grid"
            style={{
              marginTop: '0.75rem',
            }}
          >
            <div style={{ background: 'var(--primary-soft)', padding: '0.75rem', borderRadius: 'var(--radius-sm)' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Por mês</div>
              <strong style={{ fontSize: '1.05rem', color: 'var(--primary)' }}>
                {formatBRL(simulatedMonthlySavings)}
              </strong>
            </div>
            <div style={{ background: 'var(--surface-muted)', padding: '0.75rem', borderRadius: 'var(--radius-sm)' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Em 6 meses</div>
              <strong style={{ fontSize: '1.05rem' }}>{formatBRL(simulated6Months)}</strong>
            </div>
            <div style={{ background: 'var(--success-soft)', padding: '0.75rem', borderRadius: 'var(--radius-sm)' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Em 1 ano</div>
              <strong style={{ fontSize: '1.05rem' }} className="text-success">
                {formatBRL(simulated12Months)}
              </strong>
            </div>
          </div>
        </section>
      </div>

      {/* Lista de Recomendações */}
      <section aria-label="Recomendações personalizadas" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        {suggestions.map((sug) => (
          <article key={sug.id} className="suggestion-card" data-severity={sug.severity}>
            <div className="suggestion-head">
              <h3 className="suggestion-title">
                {renderIcon(sug.severity)}
                <span>{sug.title}</span>
              </h3>
              {sug.metric && <span className="badge">{sug.metric}</span>}
            </div>
            <p style={{ margin: 0, fontSize: '0.94rem', color: 'var(--text)' }}>{sug.message}</p>
            <div className="suggestion-tip">
              <strong>Sugestão prática:</strong> {sug.actionTip}
            </div>
          </article>
        ))}
      </section>
    </div>
  );
};
