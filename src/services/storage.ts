import { CATEGORY_MAP, CREDIT_CARD_ACCOUNTS } from '../data/categories';
import { DEFAULT_TEMPLATES } from '../data/defaultItems';
import { buildSeededMonths, buildSicrediDec2026Purchases } from '../data/seedPlanilha';
import {
  AppData,
  CardPurchase,
  CreditCardAccount,
  EntryType,
  ItemTemplate,
  MonthData,
  MonthEntry,
  PaymentMethod,
  PaymentRecord,
  ThemePreference,
} from '../types/finance';
import { calculateAnnualReport, deriveStatus, getEffectivePaidAmount } from '../utils/calculations';
import { getCurrentMonthKey, getTodayISO, roundMoney, shiftMonthKey } from '../utils/currency';

export const STORAGE_KEY = 'minhas_financas_v2';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createEntryFromTemplate(template: ItemTemplate): MonthEntry {
  return {
    id: createId('entry'),
    templateId: template.id,
    name: template.name,
    type: template.type,
    categoryId: template.categoryId,
    amount: 0,
    paidAmount: 0,
    status: 'pending',
    isRecurring: template.isRecurring,
    payments: [],
    updatedAt: new Date().toISOString(),
  };
}

export function createInitialAppData(
  monthKey: string = getCurrentMonthKey(),
  withSeed: boolean = true,
): AppData {
  const templates = DEFAULT_TEMPLATES.map((t) => ({ ...t }));
  const months = withSeed ? buildSeededMonths(templates, createEntryFromTemplate) : {};
  if (!months[monthKey]) {
    months[monthKey] = {
      monthKey,
      entries: templates.map(createEntryFromTemplate),
    };
  }
  return {
    version: 1,
    templates,
    months,
    creditCards: CREDIT_CARD_ACCOUNTS.map((c) => ({ ...c })),
    sicrediDec2026Seeded: withSeed ? true : undefined,
    theme: 'system',
  };
}

export function normalizeEntry(raw: Partial<MonthEntry>): MonthEntry {
  const amount = roundMoney(Math.max(0, Number(raw.amount) || 0));
  const rawPaid =
    typeof raw.paidAmount === 'number' && Number.isFinite(raw.paidAmount)
      ? raw.paidAmount
      : raw.status === 'paid'
        ? amount
        : 0;
  const paidAmount = roundMoney(Math.min(Math.max(0, rawPaid), amount));
  const status = deriveStatus(amount, paidAmount);

  return {
    id: raw.id || createId('entry'),
    templateId: raw.templateId,
    name: (raw.name || 'Item sem nome').trim(),
    type: raw.type === 'income' ? 'income' : 'expense',
    categoryId: raw.categoryId && CATEGORY_MAP[raw.categoryId] ? raw.categoryId : raw.type === 'income' ? 'extras' : 'familia',
    amount,
    baseAmount: typeof raw.baseAmount === 'number' && Number.isFinite(raw.baseAmount) ? roundMoney(Math.max(0, raw.baseAmount)) : undefined,
    paidAmount,
    status,
    paymentMethod: raw.paymentMethod,
    creditCardName: raw.creditCardName,
    installments: raw.installments,
    installmentNumber: raw.installmentNumber,
    installmentGroupId: raw.installmentGroupId,
    dueDay: raw.dueDay,
    paidAt: raw.paidAt,
    payments: Array.isArray(raw.payments) ? raw.payments : [],
    notes: raw.notes,
    isRecurring: Boolean(raw.isRecurring),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

export function ensureMonthExists(data: AppData, monthKey: string): AppData {
  if (data.months[monthKey]) {
    return data;
  }
  const recurringTemplates = data.templates.filter((t) => t.isRecurring);
  const newMonth: MonthData = {
    monthKey,
    entries: recurringTemplates.map(createEntryFromTemplate),
  };
  return {
    ...data,
    months: {
      ...data.months,
      [monthKey]: newMonth,
    },
  };
}

function applySicrediDec2026SeedIfNeeded(data: AppData): AppData {
  if (data.sicrediDec2026Seeded) return data;
  const dec2026 = data.months['2026-12'];
  if (!dec2026) {
    return { ...data, sicrediDec2026Seeded: true };
  }
  const existingPurchases = dec2026.cardPurchases ?? [];
  const hasSicrediPurchases = existingPurchases.some((p) => p.cardTemplateId === 'tpl-sicredi-cartao');
  if (hasSicrediPurchases) {
    return { ...data, sicrediDec2026Seeded: true };
  }

  const seededPurchases = buildSicrediDec2026Purchases();
  const nextPurchases = [...seededPurchases, ...existingPurchases];
  const updatedMonth: MonthData = {
    ...dec2026,
    cardPurchases: nextPurchases,
    entries: dec2026.entries.map((e) =>
      e.templateId === 'tpl-sicredi-cartao' ? { ...e, baseAmount: 0 } : e,
    ),
  };

  const recalculated = recalculateCardBillMonth(
    updatedMonth,
    'tpl-sicredi-cartao',
    0,
    getCreditCards(data),
  );

  return {
    ...data,
    sicrediDec2026Seeded: true,
    months: {
      ...data.months,
      '2026-12': recalculated,
    },
  };
}

export function loadAppData(): AppData {
  const currentMonth = getCurrentMonthKey();
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createInitialAppData(currentMonth);
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialAppData(currentMonth);
      saveAppData(initial);
      return initial;
    }
    const parsed = parseBackupJSON(raw);
    const migrated = applySicrediDec2026SeedIfNeeded(ensureMonthExists(parsed, currentMonth));
    if (migrated !== parsed) {
      saveAppData(migrated);
    }
    return migrated;
  } catch {
    return createInitialAppData(currentMonth);
  }
}

