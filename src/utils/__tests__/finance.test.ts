import { describe, expect, it } from 'vitest';
import { DEFAULT_TEMPLATES } from '../../data/defaultItems';
import {
  createInitialAppData,
  exportBackupJSON,
  exportMonthCSV,
  parseBackupJSON,
  quickTogglePaid,
  registerPayment,
  removePaymentRecord,
  saveEntryWithInstallments,
} from '../../services/storage';
import { calculateSummary } from '../calculations';
import { formatBRL, parseBRL, shiftMonthKey } from '../currency';
import { generateSuggestions } from '../suggestions';

describe('Itens padrão da planilha', () => {
  it('contém 46 despesas únicas e 9 receitas únicas sem IDs repetidos', () => {
    const expenses = DEFAULT_TEMPLATES.filter((t) => t.type === 'expense');
    const incomes = DEFAULT_TEMPLATES.filter((t) => t.type === 'income');
    const ids = new Set(DEFAULT_TEMPLATES.map((t) => t.id));

    expect(expenses).toHaveLength(46);
    expect(incomes).toHaveLength(9);
    expect(ids.size).toBe(DEFAULT_TEMPLATES.length);
  });
});

describe('Formatação e parsing de moeda BRL', () => {
  it('converte diferentes formatos para número positivo arredondado', () => {
    expect(parseBRL('1.250,50')).toBe(1250.5);
    expect(parseBRL('R$ 89,90')).toBe(89.9);
    expect(parseBRL('1250.50')).toBe(1250.5);
    expect(parseBRL('500')).toBe(500);
    expect(parseBRL('1.250')).toBe(1250);
    expect(parseBRL('')).toBe(0);
    expect(parseBRL('-100')).toBe(0);
    expect(parseBRL('abc')).toBe(0);
  });

  it('formata valores em BRL corretamente', () => {
    expect(formatBRL(1250.5)).toContain('1.250,50');
  });
});

