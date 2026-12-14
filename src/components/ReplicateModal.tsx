import React, { useEffect, useMemo, useState } from 'react';
import { CalendarRange, Copy, X } from 'lucide-react';
import { listMonthRange, ReplicateOptions } from '../services/storage';
import { AppData } from '../types/finance';
import { formatMonthLabel, shiftMonthKey } from '../utils/currency';
import { NativeDialog } from './NativeDialog';

interface ReplicateModalProps {
  open: boolean;
  onClose: () => void;
  selectedMonth: string;
  appData: AppData;
  defaultScope?: 'all' | 'expense' | 'income';
  onReplicate: (options: ReplicateOptions) => void;
}

type ReplicateMode = 'from_previous' | 'range';

export const ReplicateModal: React.FC<ReplicateModalProps> = ({
  open,
  onClose,
  selectedMonth,
  appData,
  defaultScope = 'all',
  onReplicate,
}) => {
  const [mode, setMode] = useState<ReplicateMode>('range');
  const [sourceMonth, setSourceMonth] = useState(selectedMonth);
  const [fromMonth, setFromMonth] = useState(() => shiftMonthKey(selectedMonth, 1));
  const [toMonth, setToMonth] = useState(() => shiftMonthKey(selectedMonth, 3));
  const [scope, setScope] = useState<'all' | 'expense' | 'income'>(defaultScope);
  const [overwriteExisting, setOverwriteExisting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode('range');
    setSourceMonth(selectedMonth);
    setFromMonth(shiftMonthKey(selectedMonth, 1));
    setToMonth(shiftMonthKey(selectedMonth, 3));
    setScope(defaultScope);
    setOverwriteExisting(false);
  }, [open, selectedMonth, defaultScope]);

  const effectiveSource = mode === 'from_previous' ? shiftMonthKey(selectedMonth, -1) : sourceMonth;
  const effectiveFrom = mode === 'from_previous' ? selectedMonth : fromMonth;
  const effectiveTo = mode === 'from_previous' ? selectedMonth : toMonth;

  const targetMonths = useMemo(
    () => listMonthRange(effectiveFrom, effectiveTo).filter((m) => m !== effectiveSource),
    [effectiveFrom, effectiveTo, effectiveSource],
  );

  const sourceCount = useMemo(() => {
    const month = appData.months[effectiveSource];
    if (!month) return 0;
    return month.entries.filter((e) => {
      if (e.installmentGroupId) return false;
      if (scope !== 'all' && e.type !== scope) return false;
      return e.amount > 0;
    }).length;
  }, [appData.months, effectiveSource, scope]);

  const applyPreset = (monthsAhead: number | 'december') => {
    const start = shiftMonthKey(sourceMonth, 1);
    setFromMonth(start);
    if (monthsAhead === 'december') {
      const year = sourceMonth.slice(0, 4);
      const dec = `${year}-12`;
      setToMonth(dec >= start ? dec : shiftMonthKey(sourceMonth, 12));
    } else {
      setToMonth(shiftMonthKey(sourceMonth, monthsAhead));
    }
  };

  const canSubmit = sourceCount > 0 && targetMonths.length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onReplicate({
      sourceMonthKey: effectiveSource,
      targetFromMonth: effectiveFrom,
      targetToMonth: effectiveTo,
      scope,
      overwriteExisting,
    });
    onClose();
  };

  return (
    <NativeDialog open={open} onClose={onClose} labelledBy="replicate-modal-title">
      <div className="dialog-head">
        <h2 id="replicate-modal-title" className="dialog-title">
          Replicar valores entre meses
        </h2>
        <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Fechar janela">
          <X size={18} />
        </button>
      </div>

      <form className="dialog-body" onSubmit={handleSubmit}>
        <fieldset className="fieldset-clean">
          <legend>Modo de replicação</legend>
          <div className="radio-group">
            <label className="radio-card">
              <input
                type="radio"
                name="replicateMode"
                value="from_previous"
                checked={mode === 'from_previous'}
                onChange={() => setMode('from_previous')}
              />
              <Copy size={15} />
              <span>Do mês anterior</span>
            </label>
            <label className="radio-card">
              <input
                type="radio"
                name="replicateMode"
                value="range"
                checked={mode === 'range'}
                onChange={() => setMode('range')}
              />
              <CalendarRange size={15} />
              <span>Faixa de período</span>
            </label>
          </div>
        </fieldset>

        {mode === 'from_previous' ? (
          <div
            style={{
              background: 'var(--surface-muted)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-sm)',
              padding: '0.8rem',
              fontSize: '0.88rem',
            }}
          >
            Copia os valores de <strong>{formatMonthLabel(effectiveSource)}</strong> para{' '}
            <strong>{formatMonthLabel(selectedMonth)}</strong>.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div className="form-field">
              <label htmlFor="rep-source" className="form-label">
                Mês de origem (copiar valores de)
              </label>
              <input
                id="rep-source"
                type="month"
                className="input"
                value={sourceMonth}
                onChange={(e) => setSourceMonth(e.target.value)}
                required
              />
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="rep-from" className="form-label">
                  Aplicar de
                </label>
                <input
                  id="rep-from"
                  type="month"
                  className="input"
                  value={fromMonth}
                  onChange={(e) => setFromMonth(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="rep-to" className="form-label">
                  Até
                </label>
                <input
                  id="rep-to"
                  type="month"
                  className="input"
                  value={toMonth}
                  onChange={(e) => setToMonth(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="pills-row" role="group" aria-label="Atalhos de período">
              <button type="button" className="pill" onClick={() => applyPreset(3)}>
                Próx. 3 meses
              </button>
              <button type="button" className="pill" onClick={() => applyPreset(6)}>
                Próx. 6 meses
              </button>
              <button type="button" className="pill" onClick={() => applyPreset('december')}>
                Até Dezembro
              </button>
              <button type="button" className="pill" onClick={() => applyPreset(12)}>
                Próx. 12 meses
              </button>
            </div>
          </div>
        )}

        <fieldset className="fieldset-clean">
          <legend>O que replicar</legend>
          <div className="radio-group">
            <label className="radio-card">
              <input
                type="radio"
                name="replicateScope"
                value="all"
                checked={scope === 'all'}
                onChange={() => setScope('all')}
              />
              <span>Despesas e Receitas</span>
            </label>
            <label className="radio-card">
              <input
                type="radio"
                name="replicateScope"
                value="expense"
                checked={scope === 'expense'}
                onChange={() => setScope('expense')}
              />
              <span>Só Despesas</span>
            </label>
            <label className="radio-card">
              <input
                type="radio"
                name="replicateScope"
                value="income"
                checked={scope === 'income'}
                onChange={() => setScope('income')}
              />
              <span>Só Receitas</span>
            </label>
          </div>
        </fieldset>

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={overwriteExisting}
            onChange={(e) => setOverwriteExisting(e.target.checked)}
          />
          <span>Sobrescrever valores já preenchidos nos meses de destino</span>
        </label>

        <div
          style={{
            background: canSubmit ? 'var(--primary-soft)' : 'var(--warning-soft)',
            borderRadius: 'var(--radius-sm)',
            padding: '0.75rem',
            fontSize: '0.86rem',
            fontWeight: 600,
          }}
        >
          {sourceCount === 0 ? (
            <span className="text-warning">
              O mês de origem ({formatMonthLabel(effectiveSource)}) ainda não possui valores lançados para esse filtro.
            </span>
          ) : targetMonths.length === 0 ? (
            <span className="text-warning">
              Selecione um intervalo válido diferente do mês de origem.
            </span>
          ) : (
            <span>
              Serão replicados até <strong>{sourceCount}</strong> item(ns) para{' '}
              <strong>{targetMonths.length}</strong> mês(es) (as baixas nos meses destino começam como pendentes e parcelas de cartão não são duplicadas).
            </span>
          )}
        </div>

        <div className="dialog-foot">
          <button type="button" className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
            Replicar agora
          </button>
        </div>
      </form>
    </NativeDialog>
  );
};