export function saveAppData(data: AppData): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
  } catch {
    // Silencioso em modo privado/quota excedida
  }
}

export function splitInstallments(totalAmount: number, count: number): number[] {
  const safeCount = Math.max(1, Math.min(48, Math.floor(count)));
  const totalCents = Math.round(roundMoney(totalAmount) * 100);
  const baseCents = Math.floor(totalCents / safeCount);
  const remainder = totalCents - baseCents * safeCount;
  const result: number[] = [];
  for (let i = 0; i < safeCount; i++) {
    const cents = baseCents + (i === 0 ? remainder : 0);
    result.push(roundMoney(cents / 100));
  }
  return result;
}

export interface RegisterPaymentInput {
  amount: number;
  method: PaymentMethod;
  creditCardName?: string;
  installments?: number;
  startNextMonth?: boolean;
  date?: string;
  note?: string;
}

/**
 * Registra baixa parcial ou total em uma despesa/receita.
 * Se paga no Cartão de Crédito com parcelamento (> 1x), divide em parcelas nos próximos meses.
 */
export function registerPayment(
  data: AppData,
  monthKey: string,
  entryId: string,
  payment: RegisterPaymentInput,
): AppData {
  const withMonth = ensureMonthExists(data, monthKey);
  const month = withMonth.months[monthKey];
  const target = month.entries.find((e) => e.id === entryId);
  if (!target) return withMonth;

  const payAmount = roundMoney(Math.max(0, payment.amount));
  if (payAmount <= 0) return withMonth;

  const payDate = payment.date || getTodayISO();
  const isCreditInstallment =
    target.type === 'expense' &&
    payment.method === 'credit_card' &&
    (payment.installments ?? 1) > 1;

  if (isCreditInstallment) {
    const totalInstallments = Math.max(2, Math.min(48, Math.floor(payment.installments!)));
    const chunks = splitInstallments(payAmount, totalInstallments);
    const groupId = createId('parc');
    const cardName = payment.creditCardName?.trim() || 'Cartão de Crédito';
    const offset = payment.startNextMonth ? 1 : 0;

    // Atualiza o item original como pago/baixado no cartão se ele já tinha valor ou substitui pela 1ª parcela
    let nextData: AppData = {
      ...withMonth,
      months: { ...withMonth.months },
    };

    if (offset === 0) {
      // 1ª parcela substitui/atualiza a entrada no mês atual; restantes vão para os próximos meses
      const firstVal = chunks[0]!;
      const paymentRec: PaymentRecord = {
        id: createId('pay'),
        amount: firstVal,
        date: payDate,
        method: 'credit_card',
        creditCardName: cardName,
        installments: totalInstallments,
        note: payment.note || `Parcelado em ${totalInstallments}x no ${cardName}`,
      };

      const updatedEntry: MonthEntry = {
        ...target,
        amount: target.amount > 0 && target.amount > payAmount ? target.amount : firstVal,
        paidAmount: firstVal,
        status: deriveStatus(
          target.amount > 0 && target.amount > payAmount ? target.amount : firstVal,
          firstVal,
        ),
        paymentMethod: 'credit_card',
        creditCardName: cardName,
        installments: totalInstallments,
        installmentNumber: 1,
        installmentGroupId: groupId,
        paidAt: payDate,
        payments: [...(target.payments ?? []), paymentRec],
        updatedAt: new Date().toISOString(),
      };

      nextData.months[monthKey] = {
        ...month,
        entries: month.entries.map((e) => (e.id === entryId ? updatedEntry : e)),
      };
    } else {
      // Se joga tudo para a próxima fatura, marca o item original deste mês como quitado no cartão
      const finalAmount = target.amount > 0 ? target.amount : payAmount;
      const newPaid = roundMoney(Math.min(finalAmount, getEffectivePaidAmount(target) + payAmount));
      const paymentRec: PaymentRecord = {
        id: createId('pay'),
        amount: payAmount,
        date: payDate,
        method: 'credit_card',
        creditCardName: cardName,
        installments: totalInstallments,
        note: payment.note || `Transferido em ${totalInstallments}x no ${cardName}`,
      };
      nextData.months[monthKey] = {
        ...month,
        entries: month.entries.map((e) =>
          e.id === entryId
            ? {
                ...e,
                amount: finalAmount,
                paidAmount: newPaid,
                status: deriveStatus(finalAmount, newPaid),
                paymentMethod: 'credit_card',
                creditCardName: cardName,
                paidAt: payDate,
                payments: [...(e.payments ?? []), paymentRec],
                updatedAt: new Date().toISOString(),
              }
            : e,
        ),
      };
    }

    const startIndex = offset === 0 ? 1 : 0;
    for (let i = startIndex; i < totalInstallments; i++) {
      const targetMonthKey = shiftMonthKey(monthKey, i + offset);
      nextData = ensureMonthExists(nextData, targetMonthKey);
      const installmentValue = chunks[i]!;
      const futureEntry: MonthEntry = {
        id: createId('entry'),
        name: `${target.name} (${i + 1}/${totalInstallments})`,
        type: 'expense',
        categoryId: target.categoryId,
        amount: installmentValue,
        paidAmount: 0,
        status: 'pending',
        paymentMethod: 'credit_card',
        creditCardName: cardName,
        installments: totalInstallments,
        installmentNumber: i + 1,
        installmentGroupId: groupId,
        dueDay: target.dueDay,
        notes: payment.note || `Parcela ${i + 1}/${totalInstallments} • ${cardName}`,
        isRecurring: false,
        payments: [],
        updatedAt: new Date().toISOString(),
      };
      const targetMonth = nextData.months[targetMonthKey];
      nextData.months[targetMonthKey] = {
        ...targetMonth,
        entries: [...targetMonth.entries, futureEntry],
      };
    }

    return nextData;
  }

  // Baixa normal (Pix, Débito, Dinheiro, Boleto ou Crédito 1x)
  const effectiveAmount = target.amount > 0 ? target.amount : payAmount;
  const nextPaid = roundMoney(Math.min(effectiveAmount, getEffectivePaidAmount(target) + payAmount));
  const record: PaymentRecord = {
    id: createId('pay'),
    amount: payAmount,
    date: payDate,
    method: payment.method,
    creditCardName: payment.method === 'credit_card' ? payment.creditCardName?.trim() || 'Cartão de Crédito' : undefined,
    installments: payment.method === 'credit_card' ? 1 : undefined,
    note: payment.note,
  };

  const updated: MonthEntry = {
    ...target,
    amount: effectiveAmount,
    paidAmount: nextPaid,
    status: deriveStatus(effectiveAmount, nextPaid),
    paymentMethod: payment.method,
    creditCardName: record.creditCardName,
    paidAt: payDate,
    payments: [...(target.payments ?? []), record],
    updatedAt: new Date().toISOString(),
  };

  return {
    ...withMonth,
    months: {
      ...withMonth.months,
      [monthKey]: {
        ...month,
        entries: month.entries.map((e) => (e.id === entryId ? updated : e)),
      },
    },
  };
}

