import { ALL_CATEGORIES, CATEGORY_MAP, isCardBillEntry, PAYMENT_METHOD_LABELS } from '../data/categories';
import {
  AppData,
  CategorySummary,
  CreditCardAccount,
  CreditCardSummary,
  EntryStatus,
  FinancialSummary,
  MonthData,
  MonthEntry,
  PaymentMethod,
} from '../types/finance';
import { formatShortMonthLabel, roundMoney } from './currency';

export function deriveStatus(amount: number, paidAmount: number): EntryStatus {
  const safeAmount = roundMoney(amount);
  const safePaid = roundMoney(paidAmount);
  if (safeAmount > 0 && safePaid >= safeAmount) return 'paid';
  if (safePaid > 0) return 'partial';
  return 'pending';
}

export function getEffectivePaidAmount(entry: MonthEntry): number {
  if (typeof entry.paidAmount === 'number' && Number.isFinite(entry.paidAmount)) {
    return roundMoney(Math.min(Math.max(0, entry.paidAmount), Math.max(0, entry.amount)));
  }
  if (entry.status === 'paid') {
    return roundMoney(Math.max(0, entry.amount));
  }
  return 0;
}

export function getRemainingAmount(entry: MonthEntry): number {
  return roundMoney(Math.max(0, entry.amount - getEffectivePaidAmount(entry)));
}

export function calculateSummary(
  monthData: MonthData,
  previousMonth?: MonthData,
  creditCards?: CreditCardAccount[],
): FinancialSummary {
  let totalIncome = 0;
  let receivedIncome = 0;
  let totalExpense = 0;
  let paidExpense = 0;
  let creditCardTotal = 0;
  let installmentsCount = 0;

  let essentialTotal = 0;
  let debtTotal = 0;
  let lifestyleTotal = 0;

  const categoryTotals: Record<string, { total: number; paid: number; count: number }> = {};
  const cardTotals: Record<string, { total: number; paid: number; count: number }> = {};

  for (const entry of monthData.entries) {
    const amount = roundMoney(Math.max(0, entry.amount));
    const paid = getEffectivePaidAmount(entry);

    if (entry.type === 'income') {
      totalIncome = roundMoney(totalIncome + amount);
      receivedIncome = roundMoney(receivedIncome + paid);
    } else {
      totalExpense = roundMoney(totalExpense + amount);
      paidExpense = roundMoney(paidExpense + paid);

      if (amount > 0) {
        const existing = categoryTotals[entry.categoryId] ?? { total: 0, paid: 0, count: 0 };
        existing.total = roundMoney(existing.total + amount);
        existing.paid = roundMoney(existing.paid + paid);
        existing.count += 1;
        categoryTotals[entry.categoryId] = existing;

        const category = CATEGORY_MAP[entry.categoryId];
        if (category?.group === 'debt') {
          debtTotal = roundMoney(debtTotal + amount);
        } else if (category?.group === 'lifestyle') {
          lifestyleTotal = roundMoney(lifestyleTotal + amount);
        } else {
          essentialTotal = roundMoney(essentialTotal + amount);
        }

        const isCardBill = isCardBillEntry(entry, creditCards);
        if (entry.paymentMethod === 'credit_card' || isCardBill) {
          creditCardTotal = roundMoney(creditCardTotal + amount);
          const cardName = isCardBill
            ? entry.name
            : entry.creditCardName?.trim() || 'Cartão não informado';
          const cardAcc = cardTotals[cardName] ?? { total: 0, paid: 0, count: 0 };
          cardAcc.total = roundMoney(cardAcc.total + amount);
          cardAcc.paid = roundMoney(cardAcc.paid + paid);
          if (isCardBill) {
            const purchasesForCard = (monthData.cardPurchases ?? []).filter(
              (p) => p.cardTemplateId === entry.templateId,
            );
            cardAcc.count += purchasesForCard.length > 0 ? purchasesForCard.length : 1;
          } else {
            cardAcc.count += 1;
          }
          cardTotals[cardName] = cardAcc;
        }
      }

      if ((entry.installments ?? 0) > 1 && amount > 0) {
        installmentsCount += 1;
      }
    }
  }

  for (const p of monthData.cardPurchases ?? []) {
    if ((p.installments ?? 0) > 1 && p.amount > 0) {
      installmentsCount += 1;
    }
  }

  const pendingIncome = roundMoney(Math.max(0, totalIncome - receivedIncome));
  const pendingExpense = roundMoney(Math.max(0, totalExpense - paidExpense));
  const receivedPercent = totalIncome > 0 ? Math.min(100, Math.round((receivedIncome / totalIncome) * 100)) : 0;
  const paidPercent = totalExpense > 0 ? Math.min(100, Math.round((paidExpense / totalExpense) * 100)) : 0;

  const balance = roundMoney(totalIncome - totalExpense);
  const realizedBalance = roundMoney(receivedIncome - paidExpense);
  const savingsRate = totalIncome > 0 ? roundMoney(((totalIncome - totalExpense) / totalIncome) * 100) : 0;
  const incomeCommitment = totalIncome > 0 ? roundMoney((totalExpense / totalIncome) * 100) : 0;

  const byCategory: CategorySummary[] = ALL_CATEGORIES
    .filter((cat) => cat.type === 'expense' && (categoryTotals[cat.id]?.total ?? 0) > 0)
    .map((cat) => {
      const stats = categoryTotals[cat.id]!;
      return {
        categoryId: cat.id,
        name: cat.name,
        color: cat.color,
        total: stats.total,
        paid: stats.paid,
        percentOfExpense: totalExpense > 0 ? roundMoney((stats.total / totalExpense) * 100) : 0,
        percentOfIncome: totalIncome > 0 ? roundMoney((stats.total / totalIncome) * 100) : 0,
        count: stats.count,
      };
    })
    .sort((a, b) => b.total - a.total);

  const creditCardByCard: CreditCardSummary[] = Object.entries(cardTotals)
    .map(([cardName, stats]) => ({
      cardName,
      total: stats.total,
      paid: stats.paid,
      count: stats.count,
    }))
    .sort((a, b) => b.total - a.total);

  const topExpenses = monthData.entries
    .filter((entry) => entry.type === 'expense' && entry.amount > 0)
    .slice()
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  const denominator = totalIncome > 0 ? totalIncome : totalExpense;
  const rule503020 = {
    essentialPercent: denominator > 0 ? Math.round((essentialTotal / denominator) * 100) : 0,
    debtPercent: denominator > 0 ? Math.round((debtTotal / denominator) * 100) : 0,
    lifestylePercent: denominator > 0 ? Math.round((lifestyleTotal / denominator) * 100) : 0,
    essentialTotal,
    debtTotal,
    lifestyleTotal,
  };

  let expenseDiffPercent: number | null = null;
  let topIncreaseItem: { name: string; diff: number } | null = null;

  if (previousMonth) {
    const prevExpense = previousMonth.entries
      .filter((e) => e.type === 'expense')
      .reduce((acc, e) => acc + Math.max(0, e.amount), 0);

    if (prevExpense > 0 && totalExpense > 0) {
      expenseDiffPercent = roundMoney(((totalExpense - prevExpense) / prevExpense) * 100);

      const prevByName = new Map<string, number>();
      for (const prev of previousMonth.entries) {
        if (prev.type === 'expense') {
          prevByName.set(prev.name.toLowerCase(), (prevByName.get(prev.name.toLowerCase()) ?? 0) + prev.amount);
        }
      }

      let maxDiff = 0;
      let maxName = '';
      for (const cur of monthData.entries) {
        if (cur.type === 'expense' && cur.amount > 0) {
          const prevVal = prevByName.get(cur.name.toLowerCase()) ?? 0;
          const diff = roundMoney(cur.amount - prevVal);
          if (prevVal > 0 && diff > maxDiff) {
            maxDiff = diff;
            maxName = cur.name;
          }
        }
      }
      if (maxDiff > 0 && maxName) {
        topIncreaseItem = { name: maxName, diff: maxDiff };
      }
    }
  }

  const healthScore = computeHealthScore({
    totalIncome,
    totalExpense,
    savingsRate,
    debtTotal,
    entries: monthData.entries,
  });

  return {
    totalIncome,
    receivedIncome,
    pendingIncome,
    receivedPercent,
    totalExpense,
    paidExpense,
    pendingExpense,
    paidPercent,
    balance,
    realizedBalance,
    savingsRate,
    incomeCommitment,
    creditCardTotal,
    creditCardByCard,
    installmentsCount,
    byCategory,
    topExpenses,
    healthScore,
    rule503020,
    expenseDiffPercent,
    topIncreaseItem,
  };
}

