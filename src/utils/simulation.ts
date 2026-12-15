import { AppData } from '../types/finance';
import { calculateSummary } from './calculations';
import { formatShortMonthLabel, roundMoney, shiftMonthKey } from './currency';

export interface SimulatedPlanItem {
  id: string;
  description: string;
  totalAmount: number;
  installments: number;
  startMonthKey: string;
  kind: 'expense' | 'income';
}

export interface MonthSimulationRow {
  monthKey: string;
  label: string;
  isProjected: boolean;
  baseIncome: number;
  baseExpense: number;
  baseBalance: number;
  simulatedExpenseDelta: number;
  simulatedIncomeDelta: number;
  simulatedBalance: number;
  cumulativeBaseBalance: number;
  cumulativeSimulatedBalance: number;
  activeItems: Array<{ description: string; installmentLabel: string; amount: number; kind: 'expense' | 'income' }>;
}

export interface SimulationProjection {
  rows: MonthSimulationRow[];
  totalSimulatedExpense: number;
  totalSimulatedIncome: number;
  finalCumulativeBase: number;
  finalCumulativeSimulated: number;
  negativeMonthsBase: number;
  negativeMonthsSimulated: number;
  worstSimulatedMonth: MonthSimulationRow | null;
}

function splitEvenly(totalAmount: number, count: number): number[] {
  const safeCount = Math.max(1, Math.min(60, Math.floor(count)));
  const totalCents = Math.round(roundMoney(Math.max(0, totalAmount)) * 100);
  const baseCents = Math.floor(totalCents / safeCount);
  const remainder = totalCents - baseCents * safeCount;
  const result: number[] = [];
  for (let i = 0; i < safeCount; i++) {
    result.push(roundMoney((baseCents + (i === 0 ? remainder : 0)) / 100));
  }
  return result;
}

function monthDiff(fromKey: string, toKey: string): number {
  const [fy, fm] = fromKey.split('-').map(Number);
  const [ty, tm] = toKey.split('-').map(Number);
  if (!fy || !fm || !ty || !tm) return 0;
  return (ty - fy) * 12 + (tm - fm);
}

export function projectFutureMonths(
  data: AppData,
  startMonthKey: string,
  horizonMonths: number,
  plans: SimulatedPlanItem[],
): SimulationProjection {
  const safeHorizon = Math.max(1, Math.min(36, Math.floor(horizonMonths)));

  // Encontra o último mês com valores reais para usar como referência caso um mês futuro não exista
  const knownMonths = Object.keys(data.months)
    .sort()
    .map((mKey) => {
      const s = calculateSummary(data.months[mKey]!);
      return { monthKey: mKey, income: s.totalIncome, expense: s.totalExpense };
    })
    .filter((m) => m.income > 0 || m.expense > 0);

  const fallbackRef = knownMonths.length > 0
    ? knownMonths[knownMonths.length - 1]!
    : { income: 0, expense: 0 };

  // Pré-calcula as parcelas de cada item simulado por mês
  const planChunks = plans.map((plan) => ({
    plan,
    chunks: splitEvenly(plan.totalAmount, plan.installments),
  }));

  const rows: MonthSimulationRow[] = [];
  let cumulativeBase = 0;
  let cumulativeSimulated = 0;
  let totalSimulatedExpense = 0;
  let totalSimulatedIncome = 0;
  let negativeMonthsBase = 0;
  let negativeMonthsSimulated = 0;
  let worstSimulatedMonth: MonthSimulationRow | null = null;

  for (let i = 0; i < safeHorizon; i++) {
    const mKey = shiftMonthKey(startMonthKey, i);
    const existing = data.months[mKey];
    let baseIncome = 0;
    let baseExpense = 0;
    let isProjected = false;

    if (existing) {
      const s = calculateSummary(existing);
      if (s.totalIncome > 0 || s.totalExpense > 0) {
        baseIncome = s.totalIncome;
        baseExpense = s.totalExpense;
      } else {
        baseIncome = fallbackRef.income;
        baseExpense = fallbackRef.expense;
        isProjected = true;
      }
    } else {
      baseIncome = fallbackRef.income;
      baseExpense = fallbackRef.expense;
      isProjected = true;
    }

    let simulatedExpenseDelta = 0;
    let simulatedIncomeDelta = 0;
    const activeItems: MonthSimulationRow['activeItems'] = [];

    for (const { plan, chunks } of planChunks) {
      const offset = monthDiff(plan.startMonthKey, mKey);
      if (offset >= 0 && offset < chunks.length) {
        const installmentAmount = chunks[offset]!;
        if (plan.kind === 'expense') {
          simulatedExpenseDelta = roundMoney(simulatedExpenseDelta + installmentAmount);
          totalSimulatedExpense = roundMoney(totalSimulatedExpense + installmentAmount);
        } else {
          simulatedIncomeDelta = roundMoney(simulatedIncomeDelta + installmentAmount);
          totalSimulatedIncome = roundMoney(totalSimulatedIncome + installmentAmount);
        }
        activeItems.push({
          description: plan.description,
          installmentLabel: plan.installments > 1 ? `${offset + 1}/${plan.installments}` : 'À vista',
          amount: installmentAmount,
          kind: plan.kind,
        });
      }
    }

    const baseBalance = roundMoney(baseIncome - baseExpense);
    const simulatedBalance = roundMoney(
      baseIncome + simulatedIncomeDelta - (baseExpense + simulatedExpenseDelta),
    );

    cumulativeBase = roundMoney(cumulativeBase + baseBalance);
    cumulativeSimulated = roundMoney(cumulativeSimulated + simulatedBalance);

    if (baseBalance < 0) negativeMonthsBase += 1;
    if (simulatedBalance < 0) negativeMonthsSimulated += 1;

    const row: MonthSimulationRow = {
      monthKey: mKey,
      label: formatShortMonthLabel(mKey),
      isProjected,
      baseIncome,
      baseExpense,
      baseBalance,
      simulatedExpenseDelta,
      simulatedIncomeDelta,
      simulatedBalance,
      cumulativeBaseBalance: cumulativeBase,
      cumulativeSimulatedBalance: cumulativeSimulated,
      activeItems,
    };

    if (!worstSimulatedMonth || row.simulatedBalance < worstSimulatedMonth.simulatedBalance) {
      worstSimulatedMonth = row;
    }

    rows.push(row);
  }

  return {
    rows,
    totalSimulatedExpense,
    totalSimulatedIncome,
    finalCumulativeBase: cumulativeBase,
    finalCumulativeSimulated: cumulativeSimulated,
    negativeMonthsBase,
    negativeMonthsSimulated,
    worstSimulatedMonth,
  };
}