export function removePaymentRecord(
  data: AppData,
  monthKey: string,
  entryId: string,
  paymentId: string,
): AppData {
  const month = data.months[monthKey];
  if (!month) return data;

  return {
    ...data,
    months: {
      ...data.months,
      [monthKey]: {
        ...month,
        entries: month.entries.map((entry) => {
          if (entry.id !== entryId) return entry;
          const remainingPayments = (entry.payments ?? []).filter((p) => p.id !== paymentId);
          const nextPaid = roundMoney(
            Math.min(
              entry.amount,
              remainingPayments.reduce((acc, p) => acc + Math.max(0, p.amount), 0),
            ),
          );
          const lastPayment = remainingPayments[remainingPayments.length - 1];
          return {
            ...entry,
            paidAmount: nextPaid,
            status: deriveStatus(entry.amount, nextPaid),
            paidAt: lastPayment?.date,
            payments: remainingPayments,
            updatedAt: new Date().toISOString(),
          };
        }),
      },
    },
  };
}

export function quickTogglePaid(data: AppData, monthKey: string, entryId: string): AppData {
  const month = data.months[monthKey];
  if (!month) return data;

  const entry = month.entries.find((e) => e.id === entryId);
  if (!entry) return data;

  const isFullyPaid = entry.status === 'paid' || (entry.amount > 0 && getEffectivePaidAmount(entry) >= entry.amount);

  if (isFullyPaid) {
    return {
      ...data,
      months: {
        ...data.months,
        [monthKey]: {
          ...month,
          entries: month.entries.map((e) =>
            e.id === entryId
              ? {
                  ...e,
                  paidAmount: 0,
                  status: 'pending',
                  paidAt: undefined,
                  payments: [],
                  updatedAt: new Date().toISOString(),
                }
              : e,
          ),
        },
      },
    };
  }

  const remaining = roundMoney(Math.max(0, entry.amount - getEffectivePaidAmount(entry)));
  if (remaining <= 0) {
    // Se valor é 0, apenas marca como pago para organização visual
    return {
      ...data,
      months: {
        ...data.months,
        [monthKey]: {
          ...month,
          entries: month.entries.map((e) =>
            e.id === entryId
              ? {
                  ...e,
                  status: 'paid',
                  paidAt: getTodayISO(),
                  updatedAt: new Date().toISOString(),
                }
              : e,
          ),
        },
      },
    };
  }

  return registerPayment(data, monthKey, entryId, {
    amount: remaining,
    method: entry.paymentMethod ?? 'pix',
    creditCardName: entry.creditCardName,
    date: getTodayISO(),
    note: 'Baixa rápida',
  });
}

export interface SaveEntryInput {
  id?: string;
  name: string;
  type: EntryType;
  categoryId: string;
  amount: number;
  paidAmount?: number;
  paymentMethod?: PaymentMethod;
  creditCardName?: string;
  installments?: number;
  startNextMonth?: boolean;
  dueDay?: number;
  notes?: string;
  isRecurring: boolean;
}