function computeHealthScore(params: {
  totalIncome: number;
  totalExpense: number;
  savingsRate: number;
  debtTotal: number;
  entries: MonthEntry[];
}): number {
  const { totalIncome, totalExpense, savingsRate, debtTotal, entries } = params;
  if (totalIncome === 0 && totalExpense === 0) return 50;
  if (totalIncome === 0 && totalExpense > 0) return 15;

  let score = 70;

  // Saldo e taxa de economia
  if (savingsRate >= 20) score += 20;
  else if (savingsRate >= 10) score += 10;
  else if (savingsRate >= 0) score += 0;
  else if (savingsRate >= -15) score -= 22;
  else score -= 35;

  // Peso de cartões + empréstimos na renda
  const debtRatio = totalIncome > 0 ? (debtTotal / totalIncome) * 100 : 0;
  if (debtRatio > 45) score -= 25;
  else if (debtRatio > 30) score -= 15;
  else if (debtRatio > 20) score -= 5;
  else score += 5;

  // Penalidade se houver juros/limites ativos
  const hasInterestOrLimit = entries.some(
    (e) =>
      e.type === 'expense' &&
      e.amount > 0 &&
      /(juro|limite)/i.test(e.name),
  );
  if (hasInterestOrLimit) {
    score -= 10;
  }

  return Math.max(5, Math.min(100, Math.round(score)));
}

