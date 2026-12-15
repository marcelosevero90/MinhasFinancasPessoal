import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CreditCard,
  Pencil,
  Plus,
  Receipt,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_MAP, EXPENSE_CATEGORIES } from '../data/categories';
import { AddCardPurchaseInput, SaveCreditCardInput } from '../services/storage';
import { CardPurchase, CreditCardAccount, MonthData, MonthEntry } from '../types/finance';
import { getEffectivePaidAmount, getRemainingAmount } from '../utils/calculations';
import { formatBRL, formatDateBR, formatInputCurrency, getTodayISO, parseBRL, roundMoney } from '../utils/currency';
import { NativeDialog } from './NativeDialog';

const CARD_COLOR_PRESETS = [
  '#ea580c', // Laranja (Itaú)
  '#dc2626', // Vermelho (Santander)
  '#eab308', // Amarelo (BB)
  '#16a34a', // Verde (Sicredi)
  '#8b5cf6', // Roxo (Nubank)
  '#2563eb', // Azul
  '#0d9488', // Teal
  '#ec4899', // Rosa
];

interface CreditCardsViewProps {
  monthData: MonthData;
  creditCards: CreditCardAccount[];
  onAddPurchase: (input: AddCardPurchaseInput) => void;
  onDeletePurchase: (purchaseId: string, deleteFutureInstallments: boolean) => void;
  onSetBillBase: (cardTemplateId: string, baseAmount: number) => void;
  onSaveCard: (input: SaveCreditCardInput) => void;
  onDeleteCard: (cardTemplateId: string, cardName: string) => void;
  onQuickTogglePaid: (entryId: string) => void;
  onOpenPaymentModal: (entry: MonthEntry) => void;
}