export function saveEntryWithInstallments(
  data: AppData,
  monthKey: string,
  input: SaveEntryInput,
): AppData {
  let nextData = ensureMonthExists(data, monthKey);
  const now = new Date().toISOString();
  const cleanName = input.name.trim();
  const safeAmount = roundMoney(Math.max(0, input.amount));

  // Edição de lançamento existente
  if (input.id) {
    const month = nextData.months[monthKey];
    const existing = month.entries.find((e) => e.id === input.id);
    if (!existing) return nextData;

    const safePaid = roundMoney(
      Math.min(safeAmount, Math.max(0, input.paidAmount ?? existing.paidAmount)),
    );

    const updated: MonthEntry = {
      ...existing,
      name: cleanName,
      type: input.type,
      categoryId: input.categoryId,
      amount: safeAmount,
      paidAmount: safePaid,
      status: deriveStatus(safeAmount, safePaid),
      paymentMethod: input.paymentMethod,
      creditCardName: input.paymentMethod === 'credit_card' ? input.creditCardName : undefined,
      dueDay: input.dueDay,
      notes: input.notes?.trim() || undefined,
      isRecurring: input.isRecurring,
      updatedAt: now,
    };

    let nextTemplates = nextData.templates;
    if (existing.templateId) {
      nextTemplates = nextData.templates.map((t) =>
        t.id === existing.templateId
          ? { ...t, name: cleanName, type: input.type, categoryId: input.categoryId, isRecurring: input.isRecurring }
          : t,
      );
    }

    return {
      ...nextData,
      templates: nextTemplates,
      months: {
        ...nextData.months,
        [monthKey]: {
          ...month,
          entries: month.entries.map((e) => (e.id === input.id ? updated : e)),
        },
      },
    };
  }

  // Novo lançamento parcelado no Cartão de Crédito (> 1x)
  const installments =
    input.type === 'expense' && input.paymentMethod === 'credit_card'
      ? Math.max(1, Math.min(48, Math.floor(input.installments ?? 1)))
      : 1;

  if (installments > 1 && safeAmount > 0) {
    const chunks = splitInstallments(safeAmount, installments);
    const groupId = createId('parc');
    const cardName = input.creditCardName?.trim() || 'Cartão de Crédito';
    const offset = input.startNextMonth ? 1 : 0;

    for (let i = 0; i < installments; i++) {
      const targetMonthKey = shiftMonthKey(monthKey, i + offset);
      nextData = ensureMonthExists(nextData, targetMonthKey);
      const targetMonth = nextData.months[targetMonthKey];
      const installmentEntry: MonthEntry = {
        id: createId('entry'),
        name: `${cleanName} (${i + 1}/${installments})`,
        type: 'expense',
        categoryId: input.categoryId,
        amount: chunks[i]!,
        paidAmount: 0,
        status: 'pending',
        paymentMethod: 'credit_card',
        creditCardName: cardName,
        installments,
        installmentNumber: i + 1,
        installmentGroupId: groupId,
        dueDay: input.dueDay,
        notes: input.notes?.trim() || `Parcela ${i + 1}/${installments} • ${cardName}`,
        isRecurring: false,
        payments: [],
        updatedAt: now,
      };
      nextData.months[targetMonthKey] = {
        ...targetMonth,
        entries: [...targetMonth.entries, installmentEntry],
      };
    }

    return nextData;
  }

  // Novo lançamento simples (à vista / recorrente / crédito 1x)
  let templateId: string | undefined;
  let nextTemplates = nextData.templates;
  if (input.isRecurring) {
    templateId = createId('tpl');
    nextTemplates = [
      ...nextData.templates,
      {
        id: templateId,
        name: cleanName,
        type: input.type,
        categoryId: input.categoryId,
        isRecurring: true,
      },
    ];
  }

  const targetMonthKey =
    input.type === 'expense' && input.paymentMethod === 'credit_card' && input.startNextMonth
      ? shiftMonthKey(monthKey, 1)
      : monthKey;

  nextData = ensureMonthExists(nextData, targetMonthKey);
  const targetMonth = nextData.months[targetMonthKey];
  const initialPaid = roundMoney(Math.min(safeAmount, Math.max(0, input.paidAmount ?? 0)));
  const initialPayments: PaymentRecord[] =
    initialPaid > 0
      ? [
          {
            id: createId('pay'),
            amount: initialPaid,
            date: getTodayISO(),
            method: input.paymentMethod ?? 'pix',
            creditCardName: input.paymentMethod === 'credit_card' ? input.creditCardName : undefined,
          },
        ]
      : [];

  const createdEntry: MonthEntry = {
    id: createId('entry'),
    templateId,
    name: cleanName,
    type: input.type,
    categoryId: input.categoryId,
    amount: safeAmount,
    paidAmount: initialPaid,
    status: deriveStatus(safeAmount, initialPaid),
    paymentMethod: input.paymentMethod,
    creditCardName: input.paymentMethod === 'credit_card' ? input.creditCardName : undefined,
    installments: input.paymentMethod === 'credit_card' ? 1 : undefined,
    dueDay: input.dueDay,
    paidAt: initialPaid > 0 ? getTodayISO() : undefined,
    payments: initialPayments,
    notes: input.notes?.trim() || undefined,
    isRecurring: input.isRecurring,
    updatedAt: now,
  };

  return {
    ...nextData,
    templates: nextTemplates,
    months: {
      ...nextData.months,
      [targetMonthKey]: {
        ...targetMonth,
        entries: [...targetMonth.entries, createdEntry],
      },
    },
  };
}

export function deleteEntryFromMonth(
  data: AppData,
  monthKey: string,
  entryId: string,
  deleteFutureInstallments: boolean = false,
): AppData {
  const month = data.months[monthKey];
  if (!month) return data;
  const target = month.entries.find((e) => e.id === entryId);
  if (!target) return data;

  const nextMonths: Record<string, MonthData> = { ...data.months };

  if (deleteFutureInstallments && target.installmentGroupId) {
    for (const [mKey, mData] of Object.entries(nextMonths)) {
      if (mKey >= monthKey) {
        nextMonths[mKey] = {
          ...mData,
          entries: mData.entries.filter((e) => e.installmentGroupId !== target.installmentGroupId),
        };
      }
    }
  } else {
    nextMonths[monthKey] = {
      ...month,
      entries: month.entries.filter((e) => e.id !== entryId),
    };
  }

  return {
    ...data,
    months: nextMonths,
  };
}

export function copyFromPreviousMonth(data: AppData, targetMonthKey: string): { data: AppData; copiedCount: number } {
  const prevKey = shiftMonthKey(targetMonthKey, -1);
  const prevMonth = data.months[prevKey];
  if (!prevMonth) {
    return { data, copiedCount: 0 };
  }

  const ensured = ensureMonthExists(data, targetMonthKey);
  const targetMonth = ensured.months[targetMonthKey];

  const prevByTemplate = new Map<string, MonthEntry>();
  const prevByName = new Map<string, MonthEntry>();
  for (const prevEntry of prevMonth.entries) {
    if (prevEntry.templateId) prevByTemplate.set(prevEntry.templateId, prevEntry);
    prevByName.set(`${prevEntry.type}:${prevEntry.name.toLowerCase()}`, prevEntry);
  }

  let copiedCount = 0;
  const updatedEntries = targetMonth.entries.map((entry) => {
    const source =
      (entry.templateId ? prevByTemplate.get(entry.templateId) : undefined) ??
      prevByName.get(`${entry.type}:${entry.name.toLowerCase()}`);

    if (source && source.amount > 0 && entry.amount === 0) {
      copiedCount += 1;
      return {
        ...entry,
        amount: source.amount,
        paidAmount: 0,
        status: 'pending' as const,
        paymentMethod: source.paymentMethod,
        creditCardName: source.creditCardName,
        dueDay: source.dueDay,
        payments: [],
        updatedAt: new Date().toISOString(),
      };
    }
    return entry;
  });

  return {
    copiedCount,
    data: {
      ...ensured,
      months: {
        ...ensured.months,
        [targetMonthKey]: {
          ...targetMonth,
          entries: updatedEntries,
        },
      },
    },
  };
}

