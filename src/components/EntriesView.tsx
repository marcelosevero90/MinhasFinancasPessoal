import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  CreditCard,
  Pencil,
  Plus,
  Receipt,
  Search,
} from 'lucide-react';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, isCardBillEntry, PAYMENT_METHOD_LABELS } from '../data/categories';
import { CreditCardAccount, EntryType, FinancialSummary, MonthData, MonthEntry } from '../types/finance';
import { getEffectivePaidAmount, getRemainingAmount } from '../utils/calculations';
import { formatBRL, formatInputCurrency, parseBRL } from '../utils/currency';

type StatusFilter = 'all' | 'with_value' | 'pending' | 'partial' | 'paid' | 'credit' | 'zero';

interface EntriesViewProps {
  type: EntryType;
  monthData: MonthData;
  summary: FinancialSummary;
  creditCards?: CreditCardAccount[];
  onUpdateAmount: (entryId: string, amount: number) => void;
  onQuickTogglePaid: (entryId: string) => void;
  onOpenPaymentModal: (entry: MonthEntry) => void;
  onOpenEditModal: (entry: MonthEntry) => void;
  onOpenNewModal: () => void;
  onOpenReplicateModal: () => void;
  onOpenCardsTab?: () => void;
}

interface InlineMoneyInputProps {
  entry: MonthEntry;
  onSaveAmount: (entryId: string, amount: number) => void;
}

const InlineMoneyInput: React.FC<InlineMoneyInputProps> = ({ entry, onSaveAmount }) => {
  const [draft, setDraft] = useState(() => formatInputCurrency(entry.amount));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(formatInputCurrency(entry.amount));
    }
  }, [entry.amount, focused]);

  const commit = () => {
    const parsed = parseBRL(draft);
    if (parsed !== entry.amount) {
      onSaveAmount(entry.id, parsed);
    }
    setDraft(formatInputCurrency(parsed));
  };

  return (
    <div className="inline-money-box">
      <span className="inline-money-prefix" aria-hidden="true">
        R$
      </span>
      <label htmlFor={`amt-${entry.id}`} className="visually-hidden">
        Valor de {entry.name} em reais
      </label>
      <input
        id={`amt-${entry.id}`}
        type="text"
        inputMode="decimal"
        className="inline-money-input"
        placeholder="0,00"
        value={draft}
        onFocus={(e) => {
          setFocused(true);
          e.currentTarget.select();
        }}
        onChange={(e) => {
          const nextValue = e.target.value;
          setDraft(nextValue);
          const parsed = parseBRL(nextValue);
          if (parsed !== entry.amount) {
            onSaveAmount(entry.id, parsed);
          }
        }}
        onBlur={() => {
          setFocused(false);
          commit();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.currentTarget.blur();
          }
        }}
      />
    </div>
  );
};

