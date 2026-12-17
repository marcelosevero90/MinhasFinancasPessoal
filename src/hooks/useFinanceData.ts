import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  subscribeCloudAppData,
  syncChangedDataToCloud,
  uploadAppDataToCloud,
} from '../services/cloudSync';
import {
  getFirebaseServices,
  isFirebaseConfigured,
  parseFirebaseConfigText,
  saveFirebaseConfig,
} from '../services/firebase';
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

export type CloudSyncStatus =
  | 'unconfigured'
  | 'offline'
  | 'connecting'
  | 'synced'
  | 'empty_cloud'
  | 'error';

export interface CloudUserInfo {
  uid: string;
  email: string | null;
}

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mail ou senha inválidos.';
    case 'auth/email-already-in-use':
      return 'Este e-mail já possui conta criada. Use a aba "Entrar".';
    case 'auth/weak-password':
      return 'A senha deve ter pelo menos 6 caracteres.';
    case 'auth/invalid-email':
      return 'Informe um endereço de e-mail válido.';
    case 'auth/operation-not-allowed':
      return 'Ative o provedor E-mail/Senha no Firebase Console (Authentication > Sign-in method).';
    case 'auth/network-request-failed':
      return 'Sem conexão com o Firebase. Verifique sua internet.';
    default:
      return err instanceof Error ? err.message : 'Erro ao autenticar no Firebase.';
  }
}