export function restoreDefaultTemplates(data: AppData, currentMonthKey: string): { data: AppData; addedCount: number } {
  let nextData = ensureMonthExists(data, currentMonthKey);
  const existingTemplateIds = new Set(nextData.templates.map((t) => t.id));
  const existingNames = new Set(nextData.templates.map((t) => `${t.type}:${t.name.toLowerCase()}`));

  const missingTemplates = DEFAULT_TEMPLATES.filter(
    (t) => !existingTemplateIds.has(t.id) && !existingNames.has(`${t.type}:${t.name.toLowerCase()}`),
  );

  if (missingTemplates.length === 0) {
    return { data: nextData, addedCount: 0 };
  }

  const currentMonth = nextData.months[currentMonthKey];
  const existingMonthTemplateIds = new Set(currentMonth.entries.map((e) => e.templateId).filter(Boolean));
  const existingMonthNames = new Set(currentMonth.entries.map((e) => `${e.type}:${e.name.toLowerCase()}`));

  const newEntries = missingTemplates
    .filter(
      (t) => !existingMonthTemplateIds.has(t.id) && !existingMonthNames.has(`${t.type}:${t.name.toLowerCase()}`),
    )
    .map(createEntryFromTemplate);

  nextData = {
    ...nextData,
    templates: [...nextData.templates, ...missingTemplates],
    months: {
      ...nextData.months,
      [currentMonthKey]: {
        ...currentMonth,
        entries: [...currentMonth.entries, ...newEntries],
      },
    },
  };

  return { data: nextData, addedCount: newEntries.length };
}

export function parseBackupJSON(jsonText: string): AppData {
  const parsed = JSON.parse(jsonText) as Partial<AppData>;
  if (!parsed || typeof parsed !== 'object' || !parsed.months || typeof parsed.months !== 'object') {
    throw new Error('Arquivo de backup inválido.');
  }

  const templates: ItemTemplate[] = Array.isArray(parsed.templates) && parsed.templates.length > 0
    ? parsed.templates.map((t) => ({
        id: String(t.id || createId('tpl')),
        name: String(t.name || 'Item'),
        type: t.type === 'income' ? 'income' : 'expense',
        categoryId: String(t.categoryId || (t.type === 'income' ? 'extras' : 'familia')),
        isRecurring: Boolean(t.isRecurring),
      }))
    : DEFAULT_TEMPLATES.map((t) => ({ ...t }));

  const months: Record<string, MonthData> = {};
  for (const [mKey, mVal] of Object.entries(parsed.months)) {
    if (mVal && Array.isArray(mVal.entries)) {
      months[mKey] = {
        monthKey: mKey,
        entries: mVal.entries.map((e) => normalizeEntry(e)),
        cardPurchases: Array.isArray(mVal.cardPurchases) ? mVal.cardPurchases : [],
      };
    }
  }

  const creditCards: CreditCardAccount[] = Array.isArray(parsed.creditCards)
    ? parsed.creditCards
        .filter((c) => c && typeof c === 'object' && typeof c.templateId === 'string' && typeof c.name === 'string')
        .map((c) => ({
          templateId: String(c.templateId),
          name: String(c.name).trim() || 'Cartão',
          shortName: String(c.shortName || c.name).trim() || 'Cartão',
          color: typeof c.color === 'string' && c.color.trim() ? c.color.trim() : '#8b5cf6',
        }))
    : CREDIT_CARD_ACCOUNTS.map((c) => ({ ...c }));

  const theme: ThemePreference =
    parsed.theme === 'light' || parsed.theme === 'dark' ? parsed.theme : 'system';

  return {
    version: 1,
    templates,
    months,
    creditCards,
    sicrediDec2026Seeded: parsed.sicrediDec2026Seeded ? true : undefined,
    theme,
  };
}

export function exportBackupJSON(data: AppData): string {
  return JSON.stringify(data, null, 2);
}

