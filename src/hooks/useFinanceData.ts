import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  addCardPurchase,
  AddCardPurchaseInput,
  copyFromPreviousMonth,
  createInitialAppData,
  deleteCardPurchase,
  deleteCreditCard,
  deleteEntryFromMonth,
  ensureMonthExists,
  getCreditCards,
  loadAppData,
  quickTogglePaid,
  registerPayment,
  RegisterPaymentInput,
  removePaymentRecord,
  ReplicateOptions,
  replicateValues,
  restoreDefaultTemplates,
  saveAppData,
  saveCreditCard,
  SaveCreditCardInput,
  SaveEntryInput,
  saveEntryWithInstallments,
  updateCardBillBaseAmount,
} from '../services/storage';
import { AppData, ThemePreference } from '../types/finance';
import { calculateSummary, deriveStatus } from '../utils/calculations';
import { getCurrentMonthKey, roundMoney, shiftMonthKey } from '../utils/currency';
import { generateSuggestions } from '../utils/suggestions';

export function useFinanceData() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentMonthKey());
  const [toastMessage, setToastMessage] = useState<string>('');

  const notify = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(''), 4200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    saveAppData(data);
  }, [data]);

  useEffect(() => {
    const root = document.documentElement;
    if (data.theme === 'system') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', data.theme);
    }
  }, [data.theme]);

  const currentMonthData = useMemo(() => {
    return ensureMonthExists(data, selectedMonth).months[selectedMonth]!;
  }, [data, selectedMonth]);

  const previousMonthKey = useMemo(() => shiftMonthKey(selectedMonth, -1), [selectedMonth]);
  const previousMonthData = data.months[previousMonthKey];

  const creditCards = useMemo(() => getCreditCards(data), [data]);

  const summary = useMemo(
    () => calculateSummary(currentMonthData, previousMonthData, creditCards),
    [currentMonthData, previousMonthData, creditCards],
  );

  const suggestions = useMemo(
    () => generateSuggestions(currentMonthData, summary, previousMonthData),
    [currentMonthData, summary, previousMonthData],
  );

  const changeMonth = useCallback((deltaOrKey: number | string) => {
    setSelectedMonth((prev) => {
      const nextKey = typeof deltaOrKey === 'number' ? shiftMonthKey(prev, deltaOrKey) : deltaOrKey;
      setData((cur) => ensureMonthExists(cur, nextKey));
      return nextKey;
    });
  }, []);

  const updateEntryAmount = useCallback(
    (entryId: string, newAmount: number) => {
      const safeAmount = roundMoney(Math.max(0, newAmount));
      setData((prev) => {
        const ensured = ensureMonthExists(prev, selectedMonth);
        const month = ensured.months[selectedMonth]!;
        return {
          ...ensured,
          months: {
            ...ensured.months,
            [selectedMonth]: {
              ...month,
              entries: month.entries.map((entry) => {
                if (entry.id !== entryId) return entry;
                const nextPaid = roundMoney(Math.min(entry.paidAmount, safeAmount));
                return {
                  ...entry,
                  amount: safeAmount,
                  paidAmount: nextPaid,
                  status: deriveStatus(safeAmount, nextPaid),
                  updatedAt: new Date().toISOString(),
                };
              }),
            },
          },
        };
      });
    },
    [selectedMonth],
  );

  const toggleEntryStatus = useCallback(
    (entryId: string) => {
      setData((prev) => quickTogglePaid(ensureMonthExists(prev, selectedMonth), selectedMonth, entryId));
    },
    [selectedMonth],
  );

  const registerEntryPayment = useCallback(
    (entryId: string, payment: RegisterPaymentInput) => {
      setData((prev) => registerPayment(prev, selectedMonth, entryId, payment));
      notify(
        payment.method === 'credit_card' && (payment.installments ?? 1) > 1
          ? `Baixa parcelada em ${payment.installments}x no cartão registrada!`
          : 'Baixa registrada e contabilizada!',
      );
    },
    [selectedMonth, notify],
  );

  const removeEntryPayment = useCallback(
    (entryId: string, paymentId: string) => {
      setData((prev) => removePaymentRecord(prev, selectedMonth, entryId, paymentId));
      notify('Baixa estornada.');
    },
    [selectedMonth, notify],
  );

  const saveEntry = useCallback(
    (input: SaveEntryInput) => {
      setData((prev) => saveEntryWithInstallments(prev, selectedMonth, input));
      notify(
        input.id
          ? `"${input.name}" atualizado!`
          : input.paymentMethod === 'credit_card' && (input.installments ?? 1) > 1
            ? `"${input.name}" lançado em ${input.installments}x no cartão!`
            : `"${input.name}" adicionado!`,
      );
    },
    [selectedMonth, notify],
  );

  const deleteEntry = useCallback(
    (entryId: string, deleteFutureInstallments: boolean = false) => {
      setData((prev) => deleteEntryFromMonth(prev, selectedMonth, entryId, deleteFutureInstallments));
      notify(deleteFutureInstallments ? 'Lançamento e parcelas futuras removidos.' : 'Lançamento removido.');
    },
    [selectedMonth, notify],
  );

  const copyPreviousMonth = useCallback(() => {
    setData((prev) => {
      const { data: nextData, copiedCount } = copyFromPreviousMonth(prev, selectedMonth);
      notify(
        copiedCount > 0
          ? `${copiedCount} valor(es) copiado(s) do mês anterior!`
          : 'Nenhum valor novo encontrado no mês anterior para copiar.',
      );
      return nextData;
    });
  }, [selectedMonth, notify]);

  const replicatePeriod = useCallback(
    (options: ReplicateOptions) => {
      setData((prev) => {
        const { data: nextData, monthsAffected, entriesUpdated } = replicateValues(prev, options);
        notify(
          entriesUpdated > 0
            ? `${entriesUpdated} valor(es) replicado(s) em ${monthsAffected} mês(es)!`
            : 'Nenhum valor foi alterado (verifique o mês de origem ou a opção de sobrescrever).',
        );
        return nextData;
      });
    },
    [notify],
  );

  const restoreDefaults = useCallback(() => {
    setData((prev) => {
      const { data: nextData, addedCount } = restoreDefaultTemplates(prev, selectedMonth);
      notify(
        addedCount > 0
          ? `${addedCount} item(ns) padrão restaurado(s).`
          : 'Todos os itens da planilha padrão já estão neste mês.',
      );
      return nextData;
    });
  }, [selectedMonth, notify]);

  const resetMonthValues = useCallback(() => {
    setData((prev) => {
      const ensured = ensureMonthExists(prev, selectedMonth);
      const month = ensured.months[selectedMonth]!;
      return {
        ...ensured,
        months: {
          ...ensured.months,
          [selectedMonth]: {
            ...month,
            entries: month.entries.map((e) => ({
              ...e,
              amount: 0,
              baseAmount: undefined,
              paidAmount: 0,
              status: 'pending' as const,
              payments: [],
              paidAt: undefined,
              updatedAt: new Date().toISOString(),
            })),
            cardPurchases: [],
          },
        },
      };
    });
    notify('Valores do mês zerados.');
  }, [selectedMonth, notify]);

  const importAppData = useCallback(
    (imported: AppData) => {
      const ensured = ensureMonthExists(imported, selectedMonth);
      setData(ensured);
      notify('Backup importado com sucesso!');
    },
    [selectedMonth, notify],
  );

  const reloadSeedPlanilha = useCallback(() => {
    setData((prev) => {
      const fresh = createInitialAppData(selectedMonth, true);
      return {
        ...fresh,
        theme: prev.theme,
      };
    });
    notify('Valores originais da planilha recarregados (2026–2027)!');
  }, [selectedMonth, notify]);

  const addDailyCardPurchase = useCallback(
    (input: AddCardPurchaseInput) => {
      setData((prev) => addCardPurchase(prev, selectedMonth, input));
      const parcelas = input.installments && input.installments > 1 ? ` (${input.installments}x)` : '';
      notify(`Gasto "${input.description}"${parcelas} somado na fatura e nas despesas!`);
    },
    [selectedMonth, notify],
  );

  const removeDailyCardPurchase = useCallback(
    (purchaseId: string, deleteFutureInstallments: boolean = false) => {
      setData((prev) => deleteCardPurchase(prev, selectedMonth, purchaseId, deleteFutureInstallments));
      notify('Gasto removido e fatura recalculada.');
    },
    [selectedMonth, notify],
  );

  const setCardBillBase = useCallback(
    (cardTemplateId: string, baseAmount: number) => {
      setData((prev) => updateCardBillBaseAmount(prev, selectedMonth, cardTemplateId, baseAmount));
      notify('Saldo base da fatura atualizado.');
    },
    [selectedMonth, notify],
  );

  const saveCard = useCallback(
    (input: SaveCreditCardInput) => {
      setData((prev) => saveCreditCard(prev, input, selectedMonth));
      notify(input.templateId ? `Cartão "${input.name}" atualizado!` : `Cartão "${input.name}" criado!`);
    },
    [selectedMonth, notify],
  );

  const removeCard = useCallback(
    (cardTemplateId: string, cardName: string) => {
      setData((prev) => deleteCreditCard(prev, cardTemplateId));
      notify(`Cartão "${cardName}" excluído.`);
    },
    [notify],
  );

  const setTheme = useCallback((theme: ThemePreference) => {
    setData((prev) => ({ ...prev, theme }));
  }, []);

  return {
    data,
    selectedMonth,
    currentMonthData,
    summary,
    suggestions,
    toastMessage,
    notify,
    changeMonth,
    updateEntryAmount,
    toggleEntryStatus,
    registerEntryPayment,
    removeEntryPayment,
    saveEntry,
    deleteEntry,
    copyPreviousMonth,
    replicatePeriod,
    restoreDefaults,
    reloadSeedPlanilha,
    resetMonthValues,
    importAppData,
    addDailyCardPurchase,
    removeDailyCardPurchase,
    setCardBillBase,
    creditCards,
    saveCard,
    removeCard,
    setTheme,
  };
}