export const CreditCardsView: React.FC<CreditCardsViewProps> = ({
  monthData,
  creditCards,
  onAddPurchase,
  onDeletePurchase,
  onSetBillBase,
  onSaveCard,
  onDeleteCard,
  onQuickTogglePaid,
  onOpenPaymentModal,
}) => {
  const [selectedCardFilter, setSelectedCardFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Formulário rápido de lançamento dia a dia
  const [cardTemplateId, setCardTemplateId] = useState<string>(creditCards[0]?.templateId ?? '');
  const [description, setDescription] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [date, setDate] = useState<string>(() => getTodayISO());
  const [installments, setInstallments] = useState<number>(1);
  const [categoryId, setCategoryId] = useState<string>('cartoes');
  const [startNextMonth, setStartNextMonth] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>('');

  // Edição inline rápida do saldo base da fatura
  const [editingBaseCardId, setEditingBaseCardId] = useState<string | null>(null);
  const [baseDraft, setBaseDraft] = useState<string>('');

  // Confirmação de exclusão de compra parcelada
  const [deletingPurchase, setDeletingPurchase] = useState<CardPurchase | null>(null);

  // Modal de criar/alterar cartão
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<CreditCardAccount | null>(null);
  const [cardNameDraft, setCardNameDraft] = useState('');
  const [cardShortDraft, setCardShortDraft] = useState('');
  const [cardColorDraft, setCardColorDraft] = useState(CARD_COLOR_PRESETS[0]!);
  const [cardFormError, setCardFormError] = useState('');

  // Modal de confirmação de exclusão de cartão
  const [deletingCard, setDeletingCard] = useState<CreditCardAccount | null>(null);

  useEffect(() => {
    if (creditCards.length === 0) {
      setCardTemplateId('');
      setSelectedCardFilter('all');
      return;
    }
    if (!creditCards.some((c) => c.templateId === cardTemplateId)) {
      setCardTemplateId(creditCards[0]!.templateId);
    }
    if (selectedCardFilter !== 'all' && !creditCards.some((c) => c.templateId === selectedCardFilter)) {
      setSelectedCardFilter('all');
    }
  }, [creditCards, cardTemplateId, selectedCardFilter]);

  const openNewCardModal = () => {
    setEditingCard(null);
    setCardNameDraft('');
    setCardShortDraft('');
    setCardColorDraft(CARD_COLOR_PRESETS[0]!);
    setCardFormError('');
    setCardModalOpen(true);
  };

  const openEditCardModal = (card: CreditCardAccount) => {
    setEditingCard(card);
    setCardNameDraft(card.name);
    setCardShortDraft(card.shortName);
    setCardColorDraft(card.color);
    setCardFormError('');
    setCardModalOpen(true);
  };

  const handleSaveCardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = cardNameDraft.trim();
    if (!trimmedName) {
      setCardFormError('Informe o nome do cartão (ex.: Itaú, Nubank).');
      return;
    }
    onSaveCard({
      templateId: editingCard?.templateId,
      name: trimmedName,
      shortName: cardShortDraft.trim() || trimmedName,
      color: cardColorDraft,
    });
    setCardModalOpen(false);
  };

  const cardSummaries = useMemo(() => {
    const purchases = monthData.cardPurchases ?? [];
    return creditCards.map((card) => {
      const billEntry = monthData.entries.find((e) => e.templateId === card.templateId);
      const cardPurchases = purchases.filter((p) => p.cardTemplateId === card.templateId);
      const purchasesTotal = roundMoney(
        Math.max(0, cardPurchases.reduce((acc, p) => acc + p.amount, 0)),
      );
      const total = billEntry ? billEntry.amount : purchasesTotal;
      const baseAmount = billEntry
        ? typeof billEntry.baseAmount === 'number'
          ? billEntry.baseAmount
          : roundMoney(Math.max(0, billEntry.amount - purchasesTotal))
        : 0;
      const paid = billEntry ? getEffectivePaidAmount(billEntry) : 0;
      const remaining = billEntry ? getRemainingAmount(billEntry) : total;
      return {
        card,
        billEntry,
        total,
        baseAmount,
        purchasesTotal,
        purchasesCount: cardPurchases.length,
        paid,
        remaining,
      };
    });
  }, [monthData.entries, monthData.cardPurchases, creditCards]);

  const totalBills = useMemo(
    () => roundMoney(cardSummaries.reduce((acc, s) => acc + s.total, 0)),
    [cardSummaries],
  );
  const totalPaid = useMemo(
    () => roundMoney(cardSummaries.reduce((acc, s) => acc + s.paid, 0)),
    [cardSummaries],
  );
  const totalPending = roundMoney(Math.max(0, totalBills - totalPaid));
  const paidPct = totalBills > 0 ? Math.min(100, Math.round((totalPaid / totalBills) * 100)) : 0;

  const filteredPurchases = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return (monthData.cardPurchases ?? [])
      .filter((p) => {
        if (selectedCardFilter !== 'all' && p.cardTemplateId !== selectedCardFilter) return false;
        if (term) {
          const matchDesc = p.description.toLowerCase().includes(term);
          const matchCard = p.cardName.toLowerCase().includes(term);
          if (!matchDesc && !matchCard) return false;
        }
        return true;
      })
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [monthData.cardPurchases, selectedCardFilter, searchTerm]);

  const parsedAmount = parseBRL(amountInput);

  const handleAddPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardTemplateId) {
      setFormError('Cadastre um cartão antes de lançar um gasto.');
      return;
    }
    if (!description.trim()) {
      setFormError('Informe o que foi comprado (ex.: Mercado, Posto).');
      return;
    }
    if (parsedAmount <= 0) {
      setFormError('Informe um valor maior que R$ 0,00.');
      return;
    }

    onAddPurchase({
      cardTemplateId,
      description: description.trim(),
      date,
      amount: parsedAmount,
      installments,
      startNextMonth,
      categoryId,
    });

    setDescription('');
    setAmountInput('');
    setInstallments(1);
    setFormError('');
  };

  return (
    <div className="page-stack">
      {/* Banner consolidado dos cartões */}
      <section className="settlement-banner" aria-label="Resumo das faturas de cartão de crédito">
        <div className="settlement-metric">
          <span className="settlement-label">Faturas no Mês</span>
          <span className="settlement-num text-credit">{formatBRL(totalBills)}</span>
        </div>
        <div className="settlement-metric">
          <span className="settlement-label">Já Pago</span>
          <span className="settlement-num text-success">{formatBRL(totalPaid)}</span>
        </div>
        <div className="settlement-metric">
          <span className="settlement-label">Falta Pagar</span>
          <span className={`settlement-num ${totalPending > 0 ? 'text-danger' : 'text-success'}`}>
            {formatBRL(totalPending)}
          </span>
        </div>
        <div className="settlement-metric" style={{ justifyContent: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 700 }}>
            <span>Soma automática nas Despesas do mês</span>
            <span>{paidPct}% pago</span>
          </div>
          <div className="progress-track" aria-hidden="true">
            <div className="progress-fill" style={{ width: `${paidPct}%`, background: 'var(--credit)' }} />
          </div>
        </div>
      </section>

      {/* Formulário rápido para lançar gasto dia a dia */}
      <section className="card">
        <div className="card-header" style={{ marginBlockEnd: '0.65rem' }}>
          <h2 className="card-title">
            <CreditCard size={18} className="text-credit" />
            <span>Lançar gasto no cartão (dia a dia)</span>
          </h2>
        </div>

        <form onSubmit={handleAddPurchase} style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }} noValidate>
          <div className="card-form-grid">
            <div className="form-field">
              <label htmlFor="cc-card" className="form-label">Cartão</label>
              <select
                id="cc-card"
                className="select"
                value={cardTemplateId}
                onChange={(e) => setCardTemplateId(e.target.value)}
              >
                {creditCards.length === 0 ? (
                  <option value="">Nenhum cartão cadastrado</option>
                ) : (
                  creditCards.map((c) => (
                    <option key={c.templateId} value={c.templateId}>
                      {c.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="cc-desc" className="form-label">Descrição *</label>
              <input
                id="cc-desc"
                type="text"
                className="input"
                placeholder="Ex.: Mercado, Posto, Farmácia..."
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (formError) setFormError('');
                }}
              />
            </div>

            <div className="form-field">
              <label htmlFor="cc-amount" className="form-label">Valor (R$) *</label>
              <input
                id="cc-amount"
                type="text"
                inputMode="decimal"
                className="input"
                placeholder="0,00"
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  if (formError) setFormError('');
                }}
              />
            </div>

            <div className="form-field">
              <label htmlFor="cc-date" className="form-label">Data</label>
              <input
                id="cc-date"
                type="date"
                className="input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="cc-installments" className="form-label">Parcelas</label>
              <select
                id="cc-installments"
                className="select"
                value={installments}
                onChange={(e) => setInstallments(Number(e.target.value))}
              >
                <option value={1}>1x (à vista)</option>
                {Array.from({ length: 23 }, (_, idx) => idx + 2).map((n) => (
                  <option key={n} value={n}>
                    {n}x
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="cc-category" className="form-label">Categoria</label>
              <select
                id="cc-category"
                className="select"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <label className="checkbox-row" style={{ minHeight: '34px', fontSize: '0.84rem' }}>
              <input
                type="checkbox"
                checked={startNextMonth}
                onChange={(e) => setStartNextMonth(e.target.checked)}
              />
              <span>Lançar na fatura do próximo mês</span>
            </label>

            <button type="submit" className="btn btn-primary btn-sm">
              <Plus size={15} />
              <span>
                Lançar no cartão
                {installments > 1 && parsedAmount > 0
                  ? ` (${installments}x de ${formatBRL(roundMoney(parsedAmount / installments))})`
                  : ''}
              </span>
            </button>
          </div>

          {formError && (
            <div className="text-danger" role="alert" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
              {formError}
            </div>
          )}
        </form>
      </section>

      {/* Cards de Faturas dos Cartões + Gerenciamento */}
      <section aria-label="Faturas por cartão">
        <div className="card-header" style={{ marginBlockEnd: '0.65rem' }}>
          <h2 className="card-title">
            <CreditCard size={18} className="text-credit" />
            <span>Meus cartões ({creditCards.length})</span>
          </h2>
          <button type="button" className="btn btn-sm btn-soft-primary" onClick={openNewCardModal}>
            <Plus size={15} />
            <span>Novo cartão</span>
          </button>
        </div>

        {creditCards.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '1.25rem' }}>
            <p style={{ margin: '0 0 0.65rem', color: 'var(--text-soft)', fontSize: '0.9rem' }}>
              Nenhum cartão cadastrado ainda. Clique em "Novo cartão" para adicionar (ex.: Itaú).
            </p>
            <button type="button" className="btn btn-sm btn-primary" onClick={openNewCardModal}>
              <Plus size={15} />
              <span>Criar primeiro cartão</span>
            </button>
          </div>
        ) : (
        <div className="credit-cards-grid">
          {cardSummaries.map(({ card, billEntry, total, baseAmount, purchasesTotal, purchasesCount, paid }) => {
            const isSelected = selectedCardFilter === card.templateId;
            const isPaid = billEntry?.status === 'paid';
            const isPartial = billEntry?.status === 'partial';
            const isEditingBase = editingBaseCardId === card.templateId;

            return (
              <article
                key={card.templateId}
                className={`card-bill-box ${isSelected ? 'card-bill-box-active' : ''}`}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
                  <button
                    type="button"
                    className="card-filter-title-btn"
                    onClick={() => setSelectedCardFilter(isSelected ? 'all' : card.templateId)}
                    title="Filtrar gastos deste cartão"
                  >
                    <span className="category-dot" style={{ background: card.color }} />
                    <span>{card.name}</span>
                  </button>

                  <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ padding: '0.25rem 0.4rem', minHeight: '28px' }}
                      onClick={() => openEditCardModal(card)}
                      aria-label={`Alterar cartão ${card.name}`}
                      title="Alterar cartão"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-soft-danger"
                      style={{ padding: '0.25rem 0.4rem', minHeight: '28px' }}
                      onClick={() => setDeletingCard(card)}
                      aria-label={`Excluir cartão ${card.name}`}
                      title="Excluir cartão"
                    >
                      <Trash2 size={13} />
                    </button>
                    {billEntry && (
                      <>
                        <button
                          type="button"
                          className="status-toggle-btn"
                          data-status={billEntry.status}
                          onClick={() => onQuickTogglePaid(billEntry.id)}
                          aria-label={isPaid ? `Desfazer baixa da fatura ${card.name}` : `Dar baixa total na fatura ${card.name}`}
                          title={isPaid ? 'Fatura paga — clique para reabrir' : 'Dar baixa total (100%)'}
                        >
                          <Check size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-soft-primary"
                          onClick={() => onOpenPaymentModal(billEntry)}
                          aria-label={`Dar baixa na fatura ${card.name}`}
                          title="Dar baixa parcial ou total"
                        >
                          <Receipt size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '0.4rem' }}>
                  <strong style={{ fontSize: '1.15rem' }} className={isPaid ? 'text-success' : 'text-credit'}>
                    {formatBRL(total)}
                  </strong>
                  {isPaid && <span className="badge badge-paid">Pago</span>}
                  {isPartial && <span className="badge badge-partial">Pago {formatBRL(paid)}</span>}
                </div>

                <div style={{ fontSize: '0.75rem', color: 'var(--text-soft)', display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span>
                    Base: {formatBRL(baseAmount)} + {purchasesCount} gasto(s): {formatBRL(purchasesTotal)}
                  </span>
                  {!isEditingBase ? (
                    <button
                      type="button"
                      className="link-month-btn"
                      style={{ fontSize: '0.74rem' }}
                      onClick={() => {
                        setEditingBaseCardId(card.templateId);
                        setBaseDraft(formatInputCurrency(baseAmount));
                      }}
                    >
                      Ajustar base
                    </button>
                  ) : null}
                </div>

                {isEditingBase && (
                  <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', marginTop: '0.2rem' }}>
                    <input
                      type="text"
                      inputMode="decimal"
                      className="inline-money-input"
                      style={{ paddingLeft: '0.5rem', minHeight: '32px' }}
                      value={baseDraft}
                      placeholder="0,00"
                      onChange={(e) => setBaseDraft(e.target.value)}
                      aria-label={`Valor base de ${card.name}`}
                    />
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => {
                        onSetBillBase(card.templateId, parseBRL(baseDraft));
                        setEditingBaseCardId(null);
                      }}
                    >
                      Salvar
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setEditingBaseCardId(null)}
                    >
                      ×
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
        )}
      </section>

      {/* Lista de gastos dia a dia */}
      <section className="card">
        <div className="card-header" style={{ marginBlockEnd: '0.65rem' }}>
          <h2 className="card-title">Gastos lançados no mês ({filteredPurchases.length})</h2>
          {selectedCardFilter !== 'all' && (
            <button type="button" className="pill" aria-pressed="true" onClick={() => setSelectedCardFilter('all')}>
              Mostrar todos os cartões ×
            </button>
          )}
        </div>

        <search>
          <div className="filter-row" style={{ marginBottom: '0.65rem' }}>
            <div className="search-field-wrap">
              <Search size={17} className="search-icon" aria-hidden="true" />
              <label htmlFor="search-card-purchases" className="visually-hidden">
                Buscar gasto no cartão
              </label>
              <input
                id="search-card-purchases"
                type="search"
                className="input input-with-icon"
                placeholder="Buscar gasto do dia a dia..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </search>

        {deletingPurchase && (
          <div
            style={{
              background: 'var(--danger-soft)',
              padding: '0.7rem',
              borderRadius: 'var(--radius-sm)',
              marginBottom: '0.65rem',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.5rem',
            }}
          >
            <span className="text-danger" style={{ fontSize: '0.84rem', fontWeight: 700 }}>
              Excluir "{deletingPurchase.description}"?
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => {
                  onDeletePurchase(deletingPurchase.id, false);
                  setDeletingPurchase(null);
                }}
              >
                Só este mês
              </button>
              {deletingPurchase.installmentGroupId && (
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => {
                    onDeletePurchase(deletingPurchase.id, true);
                    setDeletingPurchase(null);
                  }}
                >
                  Este e parcelas futuras
                </button>
              )}
              <button type="button" className="btn btn-sm" onClick={() => setDeletingPurchase(null)}>
                Cancelar
              </button>
            </div>
          </div>
        )}

        {filteredPurchases.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--text-soft)', fontSize: '0.88rem' }}>
            Nenhum gasto diário lançado neste mês ainda. Use o formulário acima para registrar suas compras no cartão.
          </p>
        ) : (
          <ul className="entry-list" style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)' }}>
            {filteredPurchases.map((p) => {
              const catName = CATEGORY_MAP[p.categoryId]?.name ?? 'Cartão';
              return (
                <li key={p.id} className="card-purchase-row">
                  <span className="badge" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatDateBR(p.date).slice(0, 5)}
                  </span>

                  <div className="entry-info">
                    <span className="entry-name">{p.description}</span>
                    <div className="entry-badges">
                      <span className="badge badge-credit">{p.cardName}</span>
                      <span className="badge">{catName}</span>
                      {p.installments && p.installments > 1 && (
                        <span className="badge badge-partial">
                          {p.installmentNumber}/{p.installments}
                        </span>
                      )}
                      {p.notes && <span className="badge">{p.notes}</span>}
                    </div>
                  </div>

                  <strong
                    className={p.amount < 0 ? 'text-success' : undefined}
                    style={{ fontVariantNumeric: 'tabular-nums', fontSize: '0.92rem' }}
                  >
                    {formatBRL(p.amount)}
                  </strong>

                  <button
                    type="button"
                    className="btn btn-sm btn-soft-danger"
                    onClick={() => {
                      if (p.installmentGroupId) {
                        setDeletingPurchase(p);
                      } else {
                        onDeletePurchase(p.id, false);
                      }
                    }}
                    aria-label={`Excluir ${p.description}`}
                    title="Excluir gasto"
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {/* Modal de Criar / Alterar Cartão */}
      <NativeDialog
        open={cardModalOpen}
        onClose={() => setCardModalOpen(false)}
        labelledBy="card-modal-title"
      >
        <div className="dialog-head">
          <h2 id="card-modal-title" className="dialog-title">
            {editingCard ? `Alterar cartão: ${editingCard.name}` : 'Novo cartão de crédito'}
          </h2>
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => setCardModalOpen(false)}
            aria-label="Fechar janela"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSaveCardSubmit} noValidate>
          <div className="dialog-body">
            <div className="form-field">
              <label htmlFor="card-name-input" className="form-label">Nome do cartão *</label>
              <input
                id="card-name-input"
                type="text"
                className="input"
                placeholder="Ex.: Itaú, Itaú Black, C6..."
                value={cardNameDraft}
                autoFocus
                onChange={(e) => {
                  setCardNameDraft(e.target.value);
                  if (cardFormError) setCardFormError('');
                }}
              />
            </div>

            <div className="form-field">
              <label htmlFor="card-short-input" className="form-label">Apelido curto (opcional)</label>
              <input
                id="card-short-input"
                type="text"
                className="input"
                placeholder="Ex.: Itaú"
                value={cardShortDraft}
                onChange={(e) => setCardShortDraft(e.target.value)}
              />
            </div>

            <div className="form-field">
              <span className="form-label">Cor de identificação</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                {CARD_COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCardColorDraft(preset)}
                    aria-label={`Selecionar cor ${preset}`}
                    aria-pressed={cardColorDraft.toLowerCase() === preset.toLowerCase()}
                    style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '999px',
                      background: preset,
                      border: cardColorDraft.toLowerCase() === preset.toLowerCase()
                        ? '3px solid var(--text)'
                        : '2px solid transparent',
                      cursor: 'pointer',
                    }}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Escolher outra cor"
                  value={cardColorDraft}
                  onChange={(e) => setCardColorDraft(e.target.value)}
                  style={{ width: '32px', height: '28px', border: 'none', background: 'transparent', cursor: 'pointer' }}
                />
              </div>
            </div>

            {cardFormError && (
              <div className="text-danger" role="alert" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                {cardFormError}
              </div>
            )}
          </div>

          <div className="dialog-foot">
            <button type="button" className="btn" onClick={() => setCardModalOpen(false)}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              {editingCard ? 'Salvar alterações' : 'Criar cartão'}
            </button>
          </div>
        </form>
      </NativeDialog>

      {/* Modal de Confirmação de Exclusão de Cartão */}
      <NativeDialog
        open={Boolean(deletingCard)}
        onClose={() => setDeletingCard(null)}
        labelledBy="delete-card-title"
      >
        <div className="dialog-head">
          <h2 id="delete-card-title" className="dialog-title">
            Excluir cartão?
          </h2>
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => setDeletingCard(null)}
            aria-label="Fechar janela"
          >
            <X size={18} />
          </button>
        </div>

        <div className="dialog-body">
          <p style={{ margin: 0, fontSize: '0.92rem' }}>
            Tem certeza que deseja excluir o cartão <strong>{deletingCard?.name}</strong>? Os lançamentos de fatura e compras vinculados a este cartão também serão removidos.
          </p>
        </div>

        <div className="dialog-foot">
          <button
            type="button"
            className="btn"
            autoFocus
            onClick={() => setDeletingCard(null)}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              if (deletingCard) {
                onDeleteCard(deletingCard.templateId, deletingCard.name);
                setDeletingCard(null);
              }
            }}
          >
            Excluir cartão
          </button>
        </div>
      </NativeDialog>
    </div>
  );
};
