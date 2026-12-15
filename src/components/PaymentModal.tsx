import React, { useEffect, useMemo, useState } from 'react';
import { CreditCard, RotateCcw, Trash2, X } from 'lucide-react';
import { DEFAULT_CREDIT_CARDS, PAYMENT_METHOD_LABELS } from '../data/categories';
import { RegisterPaymentInput } from '../services/storage';
import { CreditCardAccount, MonthEntry, PaymentMethod } from '../types/finance';
import { getEffectivePaidAmount, getRemainingAmount } from '../utils/calculations';
import { formatBRL, formatDateBR, formatInputCurrency, getTodayISO, parseBRL, roundMoney } from '../utils/currency';
import { NativeDialog } from './NativeDialog';

interface PaymentModalProps {
  entry: MonthEntry | null;
  creditCards?: CreditCardAccount[];
  onClose: () => void;
  onRegisterPayment: (entryId: string, payment: RegisterPaymentInput) => void;
  onRemovePayment: (entryId: string, paymentId: string) => void;
}

const PAYMENT_METHODS: PaymentMethod[] = ['pix', 'debit', 'cash', 'boleto', 'credit_card'];

export const PaymentModal: React.FC<PaymentModalProps> = ({
  entry,
  creditCards,
  onClose,
  onRegisterPayment,
  onRemovePayment,
}) => {
  const cardOptions = useMemo(() => {
    const names = creditCards && creditCards.length > 0 ? creditCards.map((c) => c.name) : DEFAULT_CREDIT_CARDS.filter((c) => c !== 'Outro cartão');
    return [...names, 'Outro cartão'];
  }, [creditCards]);

  const [amountInput, setAmountInput] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('pix');
  const [cardChoice, setCardChoice] = useState<string>(cardOptions[0]!);
  const [customCardName, setCustomCardName] = useState('');
  const [installments, setInstallments] = useState<number>(1);
  const [startNextMonth, setStartNextMonth] = useState<boolean>(false);
  const [payDate, setPayDate] = useState<string>(getTodayISO());
  const [note, setNote] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    if (!entry) return;
    const remaining = getRemainingAmount(entry);
    const defaultVal = remaining > 0 ? remaining : entry.amount;
    setAmountInput(formatInputCurrency(defaultVal));
    setMethod(entry.paymentMethod ?? 'pix');
    if (entry.creditCardName && cardOptions.includes(entry.creditCardName)) {
      setCardChoice(entry.creditCardName);
      setCustomCardName('');
    } else if (entry.creditCardName) {
      setCardChoice('Outro cartão');
      setCustomCardName(entry.creditCardName);
    } else {
      setCardChoice(cardOptions[0]!);
      setCustomCardName('');
    }
    setInstallments(1);
    setStartNextMonth(false);
    setPayDate(getTodayISO());
    setNote('');
    setErrorMsg('');
  }, [entry, cardOptions]);

  if (!entry) return null;

  const isExpense = entry.type === 'expense';
  const paidAlready = getEffectivePaidAmount(entry);
  const remaining = getRemainingAmount(entry);
  const parsedAmount = parseBRL(amountInput);
  const resolvedCardName =
    cardChoice === 'Outro cartão' ? customCardName.trim() || 'Outro cartão' : cardChoice;
  const installmentValue =
    installments > 1 && parsedAmount > 0 ? roundMoney(parsedAmount / installments) : parsedAmount;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedAmount <= 0) {
      setErrorMsg('Informe um valor maior que R$ 0,00 para dar baixa.');
      return;
    }

    onRegisterPayment(entry.id, {
      amount: parsedAmount,
      method: isExpense ? method : method === 'credit_card' ? 'pix' : method,
      creditCardName: isExpense && method === 'credit_card' ? resolvedCardName : undefined,
      installments: isExpense && method === 'credit_card' ? installments : 1,
      startNextMonth: isExpense && method === 'credit_card' ? startNextMonth : false,
      date: payDate,
      note: note.trim() || undefined,
    });
    onClose();
  };

  return (
    <NativeDialog open={Boolean(entry)} onClose={onClose} labelledBy="payment-modal-title">
      <div className="dialog-head">
        <h2 id="payment-modal-title" className="dialog-title">
          {isExpense ? 'Dar baixa no pagamento' : 'Registrar recebimento'}
        </h2>
        <button
          type="button"
          className="btn btn-icon"
          onClick={onClose}
          aria-label="Fechar janela de baixa"
        >
          <X size={18} />
        </button>
      </div>

      <form className="dialog-body" onSubmit={handleSubmit} noValidate>
        <div
          style={{
            background: 'var(--surface-muted)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)',
            padding: '0.85rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.35rem',
          }}
        >
          <strong style={{ fontSize: '1rem' }}>{entry.name}</strong>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            <span>Valor da conta: <strong>{formatBRL(entry.amount)}</strong></span>
            <span>Já baixado: <strong className="text-success">{formatBRL(paidAlready)}</strong></span>
            <span>Falta: <strong className={remaining > 0 ? 'text-danger' : 'text-success'}>{formatBRL(remaining)}</strong></span>
          </div>
        </div>

        <div className="form-grid-2">
          <div className="form-field">
            <label htmlFor="pay-amount" className="form-label">
              Valor da baixa (R$) *
            </label>
            <input
              id="pay-amount"
              name="amount"
              type="text"
              inputMode="decimal"
              className="input"
              placeholder="0,00"
              value={amountInput}
              onChange={(e) => {
                setAmountInput(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              aria-invalid={Boolean(errorMsg)}
              aria-describedby={errorMsg ? 'pay-amount-error' : 'pay-amount-hint'}
              autoFocus
              required
            />
            {errorMsg ? (
              <span id="pay-amount-error" className="form-hint text-danger" role="alert">
                {errorMsg}
              </span>
            ) : (
              <span id="pay-amount-hint" className="form-hint">
                Você pode lançar valor parcial ou total.
              </span>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="pay-date" className="form-label">
              Data da baixa
            </label>
            <input
              id="pay-date"
              name="date"
              type="date"
              className="input"
              value={payDate}
              onChange={(e) => setPayDate(e.target.value)}
            />
          </div>
        </div>

        {remaining > 0 && (
          <div className="pills-row">
            <button
              type="button"
              className="pill"
              onClick={() => setAmountInput(formatInputCurrency(remaining))}
            >
              Total restante ({formatBRL(remaining)})
            </button>
            {remaining >= 20 && (
              <button
                type="button"
                className="pill"
                onClick={() => setAmountInput(formatInputCurrency(roundMoney(remaining / 2)))}
              >
                Metade ({formatBRL(roundMoney(remaining / 2))})
              </button>
            )}
          </div>
        )}

        <fieldset className="fieldset-clean">
          <legend>{isExpense ? 'Forma de pagamento' : 'Forma de recebimento'}</legend>
          <div className="radio-group">
            {PAYMENT_METHODS.filter((m) => isExpense || m !== 'credit_card').map((m) => (
              <label key={m} className="radio-card">
                <input
                  type="radio"
                  name="paymentMethod"
                  value={m}
                  checked={method === m}
                  onChange={() => setMethod(m)}
                />
                {m === 'credit_card' && <CreditCard size={15} />}
                <span>{PAYMENT_METHOD_LABELS[m]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {isExpense && method === 'credit_card' && (
          <div
            style={{
              background: 'var(--credit-soft)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-sm)',
              padding: '0.9rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.8rem',
            }}
          >
            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="pay-card" className="form-label">
                  Cartão utilizado
                </label>
                <select
                  id="pay-card"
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

              <div className="form-field">
                <label htmlFor="pay-installments" className="form-label">
                  Parcelamento a crédito
                </label>
                <select
                  id="pay-installments"
                  className="select"
                  value={installments}
                  onChange={(e) => setInstallments(Number(e.target.value))}
                >
                  <option value={1}>1x (à vista no crédito)</option>
                  {Array.from({ length: 23 }, (_, idx) => idx + 2).map((n) => (
                    <option key={n} value={n}>
                      {n}x no cartão
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {cardChoice === 'Outro cartão' && (
              <div className="form-field">
                <label htmlFor="pay-custom-card" className="form-label">
                  Nome do cartão
                </label>
                <input
                  id="pay-custom-card"
                  type="text"
                  className="input"
                  placeholder="Ex.: Inter, Caixa, Mercado Pago"
                  value={customCardName}
                  onChange={(e) => setCustomCardName(e.target.value)}
                />
              </div>
            )}

            {installments > 1 && parsedAmount > 0 && (
              <>
                <div style={{ fontSize: '0.9rem', fontWeight: 700 }} className="text-credit">
                  Serão lançadas {installments} parcelas de ~{formatBRL(installmentValue)} nos próximos meses ({resolvedCardName}).
                </div>
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={startNextMonth}
                    onChange={(e) => setStartNextMonth(e.target.checked)}
                  />
                  <span>Cobrar 1ª parcela apenas na fatura do próximo mês</span>
                </label>
              </>
            )}
          </div>
        )}

        <div className="form-field">
          <label htmlFor="pay-note" className="form-label">
            Observação (opcional)
          </label>
          <input
            id="pay-note"
            type="text"
            className="input"
            placeholder="Ex.: Pago via app, comprovante guardado..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        {(entry.payments?.length ?? 0) > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <span className="form-label">Histórico de baixas neste item</span>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {entry.payments!.map((p) => (
                <li
                  key={p.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '0.5rem',
                    padding: '0.5rem 0.7rem',
                    background: 'var(--surface-muted)',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    fontSize: '0.84rem',
                  }}
                >
                  <div>
                    <strong>{formatBRL(p.amount)}</strong> • {PAYMENT_METHOD_LABELS[p.method]}
                    {p.creditCardName ? ` (${p.creditCardName})` : ''} • {formatDateBR(p.date)}
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-soft-danger"
                    onClick={() => onRemovePayment(entry.id, p.id)}
                    title="Estornar esta baixa"
                  >
                    <RotateCcw size={14} />
                    <span>Estornar</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="dialog-foot">
          <button type="button" className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary">
            <Trash2 size={0} className="visually-hidden" />
            Confirmar baixa
          </button>
        </div>
      </form>
    </NativeDialog>
  );
};