export function useFinanceData() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getCurrentMonthKey());
  const [toastMessage, setToastMessage] = useState<string>('');

  const [cloudConfigVersion, setCloudConfigVersion] = useState(0);
  const [cloudConfigured, setCloudConfigured] = useState<boolean>(() => isFirebaseConfigured());
  const [cloudUser, setCloudUser] = useState<CloudUserInfo | null>(null);
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>(() =>
    isFirebaseConfigured() ? 'offline' : 'unconfigured',
  );
  const [cloudError, setCloudError] = useState<string>('');
  const [cloudSubVersion, setCloudSubVersion] = useState(0);

  const isApplyingRemoteRef = useRef(false);
  const lastSyncedDataRef = useRef<AppData | null>(null);
  const dataRef = useRef<AppData>(data);
  dataRef.current = data;
  const selectedMonthRef = useRef<string>(selectedMonth);
  selectedMonthRef.current = selectedMonth;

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

  // Monitora autenticação Firebase
  useEffect(() => {
    const services = getFirebaseServices();
    if (!services) {
      setCloudConfigured(false);
      setCloudUser(null);
      setCloudStatus('unconfigured');
      return;
    }

    setCloudConfigured(true);
    const unsub = onAuthStateChanged(services.auth, (user) => {
      if (user) {
        setCloudUser({ uid: user.uid, email: user.email });
        setCloudError('');
      } else {
        setCloudUser(null);
        lastSyncedDataRef.current = null;
        setCloudStatus('offline');
      }
    });
    return unsub;
  }, [cloudConfigVersion]);

  // Escuta alterações em tempo real no Firestore enquanto autenticado
  useEffect(() => {
    if (!cloudUser) return;
    const services = getFirebaseServices();
    if (!services) return;

    setCloudStatus('connecting');
    setCloudError('');

    const unsubscribe = subscribeCloudAppData(services.db, cloudUser.uid, {
      onRemoteData: (remoteData) => {
        const ensured = ensureMonthExists(remoteData, selectedMonthRef.current);
        isApplyingRemoteRef.current = true;
        lastSyncedDataRef.current = ensured;
        setData(ensured);
        setCloudStatus('synced');
        setCloudError('');
      },
      onCloudEmpty: () => {
        lastSyncedDataRef.current = null;
        setCloudStatus('empty_cloud');
      },
      onError: (msg) => {
        setCloudStatus('error');
        setCloudError(msg);
      },
    });

    return unsubscribe;
  }, [cloudUser, cloudSubVersion]);

  // Envia alterações locais para o Firestore com debounce curto
  useEffect(() => {
    if (!cloudUser || cloudStatus !== 'synced') return;
    if (isApplyingRemoteRef.current) {
      isApplyingRemoteRef.current = false;
      return;
    }

    const services = getFirebaseServices();
    if (!services) return;

    const snapshotToSync = data;
    const timer = window.setTimeout(() => {
      void syncChangedDataToCloud(
        services.db,
        cloudUser.uid,
        lastSyncedDataRef.current,
        snapshotToSync,
      )
        .then(() => {
          lastSyncedDataRef.current = snapshotToSync;
        })
        .catch((err) => {
          setCloudError(err instanceof Error ? err.message : 'Erro ao sincronizar na nuvem.');
        });
    }, 450);

    return () => window.clearTimeout(timer);
  }, [data, cloudUser, cloudStatus]);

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

  const pushDataToCloud = useCallback(
    async (overrideData?: AppData) => {
      const services = getFirebaseServices();
      if (!services || !cloudUser) {
        throw new Error('Conecte-se à conta da família antes de enviar para a nuvem.');
      }
      const targetData = ensureMonthExists(overrideData ?? dataRef.current, selectedMonthRef.current);
      setCloudError('');
      await uploadAppDataToCloud(services.db, cloudUser.uid, targetData);
      lastSyncedDataRef.current = targetData;
      if (overrideData) {
        isApplyingRemoteRef.current = true;
        setData(targetData);
      }
      const wasEmpty = cloudStatus === 'empty_cloud';
      setCloudStatus('synced');
      if (wasEmpty) {
        setCloudSubVersion((v) => v + 1);
      }
      notify('Dados enviados e sincronizados na nuvem!');
    },
    [cloudUser, cloudStatus, notify],
  );

  const importAppData = useCallback(
    (imported: AppData) => {
      const ensured = ensureMonthExists(imported, selectedMonth);
      setData(ensured);
      if (cloudUser) {
        void pushDataToCloud(ensured).catch((err) => {
          setCloudError(err instanceof Error ? err.message : 'Backup importado localmente, mas falhou ao enviar à nuvem.');
        });
      } else {
        notify('Backup importado com sucesso!');
      }
    },
    [selectedMonth, cloudUser, pushDataToCloud, notify],
  );

  const configureFirebase = useCallback(
    (configText: string): boolean => {
      const parsed = parseFirebaseConfigText(configText);
      if (!parsed) return false;
      saveFirebaseConfig(parsed);
      setCloudConfigured(true);
      setCloudConfigVersion((v) => v + 1);
      setCloudError('');
      notify('Configuração do Firebase salva neste navegador!');
      return true;
    },
    [notify],
  );

  const clearFirebaseConfig = useCallback(() => {
    saveFirebaseConfig(null);
    setCloudConfigured(false);
    setCloudUser(null);
    setCloudStatus('unconfigured');
    setCloudConfigVersion((v) => v + 1);
    notify('Configuração local do Firebase removida.');
  }, [notify]);

  const signInFamily = useCallback(
    async (email: string, password: string) => {
      const services = getFirebaseServices();
      if (!services) throw new Error('Firebase não configurado.');
      setCloudError('');
      try {
        await signInWithEmailAndPassword(services.auth, email.trim(), password);
        notify('Conectado à nuvem da família!');
      } catch (err) {
        const msg = mapFirebaseAuthError(err);
        setCloudError(msg);
        throw new Error(msg);
      }
    },
    [notify],
  );

  const createFamilyAccount = useCallback(
    async (email: string, password: string) => {
      const services = getFirebaseServices();
      if (!services) throw new Error('Firebase não configurado.');
      setCloudError('');
      try {
        await createUserWithEmailAndPassword(services.auth, email.trim(), password);
        notify('Conta da família criada e conectada!');
      } catch (err) {
        const msg = mapFirebaseAuthError(err);
        setCloudError(msg);
        throw new Error(msg);
      }
    },
    [notify],
  );

  const signOutFamily = useCallback(async () => {
    const services = getFirebaseServices();
    if (!services) return;
    await signOut(services.auth);
    lastSyncedDataRef.current = null;
    setCloudStatus('offline');
    notify('Desconectado da nuvem.');
  }, [notify]);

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
    cloudConfigured,
    cloudUser,
    cloudStatus,
    cloudError,
    configureFirebase,
    clearFirebaseConfig,
    signInFamily,
    createFamilyAccount,
    signOutFamily,
    pushDataToCloud,
    setTheme,
  };
}