export const EntriesView: React.FC<EntriesViewProps> = ({
  type,
  monthData,
  summary,
  creditCards,
  onUpdateAmount,
  onQuickTogglePaid,
  onOpenPaymentModal,
  onOpenEditModal,
  onOpenNewModal,
  onOpenReplicateModal,
  onOpenCardsTab,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const isExpense = type === 'expense';
  const categories = isExpense ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const entriesOfType = useMemo(
    () =>
      monthData.entries.filter((e) => {
        if (e.type !== type) return false;
        if (type === 'expense' && isCardBillEntry(e, creditCards)) return false;
        return true;
      }),
    [monthData.entries, type, creditCards],
  );

  const cardBillsSummary = useMemo(() => {
    if (!isExpense) return null;
    const bills = monthData.entries.filter((e) => e.type === 'expense' && isCardBillEntry(e, creditCards));
    const total = bills.reduce((acc, e) => acc + e.amount, 0);
    const paid = bills.reduce((acc, e) => acc + getEffectivePaidAmount(e), 0);
    return { count: bills.length, total, paid };
  }, [isExpense, monthData.entries, creditCards]);

  const filteredEntries = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return entriesOfType.filter((entry) => {
      if (categoryFilter !== 'all' && entry.categoryId !== categoryFilter) return false;
      if (term) {
        const matchName = entry.name.toLowerCase().includes(term);
        const matchCard = entry.creditCardName?.toLowerCase().includes(term);
        const matchNotes = entry.notes?.toLowerCase().includes(term);
        if (!matchName && !matchCard && !matchNotes) return false;
      }

      const paid = getEffectivePaidAmount(entry);
      switch (statusFilter) {
        case 'with_value':
          return entry.amount > 0;
        case 'pending':
          return entry.amount > 0 && paid === 0;
        case 'partial':
          return entry.status === 'partial';
        case 'paid':
          return entry.status === 'paid';
        case 'credit':
          return entry.paymentMethod === 'credit_card';
        case 'zero':
          return entry.amount === 0;
        default:
          return true;
      }
    });
  }, [entriesOfType, searchTerm, categoryFilter, statusFilter]);

  const groupedByCategory = useMemo(() => {
    return categories
      .map((cat) => {
        const items = filteredEntries.filter((e) => e.categoryId === cat.id);
        const total = items.reduce((acc, e) => acc + e.amount, 0);
        const paid = items.reduce((acc, e) => acc + getEffectivePaidAmount(e), 0);
        return { category: cat, items, total, paid };
      })
      .filter((group) => group.items.length > 0);
  }, [categories, filteredEntries]);

  const totalMetric = isExpense ? summary.totalExpense : summary.totalIncome;
  const settledMetric = isExpense ? summary.paidExpense : summary.receivedIncome;
  const remainingMetric = isExpense ? summary.pendingExpense : summary.pendingIncome;
  const progressPct = isExpense ? summary.paidPercent : summary.receivedPercent;

  return (
    <div className="page-stack">
      {/* Barra de contabilização de baixas */}
      <section className="settlement-banner" aria-label={isExpense ? 'Contabilização de baixas de despesas' : 'Contabilização de recebimentos'}>
        <div className="settlement-metric">
          <span className="settlement-label">{isExpense ? 'Total Lançado' : 'Total Previsto'}</span>
          <span className="settlement-num">{formatBRL(totalMetric)}</span>
        </div>
        <div className="settlement-metric">
          <span className="settlement-label">{isExpense ? 'Já Pago (Baixado)' : 'Já Recebido'}</span>
          <span className="settlement-num text-success">{formatBRL(settledMetric)}</span>
        </div>
        <div className="settlement-metric">
          <span className="settlement-label">{isExpense ? 'Falta Pagar' : 'Falta Receber'}</span>
          <span className={`settlement-num ${remainingMetric > 0 ? 'text-danger' : 'text-success'}`}>
            {formatBRL(remainingMetric)}
          </span>
        </div>
        <div className="settlement-metric" style={{ justifyContent: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 700 }}>
            <span>Progresso das baixas</span>
            <span>{progressPct}%</span>
          </div>
          <div className="progress-track" aria-hidden="true">
            <div
              className="progress-fill"
              style={{ width: `${progressPct}%`, background: 'var(--success)' }}
            />
          </div>
        </div>
      </section>

      {/* Busca, Filtros e Ações */}
      <section className="card">
        <div className="filter-toolbar">
          <search>
            <div className="filter-row">
              <div className="search-field-wrap">
                <Search size={18} className="search-icon" aria-hidden="true" />
                <label htmlFor={`search-${type}`} className="visually-hidden">
                  Buscar {isExpense ? 'despesa' : 'receita'}
                </label>
                <input
                  id={`search-${type}`}
                  type="search"
                  className="input input-with-icon"
                  placeholder={`Buscar ${isExpense ? 'despesa, cartão...' : 'receita...'}`}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              <div style={{ minWidth: '200px', flex: '0 1 240px' }}>
                <label htmlFor={`cat-filter-${type}`} className="visually-hidden">
                  Filtrar por categoria
                </label>
                <select
                  id={`cat-filter-${type}`}
                  className="select"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="all">Todas as categorias</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </search>

          <div className="pills-row" role="group" aria-label="Filtros rápidos">
            {(
              [
                ['all', `Todos (${entriesOfType.length})`],
                ['with_value', 'Com valor'],
                ['pending', 'Pendentes'],
                ['partial', 'Parciais'],
                ['paid', isExpense ? 'Pagos' : 'Recebidos'],
                ...(isExpense ? [['credit', 'No Crédito'] as const] : []),
                ['zero', 'Zerados'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className="pill"
                aria-pressed={statusFilter === key}
                onClick={() => setStatusFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={onOpenNewModal}>
                <Plus size={16} />
                <span>{isExpense ? 'Nova Despesa / Compra no Crédito' : 'Nova Receita'}</span>
              </button>
              <button type="button" className="btn btn-sm" onClick={onOpenReplicateModal}>
                <Copy size={15} />
                <span>Replicar valores</span>
              </button>
            </div>
            <span style={{ fontSize: '0.84rem', color: 'var(--text-soft)', fontWeight: 600 }}>
              Exibindo {filteredEntries.length} item(ns)
            </span>
          </div>
        </div>
      </section>

      {/* Card resumo de faturas de cartão (separadas na aba Cartões) */}
      {isExpense && cardBillsSummary && onOpenCardsTab && (
        <section className="card cards-link-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
            <CreditCard size={18} className="text-credit" style={{ flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                Faturas de Cartão ({cardBillsSummary.count}):{' '}
                <span className="text-credit">{formatBRL(cardBillsSummary.total)}</span>
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-soft)' }}>
                Já somadas no Total acima • Pago: {formatBRL(cardBillsSummary.paid)}
              </div>
            </div>
          </div>
          <button type="button" className="btn btn-sm btn-soft-primary" onClick={onOpenCardsTab}>
            <span>Abrir Cartões</span>
            <ArrowRight size={14} />
          </button>
        </section>
      )}

      {/* Lista agrupada por categoria */}
      <div className="entries-container">
        {groupedByCategory.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', color: 'var(--text-soft)' }}>
            Nenhum item encontrado com esses filtros.
          </div>
        ) : (
          groupedByCategory.map(({ category, items, total, paid }) => (
            <section key={category.id} className="category-group" aria-label={category.name}>
              <header className="category-group-header">
                <div className="category-dot-title">
                  <span className="category-dot" style={{ background: category.color }} />
                  <span>{category.name}</span>
                  <span className="badge">{items.length}</span>
                </div>
                <div className="category-subtotal">
                  {formatBRL(total)}
                  {total > 0 && (
                    <span style={{ fontWeight: 500, color: 'var(--text-soft)', marginLeft: '0.5rem' }}>
                      ({isExpense ? 'baixado' : 'recebido'}: {formatBRL(paid)})
                    </span>
                  )}
                </div>
              </header>

              <ul className="entry-list">
                {items.map((entry) => {
                  const paidAmt = getEffectivePaidAmount(entry);
                  const remainingAmt = getRemainingAmount(entry);
                  const isPaid = entry.status === 'paid';
                  const isPartial = entry.status === 'partial';

                  return (
                    <li key={entry.id} className="entry-row">
                      <button
                        type="button"
                        className="status-toggle-btn"
                        data-status={entry.status}
                        onClick={() => onQuickTogglePaid(entry.id)}
                        aria-label={
                          isPaid
                            ? `Desfazer baixa de ${entry.name}`
                            : `Dar baixa total em ${entry.name}`
                        }
                        title={
                          isPaid
                            ? 'Quitado — clique para reabrir'
                            : 'Clique para dar baixa total (100%)'
                        }
                      >
                        <Check size={15} />
                      </button>

                      <div className="entry-info">
                        <span className={`entry-name ${isPaid ? 'entry-name-paid' : ''}`}>
                          {entry.name}
                        </span>
                        <div className="entry-badges">
                          {isPaid && (
                            <span className="badge badge-paid">
                              {isExpense ? 'Pago' : 'Recebido'}
                            </span>
                          )}
                          {isPartial && (
                            <span className="badge badge-partial">
                              Parcial: {formatBRL(paidAmt)} • Falta {formatBRL(remainingAmt)}
                            </span>
                          )}
                          {entry.paymentMethod === 'credit_card' && (
                            <span className="badge badge-credit">
                              <CreditCard size={12} />
                              <span>
                                Crédito{entry.creditCardName ? ` • ${entry.creditCardName}` : ''}
                                {entry.installments && entry.installments > 1
                                  ? ` • ${entry.installmentNumber ?? 1}/${entry.installments}`
                                  : ''}
                              </span>
                            </span>
                          )}
                          {entry.paymentMethod && entry.paymentMethod !== 'credit_card' && paidAmt > 0 && (
                            <span className="badge">{PAYMENT_METHOD_LABELS[entry.paymentMethod]}</span>
                          )}
                          {entry.dueDay && <span className="badge">Venc. dia {entry.dueDay}</span>}
                          {entry.notes && <span className="badge">{entry.notes}</span>}
                        </div>
                      </div>

                      <div className="entry-amount-wrap">
                        <InlineMoneyInput entry={entry} onSaveAmount={onUpdateAmount} />
                      </div>

                      <div className="entry-actions-wrap">
                        <button
                          type="button"
                          className="btn btn-sm btn-soft-primary"
                          onClick={() => onOpenPaymentModal(entry)}
                          aria-label={isExpense ? `Dar baixa em ${entry.name}` : `Registrar recebimento de ${entry.name}`}
                          title={isExpense ? 'Dar baixa parcial/total ou pagar no crédito' : 'Registrar recebimento'}
                        >
                          <Receipt size={15} />
                          <span className="hide-mobile">{isExpense ? 'Dar baixa' : 'Receber'}</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => onOpenEditModal(entry)}
                          aria-label={`Editar ${entry.name}`}
                          title="Editar ou excluir"
                        >
                          <Pencil size={15} />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </div>
    </div>
  );
};