export interface AnnualMonthRow {
  monthKey: string;
  label: string;
  totalIncome: number;
  receivedIncome: number;
  totalExpense: number;
  paidExpense: number;
  pendingExpense: number;
  balance: number;
  realizedBalance: number;
  savingsRate: number;
  creditCardTotal: number;
  hasData: boolean;
}

export interface AnnualReport {
  year: number;
  months: AnnualMonthRow[];
  yearIncome: number;
  yearReceivedIncome: number;
  yearExpense: number;
  yearPaidExpense: number;
  yearPendingExpense: number;
  yearBalance: number;
  yearRealizedBalance: number;
  avgMonthlyExpense: number;
  avgMonthlyIncome: number;
  activeMonthsCount: number;
  bestMonth: AnnualMonthRow | null;
  worstMonth: AnnualMonthRow | null;
}

export function calculateAnnualReport(data: AppData, year: number): AnnualReport {
  const months: AnnualMonthRow[] = [];
  let yearIncome = 0;
  let yearReceivedIncome = 0;
  let yearExpense = 0;
  let yearPaidExpense = 0;
  let yearPendingExpense = 0;

  for (let m = 1; m <= 12; m++) {
    const monthKey = `${year}-${String(m).padStart(2, '0')}`;
    const monthData = data.months[monthKey];

    if (!monthData) {
      months.push({
        monthKey,
        label: formatShortMonthLabel(monthKey).split('/')[0] ?? String(m),
        totalIncome: 0,
        receivedIncome: 0,
        totalExpense: 0,
        paidExpense: 0,
        pendingExpense: 0,
        balance: 0,
        realizedBalance: 0,
        savingsRate: 0,
        creditCardTotal: 0,
        hasData: false,
      });
      continue;
    }

    const summary = calculateSummary(monthData, undefined, data.creditCards);
    const hasData = summary.totalIncome > 0 || summary.totalExpense > 0;
    yearIncome = roundMoney(yearIncome + summary.totalIncome);
    yearReceivedIncome = roundMoney(yearReceivedIncome + summary.receivedIncome);
    yearExpense = roundMoney(yearExpense + summary.totalExpense);
    yearPaidExpense = roundMoney(yearPaidExpense + summary.paidExpense);
    yearPendingExpense = roundMoney(yearPendingExpense + summary.pendingExpense);

    months.push({
      monthKey,
      label: formatShortMonthLabel(monthKey).split('/')[0] ?? String(m),
      totalIncome: summary.totalIncome,
      receivedIncome: summary.receivedIncome,
      totalExpense: summary.totalExpense,
      paidExpense: summary.paidExpense,
      pendingExpense: summary.pendingExpense,
      balance: summary.balance,
      realizedBalance: summary.realizedBalance,
      savingsRate: summary.savingsRate,
      creditCardTotal: summary.creditCardTotal,
      hasData,
    });
  }

  const active = months.filter((r) => r.hasData);
  const activeMonthsCount = active.length;
  const bestMonth = active.length > 0 ? active.slice().sort((a, b) => b.balance - a.balance)[0]! : null;
  const worstMonth = active.length > 0 ? active.slice().sort((a, b) => a.balance - b.balance)[0]! : null;

  return {
    year,
    months,
    yearIncome,
    yearReceivedIncome,
    yearExpense,
    yearPaidExpense,
    yearPendingExpense,
    yearBalance: roundMoney(yearIncome - yearExpense),
    yearRealizedBalance: roundMoney(yearReceivedIncome - yearPaidExpense),
    avgMonthlyExpense: activeMonthsCount > 0 ? roundMoney(yearExpense / activeMonthsCount) : 0,
    avgMonthlyIncome: activeMonthsCount > 0 ? roundMoney(yearIncome / activeMonthsCount) : 0,
    activeMonthsCount,
    bestMonth,
    worstMonth,
  };
}

export interface PaymentMethodBreakdown {
  key: PaymentMethod | 'unassigned';
  label: string;
  total: number;
  paid: number;
  count: number;
}

export function calculatePaymentMethodBreakdown(
  monthData: MonthData,
  creditCards?: CreditCardAccount[],
): PaymentMethodBreakdown[] {
  const acc: Record<string, { total: number; paid: number; count: number }> = {};

  for (const entry of monthData.entries) {
    if (entry.type !== 'expense' || entry.amount <= 0) continue;
    const key = entry.paymentMethod ?? (isCardBillEntry(entry, creditCards) ? 'credit_card' : 'unassigned');
    const current = acc[key] ?? { total: 0, paid: 0, count: 0 };
    current.total = roundMoney(current.total + entry.amount);
    current.paid = roundMoney(current.paid + getEffectivePaidAmount(entry));
    current.count += 1;
    acc[key] = current;
  }

  return Object.entries(acc)
    .map(([key, stats]) => ({
      key: key as PaymentMethod | 'unassigned',
      label:
        key === 'unassigned'
          ? 'Sem forma definida'
          : PAYMENT_METHOD_LABELS[key as PaymentMethod],
      total: stats.total,
      paid: stats.paid,
      count: stats.count,
    }))
    .sort((a, b) => b.total - a.total);
}