export function exportMonthCSV(monthData: MonthData): string {
  const headers = [
    'Mês',
    'Tipo',
    'Categoria',
    'Item',
    'Valor Total (R$)',
    'Valor Pago/Recebido (R$)',
    'Restante (R$)',
    'Status',
    'Forma de Pagamento',
    'Cartão',
    'Parcela',
    'Observações',
  ];

  const statusLabels = {
    pending: 'Pendente',
    partial: 'Parcial',
    paid: 'Quitado',
  };

  const escapeCell = (val: string | number | undefined): string => {
    const str = String(val ?? '');
    if (str.includes(';') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const formatDecimalBR = (num: number): string => num.toFixed(2).replace('.', ',');

  const rows = monthData.entries
    .filter((e) => e.amount > 0)
    .map((entry) => {
      const paid = getEffectivePaidAmount(entry);
      const remaining = roundMoney(Math.max(0, entry.amount - paid));
      const categoryName = CATEGORY_MAP[entry.categoryId]?.name ?? entry.categoryId;
      const parcela =
        entry.installments && entry.installments > 1
          ? `${entry.installmentNumber ?? 1}/${entry.installments}`
          : '';
      return [
        monthData.monthKey,
        entry.type === 'income' ? 'Receita' : 'Despesa',
        categoryName,
        entry.name,
        formatDecimalBR(entry.amount),
        formatDecimalBR(paid),
        formatDecimalBR(remaining),
        statusLabels[entry.status],
        entry.paymentMethod ?? '',
        entry.creditCardName ?? '',
        parcela,
        entry.notes ?? '',
      ]
        .map(escapeCell)
        .join(';');
    });

  return '\uFEFF' + [headers.map(escapeCell).join(';'), ...rows].join('\r\n');
}

export interface ReplicateOptions {
  sourceMonthKey: string;
  targetFromMonth: string;
  targetToMonth: string;
  scope: 'all' | 'expense' | 'income';
  overwriteExisting: boolean;
  includeZeroValues?: boolean;
}

export function listMonthRange(fromKey: string, toKey: string): string[] {
  if (!/^\d{4}-\d{2}$/.test(fromKey) || !/^\d{4}-\d{2}$/.test(toKey)) {
    return [];
  }
  if (fromKey > toKey) return [];

  const result: string[] = [];
  let cursor = fromKey;
  for (let i = 0; i < 36; i++) {
    result.push(cursor);
    if (cursor === toKey) break;
    cursor = shiftMonthKey(cursor, 1);
  }
  return result;
}

export function replicateValues(
  data: AppData,
  options: ReplicateOptions,
): { data: AppData; monthsAffected: number; entriesUpdated: number } {
  const sourceMonth = data.months[options.sourceMonthKey];
  if (!sourceMonth) {
    return { data, monthsAffected: 0, entriesUpdated: 0 };
  }

  const range = listMonthRange(options.targetFromMonth, options.targetToMonth).filter(
    (m) => m !== options.sourceMonthKey,
  );
  if (range.length === 0) {
    return { data, monthsAffected: 0, entriesUpdated: 0 };
  }

  const sourceEntries = sourceMonth.entries.filter((entry) => {
    if (entry.installmentGroupId) return false;
    if (options.scope !== 'all' && entry.type !== options.scope) return false;
    if (!options.includeZeroValues && entry.amount <= 0) return false;
    return true;
  });

  if (sourceEntries.length === 0) {
    return { data, monthsAffected: 0, entriesUpdated: 0 };
  }

  let nextData = data;
  let monthsAffected = 0;
  let entriesUpdated = 0;
  const now = new Date().toISOString();

  for (const targetMonthKey of range) {
    nextData = ensureMonthExists(nextData, targetMonthKey);
    const targetMonth = nextData.months[targetMonthKey]!;

    const byTemplate = new Map<string, number>();
    const byName = new Map<string, number>();
    const updatedEntries = targetMonth.entries.map((entry, idx) => {
      if (entry.templateId) byTemplate.set(entry.templateId, idx);
      byName.set(`${entry.type}:${entry.name.toLowerCase()}`, idx);
      return entry;
    });

    let changedInMonth = 0;

    for (const src of sourceEntries) {
      const existingIdx =
        (src.templateId ? byTemplate.get(src.templateId) : undefined) ??
        byName.get(`${src.type}:${src.name.toLowerCase()}`);

      if (existingIdx !== undefined) {
        const current = updatedEntries[existingIdx]!;
        if (options.overwriteExisting || (current.amount === 0 && src.amount > 0)) {
          updatedEntries[existingIdx] = {
            ...current,
            amount: src.amount,
            paidAmount: 0,
            status: 'pending',
            paymentMethod: src.paymentMethod,
            creditCardName: src.creditCardName,
            dueDay: src.dueDay,
            payments: [],
            paidAt: undefined,
            updatedAt: now,
          };
          changedInMonth += 1;
        }
      } else if (src.amount > 0) {
        const cloned: MonthEntry = {
          id: createId('entry'),
          templateId: src.templateId,
          name: src.name,
          type: src.type,
          categoryId: src.categoryId,
          amount: src.amount,
          paidAmount: 0,
          status: 'pending',
          paymentMethod: src.paymentMethod,
          creditCardName: src.creditCardName,
          dueDay: src.dueDay,
          notes: src.notes,
          isRecurring: src.isRecurring,
          payments: [],
          updatedAt: now,
        };
        updatedEntries.push(cloned);
        if (cloned.templateId) byTemplate.set(cloned.templateId, updatedEntries.length - 1);
        byName.set(`${cloned.type}:${cloned.name.toLowerCase()}`, updatedEntries.length - 1);
        changedInMonth += 1;
      }
    }

    if (changedInMonth > 0) {
      monthsAffected += 1;
      entriesUpdated += changedInMonth;
      nextData = {
        ...nextData,
        months: {
          ...nextData.months,
          [targetMonthKey]: {
            ...targetMonth,
            entries: updatedEntries,
          },
        },
      };
    }
  }

  return { data: nextData, monthsAffected, entriesUpdated };
}

export function exportYearCSV(data: AppData, year: number): string {
  const report = calculateAnnualReport(data, year);
  const headers = [
    'Mês',
    'Receitas (R$)',
    'Recebido (R$)',
    'Despesas (R$)',
    'Já Pago (R$)',
    'Falta Pagar (R$)',
    'Saldo Previsto (R$)',
    'Saldo em Caixa (R$)',
    'No Crédito (R$)',
    'Margem (%)',
  ];

  const fmt = (n: number) => n.toFixed(2).replace('.', ',');
  const rows = report.months.map((row) =>
    [
      `${row.label}/${year}`,
      fmt(row.totalIncome),
      fmt(row.receivedIncome),
      fmt(row.totalExpense),
      fmt(row.paidExpense),
      fmt(row.pendingExpense),
      fmt(row.balance),
      fmt(row.realizedBalance),
      fmt(row.creditCardTotal),
      `${row.savingsRate.toFixed(1).replace('.', ',')}%`,
    ].join(';'),
  );

  return '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
}

export interface AddCardPurchaseInput {
  cardTemplateId: string;
  description: string;
  date: string;
  amount: number;
  installments?: number;
  startNextMonth?: boolean;
  categoryId: string;
  notes?: string;
}

export function getCreditCards(data: AppData): CreditCardAccount[] {
  return data.creditCards ?? CREDIT_CARD_ACCOUNTS;
}

export interface SaveCreditCardInput {
  templateId?: string;
  name: string;
  shortName?: string;
  color: string;
}

export function saveCreditCard(
  data: AppData,
  input: SaveCreditCardInput,
  _currentMonthKey?: string,
): AppData {
  const name = input.name.trim();
  if (!name) return data;
  const shortName = (input.shortName ?? '').trim() || name;
  const color = input.color.trim() || '#8b5cf6';
  const currentCards = getCreditCards(data);

  if (input.templateId && currentCards.some((c) => c.templateId === input.templateId)) {
    const targetId = input.templateId;
    const updatedCards = currentCards.map((c) =>
      c.templateId === targetId ? { ...c, name, shortName, color } : c,
    );
    const updatedTemplates = data.templates.map((t) =>
      t.id === targetId ? { ...t, name } : t,
    );
    const now = new Date().toISOString();
    const updatedMonths: Record<string, MonthData> = {};
    for (const [mKey, mData] of Object.entries(data.months)) {
      updatedMonths[mKey] = {
        ...mData,
        entries: mData.entries.map((e) =>
          e.templateId === targetId ? { ...e, name, updatedAt: now } : e,
        ),
        cardPurchases: mData.cardPurchases?.map((p) =>
          p.cardTemplateId === targetId ? { ...p, cardName: name } : p,
        ),
      };
    }

    return {
      ...data,
      creditCards: updatedCards,
      templates: updatedTemplates,
      months: updatedMonths,
    };
  }

  const slug = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const baseId = slug ? `tpl-${slug}` : createId('tpl-card');
  const existingIds = new Set([
    ...currentCards.map((c) => c.templateId),
    ...data.templates.map((t) => t.id),
  ]);
  const templateId = existingIds.has(baseId) ? createId(baseId) : baseId;

  const newCard: CreditCardAccount = { templateId, name, shortName, color };
  const newTemplate: ItemTemplate = {
    id: templateId,
    name,
    type: 'expense',
    categoryId: 'cartoes',
    isRecurring: true,
  };

  const nextMonths: Record<string, MonthData> = {};
  for (const [mKey, mData] of Object.entries(data.months)) {
    if (mData.entries.some((e) => e.templateId === templateId)) {
      nextMonths[mKey] = mData;
    } else {
      nextMonths[mKey] = {
        ...mData,
        entries: [...mData.entries, createEntryFromTemplate(newTemplate)],
      };
    }
  }

  return {
    ...data,
    creditCards: [...currentCards, newCard],
    templates: [...data.templates, newTemplate],
    months: nextMonths,
  };
}

export function deleteCreditCard(data: AppData, cardTemplateId: string): AppData {
  const currentCards = getCreditCards(data);
  const updatedCards = currentCards.filter((c) => c.templateId !== cardTemplateId);
  const updatedTemplates = data.templates.filter((t) => t.id !== cardTemplateId);
  const updatedMonths: Record<string, MonthData> = {};

  for (const [mKey, mData] of Object.entries(data.months)) {
    updatedMonths[mKey] = {
      ...mData,
      entries: mData.entries.filter((e) => e.templateId !== cardTemplateId),
      cardPurchases: mData.cardPurchases?.filter((p) => p.cardTemplateId !== cardTemplateId),
    };
  }

  return {
    ...data,
    creditCards: updatedCards,
    templates: updatedTemplates,
    months: updatedMonths,
  };
}

function sumCardPurchases(purchases: CardPurchase[], cardTemplateId: string): number {
  return roundMoney(
    Math.max(
      0,
      purchases
        .filter((p) => p.cardTemplateId === cardTemplateId)
        .reduce((acc, p) => acc + p.amount, 0),
    ),
  );
}

function recalculateCardBillMonth(
  month: MonthData,
  cardTemplateId: string,
  prevPurchasesTotal: number,
  creditCards: CreditCardAccount[] = CREDIT_CARD_ACCOUNTS,
): MonthData {
  const purchases = month.cardPurchases ?? [];
  const nextPurchasesTotal = sumCardPurchases(purchases, cardTemplateId);

  const cardInfo = creditCards.find((c) => c.templateId === cardTemplateId);
  const existingIdx = month.entries.findIndex((e) => e.templateId === cardTemplateId);
  const now = new Date().toISOString();

  if (existingIdx === -1) {
    if (!cardInfo) return month;
    const newEntry: MonthEntry = {
      id: createId('entry'),
      templateId: cardTemplateId,
      name: cardInfo.name,
      type: 'expense',
      categoryId: 'cartoes',
      amount: nextPurchasesTotal,
      baseAmount: 0,
      paidAmount: 0,
      status: 'pending',
      isRecurring: true,
      payments: [],
      updatedAt: now,
    };
    return {
      ...month,
      entries: [...month.entries, newEntry],
    };
  }

  const target = month.entries[existingIdx]!;
  const baseAmount =
    typeof target.baseAmount === 'number'
      ? roundMoney(Math.max(0, target.baseAmount))
      : roundMoney(Math.max(0, target.amount - prevPurchasesTotal));

  const newAmount = roundMoney(baseAmount + nextPurchasesTotal);
  const nextPaid = roundMoney(Math.min(target.paidAmount, newAmount));

  const updatedEntries = month.entries.map((entry, idx) =>
    idx === existingIdx
      ? {
          ...entry,
          amount: newAmount,
          baseAmount,
          paidAmount: nextPaid,
          status: deriveStatus(newAmount, nextPaid),
          updatedAt: now,
        }
      : entry,
  );

  return {
    ...month,
    entries: updatedEntries,
  };
}

export function addCardPurchase(
  data: AppData,
  monthKey: string,
  input: AddCardPurchaseInput,
): AppData {
  const totalAmount = roundMoney(Math.max(0, input.amount));
  if (totalAmount <= 0) return data;

  const creditCards = getCreditCards(data);
  const cardInfo = creditCards.find((c) => c.templateId === input.cardTemplateId);
  const cardName = cardInfo?.name ?? 'Cartão de Crédito';
  const installments = Math.max(1, Math.min(24, Math.floor(input.installments ?? 1)));
  const offset = input.startNextMonth ? 1 : 0;
  const chunks = splitInstallments(totalAmount, installments);
  const groupId = installments > 1 ? createId('cardparc') : undefined;
  const now = new Date().toISOString();

  let nextData = data;

  for (let i = 0; i < installments; i++) {
    const targetMonthKey = shiftMonthKey(monthKey, i + offset);
    nextData = ensureMonthExists(nextData, targetMonthKey);
    const targetMonth = nextData.months[targetMonthKey]!;
    const currentPurchases = targetMonth.cardPurchases ?? [];
    const prevPurchasesTotal = sumCardPurchases(currentPurchases, input.cardTemplateId);

    const newPurchase: CardPurchase = {
      id: createId('cpay'),
      cardTemplateId: input.cardTemplateId,
      cardName,
      description: input.description.trim(),
      date: input.date || getTodayISO(),
      amount: chunks[i]!,
      totalAmount: installments > 1 ? totalAmount : undefined,
      installmentNumber: installments > 1 ? i + 1 : undefined,
      installments: installments > 1 ? installments : undefined,
      installmentGroupId: groupId,
      categoryId: input.categoryId,
      notes: input.notes?.trim() || undefined,
      createdAt: now,
    };

    const withPurchase: MonthData = {
      ...targetMonth,
      cardPurchases: [newPurchase, ...currentPurchases],
    };

    nextData = {
      ...nextData,
      months: {
        ...nextData.months,
        [targetMonthKey]: recalculateCardBillMonth(withPurchase, input.cardTemplateId, prevPurchasesTotal, creditCards),
      },
    };
  }

  return nextData;
}

export function deleteCardPurchase(
  data: AppData,
  monthKey: string,
  purchaseId: string,
  deleteFutureInstallments: boolean = false,
): AppData {
  const month = data.months[monthKey];
  if (!month || !month.cardPurchases) return data;

  const target = month.cardPurchases.find((p) => p.id === purchaseId);
  if (!target) return data;

  const creditCards = getCreditCards(data);
  let nextMonths = { ...data.months };

  if (deleteFutureInstallments && target.installmentGroupId) {
    for (const [mKey, mData] of Object.entries(nextMonths)) {
      if (mKey < monthKey || !mData.cardPurchases) continue;
      const prevPurchasesTotal = sumCardPurchases(mData.cardPurchases, target.cardTemplateId);
      const filtered = mData.cardPurchases.filter(
        (p) => p.installmentGroupId !== target.installmentGroupId,
      );
      if (filtered.length !== mData.cardPurchases.length) {
        nextMonths[mKey] = recalculateCardBillMonth(
          { ...mData, cardPurchases: filtered },
          target.cardTemplateId,
          prevPurchasesTotal,
          creditCards,
        );
      }
    }
  } else {
    const prevPurchasesTotal = sumCardPurchases(month.cardPurchases, target.cardTemplateId);
    const filtered = month.cardPurchases.filter((p) => p.id !== purchaseId);
    nextMonths[monthKey] = recalculateCardBillMonth(
      { ...month, cardPurchases: filtered },
      target.cardTemplateId,
      prevPurchasesTotal,
      creditCards,
    );
  }

  return {
    ...data,
    months: nextMonths,
  };
}

export function updateCardBillBaseAmount(
  data: AppData,
  monthKey: string,
  cardTemplateId: string,
  newBaseAmount: number,
): AppData {
  const ensured = ensureMonthExists(data, monthKey);
  const month = ensured.months[monthKey]!;
  const safeBase = roundMoney(Math.max(0, newBaseAmount));
  const purchasesTotal = sumCardPurchases(month.cardPurchases ?? [], cardTemplateId);
  const newAmount = roundMoney(safeBase + purchasesTotal);
  const now = new Date().toISOString();

  const hasEntry = month.entries.some((entry) => entry.templateId === cardTemplateId);
  let nextEntries = month.entries.map((entry) => {
    if (entry.templateId !== cardTemplateId) return entry;
    const nextPaid = roundMoney(Math.min(entry.paidAmount, newAmount));
    return {
      ...entry,
      baseAmount: safeBase,
      amount: newAmount,
      paidAmount: nextPaid,
      status: deriveStatus(newAmount, nextPaid),
      updatedAt: now,
    };
  });

  if (!hasEntry) {
    const cardInfo = getCreditCards(ensured).find((c) => c.templateId === cardTemplateId);
    if (cardInfo) {
      nextEntries = [
        ...nextEntries,
        {
          id: createId('entry'),
          templateId: cardTemplateId,
          name: cardInfo.name,
          type: 'expense',
          categoryId: 'cartoes',
          amount: newAmount,
          baseAmount: safeBase,
          paidAmount: 0,
          status: 'pending',
          isRecurring: true,
          payments: [],
          updatedAt: now,
        },
      ];
    }
  }

  return {
    ...ensured,
    months: {
      ...ensured.months,
      [monthKey]: {
        ...month,
        entries: nextEntries,
      },
    },
  };
}
