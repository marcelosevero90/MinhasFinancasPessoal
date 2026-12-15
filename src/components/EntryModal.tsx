import React, { useEffect, useMemo, useState } from 'react';
import { CreditCard, Trash2, X } from 'lucide-react';
import {
  DEFAULT_CREDIT_CARDS,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHOD_LABELS,
} from '../data/categories';
import { SaveEntryInput } from '../services/storage';
import { CreditCardAccount, EntryType, MonthEntry, PaymentMethod } from '../types/finance';
import { formatBRL, formatInputCurrency, parseBRL, roundMoney } from '../utils/currency';
import { NativeDialog } from './NativeDialog';

interface EntryModalProps {
  open: boolean;
  entry: MonthEntry | null;
  defaultType: EntryType;
  creditCards?: CreditCardAccount[];
  onClose: () => void;
  onSave: (input: SaveEntryInput) => void;
  onDelete: (entryId: string, deleteFutureInstallments: boolean) => void;
}

const PAYMENT_OPTIONS: PaymentMethod[] = ['pix', 'debit', 'cash', 'boleto', 'credit_card'];

export const EntryModal: React.FC<EntryModalProps> = ({
  open,
  entry,
  defaultType,
  creditCards,
  onClose,
  onSave,
  onDelete,
}) => {
  const cardOptions = useMemo(() => {
    const names = creditCards && creditCards.length > 0 ? creditCards.map((c) => c.name) : DEFAULT_CREDIT_CARDS.filter((c) => c !== 'Outro cartão');
    return [...names, 'Outro cartão'];
  }, [creditCards]);

  const [type, setType] = useState<EntryType>(defaultType);
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [cardChoice, setCardChoice] = useState<string>(cardOptions[0]!);
  const [customCard, setCustomCard] = useState('');
  const [installments, setInstallments] = useState<number>(1);
  const [startNextMonth, setStartNextMonth] = useState<boolean>(false);
  const [markPaid, setMarkPaid] = useState<boolean>(false);
  const [dueDay, setDueDay] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isRecurring, setIsRecurring] = useState<boolean>(true);
  const [nameError, setNameError] = useState<string>('');
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);

  useEffect(() => {
    if (!open) return;
    setConfirmDelete(false);
    setNameError('');

    if (entry) {
      setType(entry.type);
      setName(entry.name);
      setCategoryId(entry.categoryId);
      setAmountInput(formatInputCurrency(entry.amount));
      setPaymentMethod(entry.paymentMethod ?? 'pix');
      if (entry.creditCardName && cardOptions.includes(entry.creditCardName)) {
        setCardChoice(entry.creditCardName);
        setCustomCard('');
      } else if (entry.creditCardName) {
        setCardChoice('Outro cartão');
        setCustomCard(entry.creditCardName);
      } else {
        setCardChoice(cardOptions[0]!);
        setCustomCard('');
      }
      setInstallments(entry.installments ?? 1);
      setStartNextMonth(false);
      setMarkPaid(entry.status === 'paid');
      setDueDay(entry.dueDay ? String(entry.dueDay) : '');
      setNotes(entry.notes ?? '');
      setIsRecurring(entry.isRecurring);
    } else {
      const initialType = defaultType;
      setType(initialType);
      setName('');
      setCategoryId(initialType === 'expense' ? EXPENSE_CATEGORIES[0]!.id : INCOME_CATEGORIES[0]!.id);
      setAmountInput('');
      setPaymentMethod('pix');
      setCardChoice(cardOptions[0]!);
      setCustomCard('');
      setInstallments(1);
      setStartNextMonth(false);
      setMarkPaid(false);
      setDueDay('');
      setNotes('');
      setIsRecurring(true);
    }
  }, [open, entry, defaultType, cardOptions]);

  const categories = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const parsedAmount = parseBRL(amountInput);
  const resolvedCard = cardChoice === 'Outro cartão' ? customCard.trim() || 'Outro cartão' : cardChoice;
  const installmentPreview =
    installments > 1 && parsedAmount > 0 ? roundMoney(parsedAmount / installments) : parsedAmount;

  const handleTypeChange = (nextType: EntryType) => {
    setType(nextType);
    const list = nextType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    if (!list.some((c) => c.id === categoryId)) {
      setCategoryId(list[0]!.id);
    }
    if (nextType === 'income' && paymentMethod === 'credit_card') {
      setPaymentMethod('pix');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setNameError('Informe um nome para o lançamento.');
      return;
    }

    const parsedDue = Number.parseInt(dueDay, 10);
    const validDueDay = Number.isFinite(parsedDue) && parsedDue >= 1 && parsedDue <= 31 ? parsedDue : undefined;

    onSave({
      id: entry?.id,
      name: cleanName,
      type,
      categoryId,
      amount: parsedAmount,
      paidAmount: markPaid ? parsedAmount : entry ? entry.paidAmount : 0,
      paymentMethod: type === 'expense' ? paymentMethod : undefined,
      creditCardName: type === 'expense' && paymentMethod === 'credit_card' ? resolvedCard : undefined,
      installments: !entry && type === 'expense' && paymentMethod === 'credit_card' ? installments : undefined,
      startNextMonth: !entry && type === 'expense' && paymentMethod === 'credit_card' ? startNextMonth : false,
      dueDay: validDueDay,
      notes: notes.trim() || undefined,
      isRecurring: installments > 1 ? false : isRecurring,
    });
    onClose();
  };

  return (
    <NativeDialog open={open} onClose={onClose} labelledBy="entry-modal-title">
      <div className="dialog-head">
        <h2 id="entry-modal-title" className="dialog-title">
          {entry ? 'Editar lançamento' : 'Novo lançamento'}
        </h2>
        <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Fechar janela">
          <X size={18} />
        </button>
      </div>

      <form className="dialog-body" onSubmit={handleSubmit} noValidate>
        {!entry && (
          <fieldset className="fieldset-clean">
            <legend>Tipo de lançamento</legend>
            <div className="radio-group">
              <label className="radio-card">
                <input
                  type="radio"
                  name="entryType"
                  value="expense"
                  checked={type === 'expense'}
                  onChange={() => handleTypeChange('expense')}
                />
                <span>Despesa (Saída)</span>
              </label>
              <label className="radio-card">
                <input
                  type="radio"
                  name="entryType"
                  value="income"
                  checked={type === 'income'}
                  onChange={() => handleTypeChange('income')}
                />
                <span>Receita (Entrada)</span>
              </label>
            </div>
          </fieldset>
        )}

        <div className="form-field">
          <label htmlFor="entry-name" className="form-label">
            Nome da conta / descrição *
          </label>
          <input
            id="entry-name"
            type="text"
            className="input"
            placeholder={type === 'expense' ? 'Ex.: Mercado, Farmácia, Compra notebook...' : 'Ex.: Freelance, Bônus...'}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError('');
            }}
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? 'entry-name-err' : undefined}
            autoFocus
            required
          />
          {nameError && (
            <span id="entry-name-err" className="form-hint text-danger" role="alert">
              {nameError}
            </span>
          )}
        </div>

        <div className="form-grid-2">
          <div className="form-field">
            <label htmlFor="entry-category" className="form-label">
              Categoria
            </label>
            <select
              id="entry-category"
              className="select"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="entry-amount" className="form-label">
              Valor total (R$)
            </label>
            <input
              id="entry-amount"
              type="text"
              inputMode="decimal"
              className="input"
              placeholder="0,00"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
            />
          </div>
        </div>

        {type === 'expense' && (
          <fieldset className="fieldset-clean">
            <legend>Forma de pagamento</legend>
            <div className="radio-group">
              {PAYMENT_OPTIONS.map((opt) => (
                <label key={opt} className="radio-card">
                  <input
                    type="radio"
                    name="entryPaymentMethod"
                    value={opt}
                    checked={paymentMethod === opt}
                    onChange={() => setPaymentMethod(opt)}
                  />
                  {opt === 'credit_card' && <CreditCard size={15} />}
                  <span>{PAYMENT_METHOD_LABELS[opt]}</span>
                </label>
              ))}
            </div>

            {paymentMethod === 'credit_card' && (
              <div style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div className="form-grid-2">
                  <div className="form-field">
                    <label htmlFor="entry-card" className="form-label">
                      Qual cartão?
                    </label>
                    <select
                      id="entry-card"
                      className="select"
                      value={cardChoice}
                      onChange={(e) => setCardChoice(e.target.value)}
                    >
                      {cardOptions.map((card) => (
                        <option key={card} value={card}>
                          {card}
                        </option>
                      ))}
                    </select>
                  </div>

                  {!entry && (
                    <div className="form-field">
                      <label htmlFor="entry-installments" className="form-label">
                        Parcelas (a crédito)
                      </label>
                      <select
                        id="entry-installments"
                        className="select"
                        value={installments}
                        onChange={(e) => setInstallments(Number(e.target.value))}
                      >
                        <option value={1}>1x (à vista no crédito)</option>
                        {Array.from({ length: 23 }, (_, idx) => idx + 2).map((n) => (
                          <option key={n} value={n}>
                            {n}x parcelado
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {cardChoice === 'Outro cartão' && (
                  <div className="form-field">
                    <label htmlFor="entry-custom-card" className="form-label">
                      Nome do cartão
                    </label>
                    <input
                      id="entry-custom-card"
                      type="text"
                      className="input"
                      placeholder="Ex.: Nubank PJ, Inter..."
                      value={customCard}
                      onChange={(e) => setCustomCard(e.target.value)}
                    />
                  </div>
                )}

                {!entry && installments > 1 && parsedAmount > 0 && (
                  <div className="text-credit" style={{ fontSize: '0.88rem', fontWeight: 700 }}>
                    Parcelamento: {installments}x de ~{formatBRL(installmentPreview)} no {resolvedCard}.
                  </div>
                )}

                {!entry && (
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={startNextMonth}
                      onChange={(e) => setStartNextMonth(e.target.checked)}
                    />
                    <span>Lançar a partir da fatura do próximo mês</span>
                  </label>
                )}
              </div>
            )}
          </fieldset>
        )}

        <div className="form-grid-2">
          <div className="form-field">
            <label htmlFor="entry-due-day" className="form-label">
              Dia de vencimento (opcional)
            </label>
            <input
              id="entry-due-day"
              type="text"
              inputMode="numeric"
              pattern="\d{1,2}"
              className="input"
              placeholder="Ex.: 10"
              value={dueDay}
              onChange={(e) => setDueDay(e.target.value.replace(/\D/g, '').slice(0, 2))}
            />
          </div>

          <div className="form-field">
            <label htmlFor="entry-notes" className="form-label">
              Observação (opcional)
            </label>
            <input
              id="entry-notes"
              type="text"
              className="input"
              placeholder="Anotação rápida..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
          {(installments <= 1 || Boolean(entry)) && (
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
              />
              <span>Manter este item automaticamente nos próximos meses</span>
            </label>
          )}

          {installments <= 1 && (
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={markPaid}
                onChange={(e) => setMarkPaid(e.target.checked)}
              />
              <span>{type === 'expense' ? 'Já dar baixa como 100% pago agora' : 'Já marcar como 100% recebido agora'}</span>
            </label>
          )}
        </div>

        {entry && confirmDelete && (
          <div
            style={{
              background: 'var(--danger-soft)',
              padding: '0.85rem',
              borderRadius: 'var(--radius-sm)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.6rem',
            }}
          >
            <strong className="text-danger">Confirmar exclusão de "{entry.name}"?</strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => {
                  onDelete(entry.id, false);
                  onClose();
                }}
              >
                Excluir só neste mês
              </button>
              {entry.installmentGroupId && (
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => {
                    onDelete(entry.id, true);
                    onClose();
                  }}
                >
                  Excluir este mês e parcelas futuras
                </button>
              )}
              <button type="button" className="btn btn-sm" onClick={() => setConfirmDelete(false)}>
                Cancelar
              </button>
            </div>
          </div>
        )}

        <div className="dialog-foot" style={{ justifyContent: entry ? 'space-between' : 'flex-end' }}>
          {entry && !confirmDelete && (
            <button
              type="button"
              className="btn btn-soft-danger"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={16} />
              <span>Excluir</span>
            </button>
          )}
          <div style={{ display: 'flex', gap: '0.6rem', marginInlineStart: 'auto' }}>
            <button type="button" className="btn" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              Salvar lançamento
            </button>
          </div>
        </div>
      </form>
    </NativeDialog>
  );
};