describe('Baixas de pagamentos, contabilização e cartão de crédito', () => {
  it('contabiliza baixas parciais, totais e estornos corretamente', () => {
    const monthKey = '2026-12';
    let data = createInitialAppData(monthKey);

    const casaEntry = data.months[monthKey]!.entries.find((e) => e.name === 'Casa')!;
    const quallitEntry = data.months[monthKey]!.entries.find((e) => e.name === 'Quallit')!;

    // Define valor da Casa = 2000 e Quallit = 5000
    data = saveEntryWithInstallments(data, monthKey, {
      id: casaEntry.id,
      name: casaEntry.name,
      type: 'expense',
      categoryId: casaEntry.categoryId,
      amount: 2000,
      isRecurring: true,
    });
    data = saveEntryWithInstallments(data, monthKey, {
      id: quallitEntry.id,
      name: quallitEntry.name,
      type: 'income',
      categoryId: quallitEntry.categoryId,
      amount: 5000,
      paidAmount: 5000,
      isRecurring: true,
    });

    // Baixa parcial de R$ 800 via Pix
    data = registerPayment(data, monthKey, casaEntry.id, {
      amount: 800,
      method: 'pix',
      date: '2026-12-05',
    });

    let updatedCasa = data.months[monthKey]!.entries.find((e) => e.id === casaEntry.id)!;
    expect(updatedCasa.paidAmount).toBe(800);
    expect(updatedCasa.status).toBe('partial');

    let summary = calculateSummary(data.months[monthKey]!);
    expect(summary.totalExpense).toBe(2000);
    expect(summary.paidExpense).toBe(800);
    expect(summary.pendingExpense).toBe(1200);
    expect(summary.paidPercent).toBe(40);
    expect(summary.realizedBalance).toBe(4200); // 5000 recebido - 800 pago

    // Segunda baixa de R$ 1200 via Débito -> quita 100%
    data = registerPayment(data, monthKey, casaEntry.id, {
      amount: 1200,
      method: 'debit',
      date: '2026-12-10',
    });

    updatedCasa = data.months[monthKey]!.entries.find((e) => e.id === casaEntry.id)!;
    expect(updatedCasa.paidAmount).toBe(2000);
    expect(updatedCasa.status).toBe('paid');
    expect(updatedCasa.payments).toHaveLength(2);

    // Estorno da última baixa
    const lastPayId = updatedCasa.payments![1]!.id;
    data = removePaymentRecord(data, monthKey, casaEntry.id, lastPayId);
    updatedCasa = data.months[monthKey]!.entries.find((e) => e.id === casaEntry.id)!;
    expect(updatedCasa.paidAmount).toBe(800);
    expect(updatedCasa.status).toBe('partial');

    // Quick toggle completa a baixa restante
    data = quickTogglePaid(data, monthKey, casaEntry.id);
    updatedCasa = data.months[monthKey]!.entries.find((e) => e.id === casaEntry.id)!;
    expect(updatedCasa.paidAmount).toBe(2000);
    expect(updatedCasa.status).toBe('paid');
  });

  it('lança despesa parcelada no cartão de crédito gerando parcelas nos próximos meses', () => {
    const startMonth = '2026-12';
    let data = createInitialAppData(startMonth);

    data = saveEntryWithInstallments(data, startMonth, {
      name: 'Compra Notebook',
      type: 'expense',
      categoryId: 'educacao',
      amount: 1000,
      paymentMethod: 'credit_card',
      creditCardName: 'Nubank',
      installments: 3,
      startNextMonth: false,
      isRecurring: false,
    });

    const m1 = data.months[startMonth]!.entries.find((e) => e.name === 'Compra Notebook (1/3)');
    const m2 = data.months[shiftMonthKey(startMonth, 1)]!.entries.find((e) => e.name === 'Compra Notebook (2/3)');
    const m3 = data.months[shiftMonthKey(startMonth, 2)]!.entries.find((e) => e.name === 'Compra Notebook (3/3)');

    expect(m1).toBeDefined();
    expect(m2).toBeDefined();
    expect(m3).toBeDefined();
    expect(m1!.amount + m2!.amount + m3!.amount).toBe(1000);
    expect(m1!.creditCardName).toBe('Nubank');
    expect(m1!.installmentGroupId).toBe(m2!.installmentGroupId);

    const summary = calculateSummary(data.months[startMonth]!);
    expect(summary.creditCardTotal).toBe(m1!.amount);
    expect(summary.installmentsCount).toBe(1);
  });
});

describe('Motor de sugestões, backup JSON e exportação CSV', () => {
  it('gera alertas para déficit, juros/limites e empréstimos acima de 30%', () => {
    const monthKey = '2026-12';
    let data = createInitialAppData(monthKey);
    const entries = data.months[monthKey]!.entries;

    const quallit = entries.find((e) => e.name === 'Quallit')!;
    const juroItau = entries.find((e) => e.name === 'Juro Itaú')!;
    const itauEmp1 = entries.find((e) => e.name === 'Itaú Empréstimo 1')!;

    data = saveEntryWithInstallments(data, monthKey, { ...quallit, amount: 4000 });
    data = saveEntryWithInstallments(data, monthKey, { ...juroItau, amount: 450 });
    data = saveEntryWithInstallments(data, monthKey, { ...itauEmp1, amount: 3800 });

    const summary = calculateSummary(data.months[monthKey]!);
    const suggestions = generateSuggestions(data.months[monthKey]!, summary);
    const ids = suggestions.map((s) => s.id);

    expect(ids).toContain('monthly-deficit');
    expect(ids).toContain('interest-limit-alert');
    expect(ids).toContain('high-loans');
  });

  it('exporta e reimporta backup JSON e gera CSV com BOM', () => {
    const monthKey = '2026-12';
    let data = createInitialAppData(monthKey);
    const casa = data.months[monthKey]!.entries.find((e) => e.name === 'Casa')!;
    data = saveEntryWithInstallments(data, monthKey, { ...casa, amount: 1500, paidAmount: 500 });

    const json = exportBackupJSON(data);
    const restored = parseBackupJSON(json);
    expect(restored.months[monthKey]!.entries.find((e) => e.name === 'Casa')!.paidAmount).toBe(500);

    const csv = exportMonthCSV(data.months[monthKey]!);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Casa;1500,00;500,00;1000,00;Parcial');
  });
});
