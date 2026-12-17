import { describe, expect, it } from 'vitest';
import { DEFAULT_TEMPLATES } from '../../data/defaultItems';
import {
  assembleAppDataFromCloud,
  computeCloudDiff,
  stripUndefined,
} from '../../services/cloudSync';
import { buildFinancialContext } from '../../services/deepseek';
import { parseFirebaseConfigText } from '../../services/firebase';
import {
  addCardPurchase,
  createInitialAppData,
  deleteCardPurchase,
  deleteCreditCard,
  exportBackupJSON,
  exportMonthCSV,
  exportYearCSV,
  getCreditCards,
  listMonthRange,
  parseBackupJSON,
  quickTogglePaid,
  registerPayment,
  removePaymentRecord,
  replicateValues,
  saveCreditCard,
  saveEntryWithInstallments,
  updateCardBillBaseAmount,
} from '../../services/storage';
import { calculateAnnualReport, calculatePaymentMethodBreakdown, calculateSummary } from '../calculations';
import { formatBRL, parseBRL, shiftMonthKey } from '../currency';
import { projectFutureMonths } from '../simulation';
import { generateSuggestions } from '../suggestions';

describe('Itens padrão da planilha', () => {
  it('contém 47 despesas únicas e 9 receitas únicas sem IDs repetidos', () => {
    const expenses = DEFAULT_TEMPLATES.filter((t) => t.type === 'expense');
    const incomes = DEFAULT_TEMPLATES.filter((t) => t.type === 'income');
    const ids = new Set(DEFAULT_TEMPLATES.map((t) => t.id));

    expect(expenses).toHaveLength(47);
    expect(incomes).toHaveLength(9);
    expect(ids.size).toBe(DEFAULT_TEMPLATES.length);
  });

  it('carrega os lançamentos iniciais da planilha com somas exatas de receitas e despesas', () => {
    const data = createInitialAppData('2026-12', true);

    const sum2612 = calculateSummary(data.months['2026-12']!);
    expect(sum2612.totalIncome).toBe(18340);
    expect(sum2612.totalExpense).toBe(18694.45);
    expect(sum2612.balance).toBe(-354.45);

    const sum2701 = calculateSummary(data.months['2027-01']!);
    expect(sum2701.totalIncome).toBe(17715);
    expect(sum2701.totalExpense).toBe(17297);
    expect(sum2701.balance).toBe(418);

    const sum2702 = calculateSummary(data.months['2027-02']!);
    expect(sum2702.totalIncome).toBe(15215);
    expect(sum2702.totalExpense).toBe(12366);

    const sum2712 = calculateSummary(data.months['2027-12']!);
    expect(sum2712.totalIncome).toBe(15000);
    expect(sum2712.totalExpense).toBe(11200);
    expect(sum2712.balance).toBe(3800);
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
    let data = createInitialAppData(monthKey, false);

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
    let data = createInitialAppData(startMonth, false);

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
    let data = createInitialAppData(monthKey, false);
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
    let data = createInitialAppData(monthKey, false);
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

describe('Replicação por período e relatório anual', () => {
  it('lista faixa de meses e replica valores respeitando sobrescrita e sem duplicar parcelas', () => {
    expect(listMonthRange('2026-10', '2026-12')).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(listMonthRange('2026-12', '2026-10')).toEqual([]);

    const sourceMonth = '2026-10';
    let data = createInitialAppData(sourceMonth, false);
    const casa = data.months[sourceMonth]!.entries.find((e) => e.name === 'Casa')!;
    const quallit = data.months[sourceMonth]!.entries.find((e) => e.name === 'Quallit')!;

    data = saveEntryWithInstallments(data, sourceMonth, { ...casa, amount: 1800, paidAmount: 1800 });
    data = saveEntryWithInstallments(data, sourceMonth, { ...quallit, amount: 6000 });
    data = saveEntryWithInstallments(data, sourceMonth, {
      name: 'Compra Parcelada',
      type: 'expense',
      categoryId: 'cartoes',
      amount: 600,
      paymentMethod: 'credit_card',
      creditCardName: 'Nubank',
      installments: 2,
      isRecurring: false,
    });

    // Pré-preenche Casa em 2026-11 com valor diferente para testar overwriteExisting = false
    data = saveEntryWithInstallments(data, '2026-11', {
      id: data.months['2026-11']!.entries.find((e) => e.name === 'Casa')!.id,
      name: 'Casa',
      type: 'expense',
      categoryId: 'moradia',
      amount: 2100,
      isRecurring: true,
    });

    const res1 = replicateValues(data, {
      sourceMonthKey: sourceMonth,
      targetFromMonth: '2026-11',
      targetToMonth: '2026-12',
      scope: 'all',
      overwriteExisting: false,
    });

    data = res1.data;
    expect(res1.monthsAffected).toBe(2);
    // Em 2026-11 preservou Casa=2100 e copiou Quallit=6000
    expect(data.months['2026-11']!.entries.find((e) => e.name === 'Casa')!.amount).toBe(2100);
    expect(data.months['2026-11']!.entries.find((e) => e.name === 'Quallit')!.amount).toBe(6000);
    // Em 2026-12 copiou Casa=1800 como pendente e não duplicou a parcela de cartão
    const casaDec = data.months['2026-12']!.entries.find((e) => e.name === 'Casa')!;
    expect(casaDec.amount).toBe(1800);
    expect(casaDec.paidAmount).toBe(0);
    expect(casaDec.status).toBe('pending');
    expect(data.months['2026-12']!.entries.some((e) => e.name.startsWith('Compra Parcelada'))).toBe(false);

    // Agora testa overwriteExisting = true
    const res2 = replicateValues(data, {
      sourceMonthKey: sourceMonth,
      targetFromMonth: '2026-11',
      targetToMonth: '2026-11',
      scope: 'expense',
      overwriteExisting: true,
    });
    expect(res2.data.months['2026-11']!.entries.find((e) => e.name === 'Casa')!.amount).toBe(1800);
  });

  it('consolida relatório anual de 12 meses e exporta CSV anual', () => {
    let data = createInitialAppData('2026-01', false);
    const quallit = data.months['2026-01']!.entries.find((e) => e.name === 'Quallit')!;
    const casa = data.months['2026-01']!.entries.find((e) => e.name === 'Casa')!;
    data = saveEntryWithInstallments(data, '2026-01', { ...quallit, amount: 5000, paidAmount: 5000 });
    data = saveEntryWithInstallments(data, '2026-01', { ...casa, amount: 1500, paidAmount: 1500 });

    const report = calculateAnnualReport(data, 2026);
    expect(report.months).toHaveLength(12);
    expect(report.yearIncome).toBe(5000);
    expect(report.yearExpense).toBe(1500);
    expect(report.yearBalance).toBe(3500);
    expect(report.activeMonthsCount).toBe(1);

    const yearCsv = exportYearCSV(data, 2026);
    expect(yearCsv.startsWith('\uFEFF')).toBe(true);
    expect(yearCsv).toContain('Jan/2026;5000,00;5000,00;1500,00;1500,00;0,00;3500,00');
  });
});

describe('Aba de Cartões — Lançamentos dia a dia somando nas despesas', () => {
  it('soma gastos à vista (1x) e parcelados (3x) na fatura e no total de despesas sem perder o baseAmount', () => {
    const monthKey = '2026-12';
    let data = createInitialAppData(monthKey, true);

    const initialSummary = calculateSummary(data.months[monthKey]!);
    expect(initialSummary.totalExpense).toBe(18694.45);
    const santanderBefore = data.months[monthKey]!.entries.find((e) => e.templateId === 'tpl-santander-cartao')!;
    expect(santanderBefore.amount).toBe(3173);

    // Lança gasto dia a dia de R$ 150,00 à vista no Santander cartão
    data = addCardPurchase(data, monthKey, {
      cardTemplateId: 'tpl-santander-cartao',
      description: 'Supermercado',
      date: '2026-12-14',
      amount: 150,
      installments: 1,
      categoryId: 'moradia',
    });

    const santanderAfter1 = data.months[monthKey]!.entries.find((e) => e.templateId === 'tpl-santander-cartao')!;
    expect(santanderAfter1.baseAmount).toBe(3173);
    expect(santanderAfter1.amount).toBe(3323);
    expect(calculateSummary(data.months[monthKey]!).totalExpense).toBe(18844.45);

    // Lança compra parcelada de R$ 300,00 em 3x no Nubank (R$ 100/mês em 12/2026, 01/2027, 02/2027)
    data = addCardPurchase(data, monthKey, {
      cardTemplateId: 'tpl-nubank',
      description: 'Farmácia',
      date: '2026-12-14',
      amount: 300,
      installments: 3,
      categoryId: 'saude',
    });

    expect(data.months['2026-12']!.entries.find((e) => e.templateId === 'tpl-nubank')!.amount).toBe(100);
    expect(data.months['2027-01']!.entries.find((e) => e.templateId === 'tpl-nubank')!.amount).toBe(100);
    expect(data.months['2027-02']!.entries.find((e) => e.templateId === 'tpl-nubank')!.amount).toBe(100);
    expect(calculateSummary(data.months[monthKey]!).totalExpense).toBe(18944.45);

    // Ajusta saldo base do Santander para 0 e mantém os R$ 150 do gasto diário
    data = updateCardBillBaseAmount(data, monthKey, 'tpl-santander-cartao', 0);
    expect(data.months[monthKey]!.entries.find((e) => e.templateId === 'tpl-santander-cartao')!.amount).toBe(150);

    // Exclui todas as parcelas futuras da Farmácia
    const farmaciaDec = data.months[monthKey]!.cardPurchases!.find((p) => p.description === 'Farmácia')!;
    data = deleteCardPurchase(data, monthKey, farmaciaDec.id, true);
    expect(data.months['2026-12']!.entries.find((e) => e.templateId === 'tpl-nubank')!.amount).toBe(0);
    expect(data.months['2027-01']!.entries.find((e) => e.templateId === 'tpl-nubank')!.amount).toBe(0);
    expect(data.months['2027-02']!.entries.find((e) => e.templateId === 'tpl-nubank')!.amount).toBe(0);
  });

  it('permite criar, alterar e excluir cartões de crédito (ex.: Itaú)', () => {
    const monthKey = '2026-12';
    let data = createInitialAppData(monthKey, true);
    const initialCount = getCreditCards(data).length;

    // Criar cartão Itaú
    data = saveCreditCard(data, { name: 'Itaú', shortName: 'Itaú', color: '#ea580c' }, monthKey);
    const cardsAfterCreate = getCreditCards(data);
    expect(cardsAfterCreate).toHaveLength(initialCount + 1);
    const itauCard = cardsAfterCreate.find((c) => c.name === 'Itaú')!;
    expect(itauCard).toBeDefined();
    expect(data.months[monthKey]!.entries.some((e) => e.templateId === itauCard.templateId)).toBe(true);

    // Lançar compra no cartão Itaú
    data = addCardPurchase(data, monthKey, {
      cardTemplateId: itauCard.templateId,
      description: 'Supermercado Itaú',
      date: '2026-12-14',
      amount: 250,
      categoryId: 'moradia',
    });
    expect(data.months[monthKey]!.entries.find((e) => e.templateId === itauCard.templateId)!.amount).toBe(250);

    // Alterar nome e cor do cartão Itaú -> Itaú Black
    data = saveCreditCard(
      data,
      { templateId: itauCard.templateId, name: 'Itaú Black', shortName: 'Itaú', color: '#111827' },
      monthKey,
    );
    const renamed = getCreditCards(data).find((c) => c.templateId === itauCard.templateId)!;
    expect(renamed.name).toBe('Itaú Black');
    expect(renamed.color).toBe('#111827');
    expect(data.months[monthKey]!.entries.find((e) => e.templateId === itauCard.templateId)!.name).toBe('Itaú Black');
    expect(data.months[monthKey]!.cardPurchases!.find((p) => p.cardTemplateId === itauCard.templateId)!.cardName).toBe('Itaú Black');

    // Excluir cartão Itaú Black
    data = deleteCreditCard(data, itauCard.templateId);
    expect(getCreditCards(data).some((c) => c.templateId === itauCard.templateId)).toBe(false);
    expect(data.months[monthKey]!.entries.some((e) => e.templateId === itauCard.templateId)).toBe(false);
    expect(data.months[monthKey]!.cardPurchases!.some((p) => p.cardTemplateId === itauCard.templateId)).toBe(false);
  });

  it('carrega todos os 36 lançamentos da fatura Sicredi de dezembro/2026 totalizando R$ 2.960,45', () => {
    const data = createInitialAppData('2026-12', true);
    const dec = data.months['2026-12']!;
    const sicrediPurchases = (dec.cardPurchases ?? []).filter((p) => p.cardTemplateId === 'tpl-sicredi-cartao');
    expect(sicrediPurchases).toHaveLength(36);

    const sicrediEntry = dec.entries.find((e) => e.templateId === 'tpl-sicredi-cartao')!;
    expect(sicrediEntry.amount).toBe(2960.45);
    expect(sicrediEntry.baseAmount).toBe(0);
  });

  it('projeta saldo futuro com compra parcelada sem alterar os dados reais', () => {
    const data = createInitialAppData('2026-12', true);
    const projection = projectFutureMonths(data, '2026-12', 6, [
      {
        id: 'sim-1',
        description: 'Geladeira Nova',
        totalAmount: 3000,
        installments: 3,
        startMonthKey: '2027-01',
        kind: 'expense',
      },
    ]);

    expect(projection.rows).toHaveLength(6);
    // Dez/2026 não tem parcela ainda
    expect(projection.rows[0]!.simulatedExpenseDelta).toBe(0);
    // Jan, Fev, Mar/2027 recebem R$ 1.000,00 cada
    expect(projection.rows[1]!.simulatedExpenseDelta).toBe(1000);
    expect(projection.rows[2]!.simulatedExpenseDelta).toBe(1000);
    expect(projection.rows[3]!.simulatedExpenseDelta).toBe(1000);
    expect(projection.rows[4]!.simulatedExpenseDelta).toBe(0);
    expect(projection.totalSimulatedExpense).toBe(3000);
    expect(projection.finalCumulativeSimulated).toBeCloseTo(projection.finalCumulativeBase - 3000, 2);
  });
});

describe('Contexto analítico do Chat IA (DeepSeek)', () => {
  it('inclui os valores exatos da conta de Luz nos meses 11 e 12 na consulta direcionada', () => {
    const data = createInitialAppData('2026-12', true);
    const summary = calculateSummary(data.months['2026-12']!);
    const cards = getCreditCards(data);

    const ctx = buildFinancialContext(
      data,
      '2026-12',
      summary,
      cards,
      [],
      'qual o valor da conta de luz do mes 11 e 12?',
    );

    expect(ctx).toContain('CONSULTA DIRECIONADA À PERGUNTA DO USUÁRIO:');
    expect(ctx).toContain('2026-11');
    expect(ctx).toContain('2026-12');
    expect(ctx).toContain('Luz: R$ 0,00 (sem valor lançado neste mês)');
    expect(ctx).toContain('44,00');
  });

  it('encontra compras específicas no cartão Sicredi em dezembro (Sams / Shellbox)', () => {
    const data = createInitialAppData('2026-12', true);
    const summary = calculateSummary(data.months['2026-12']!);
    const cards = getCreditCards(data);

    const ctx = buildFinancialContext(
      data,
      '2026-12',
      summary,
      cards,
      [],
      'quanto gastei no Sams ou Shellbox no Sicredi em dezembro?',
    );

    expect(ctx).toContain('Sams Joinville Am 4672');
    expect(ctx).toContain('626,73');
    expect(ctx).toContain('Mp Shellbox');
    expect(ctx).toContain('277,09');
  });

  it('consulta valores de outros anos quando o mês e ano são informados (Impostos jan/2027)', () => {
    const data = createInitialAppData('2026-12', true);
    const summary = calculateSummary(data.months['2026-12']!);
    const cards = getCreditCards(data);

    const ctx = buildFinancialContext(
      data,
      '2026-12',
      summary,
      cards,
      [],
      'qual o valor de impostos em janeiro de 2027?',
    );

    expect(ctx).toContain('2027-01');
    expect(ctx).toContain('Impostos');
    expect(ctx).toContain('6.000,00');
  });
});

describe('Atualização automática de Resumo e Relatório', () => {
  it('reflete alterações em despesa, receita e cartão no resumo mensal, breakdown e relatório anual', () => {
    let data = createInitialAppData('2026-12', true);

    // 1. Altera despesa Luz em 2026-12 de 44 para 144 (+100)
    const luz = data.months['2026-12']!.entries.find((e) => e.templateId === 'tpl-luz')!;
    data = saveEntryWithInstallments(data, '2026-12', {
      id: luz.id,
      name: luz.name,
      type: 'expense',
      categoryId: luz.categoryId,
      amount: 144,
      isRecurring: luz.isRecurring,
    });

    // 2. Altera receita Quallit em 2026-12 de 15130 para 16130 (+1000)
    const quallit = data.months['2026-12']!.entries.find((e) => e.templateId === 'tpl-quallit')!;
    data = saveEntryWithInstallments(data, '2026-12', {
      id: quallit.id,
      name: quallit.name,
      type: 'income',
      categoryId: quallit.categoryId,
      amount: 16130,
      isRecurring: quallit.isRecurring,
    });

    // 3. Cria novo cartão Itaú em 2026-12, ajusta base em 2027-01 (outro mês já existente) e lança compra em 2026-12
    data = saveCreditCard(data, { name: 'Itaú', shortName: 'Itaú', color: '#ea580c' }, '2026-12');
    const itauCard = getCreditCards(data).find((c) => c.name === 'Itaú')!;
    expect(data.months['2027-01']!.entries.some((e) => e.templateId === itauCard.templateId)).toBe(true);

    data = updateCardBillBaseAmount(data, '2027-01', itauCard.templateId, 200);
    data = addCardPurchase(data, '2026-12', {
      cardTemplateId: itauCard.templateId,
      description: 'Compra Itaú Teste',
      date: '2026-12-17',
      amount: 300,
      categoryId: 'cartoes',
    });

    const cards = getCreditCards(data);
    const summary2612 = calculateSummary(data.months['2026-12']!, undefined, cards);
    expect(summary2612.totalIncome).toBe(19340);
    expect(summary2612.totalExpense).toBe(19094.45);
    expect(summary2612.balance).toBe(245.55);
    // Santander (3173) + Sicredi (2960.45) + Itaú (300)
    expect(summary2612.creditCardTotal).toBe(6433.45);
    expect(summary2612.creditCardByCard.some((c) => c.cardName === 'Itaú' && c.total === 300)).toBe(true);
    expect(summary2612.creditCardByCard.some((c) => c.cardName === 'Sicredi cartão' && c.total === 2960.45)).toBe(true);

    const breakdown = calculatePaymentMethodBreakdown(data.months['2026-12']!, cards);
    const creditRow = breakdown.find((b) => b.key === 'credit_card')!;
    expect(creditRow).toBeDefined();
    expect(creditRow.total).toBe(6433.45);

    const report2027 = calculateAnnualReport(data, 2027);
    const jan2027 = report2027.months[0]!;
    expect(jan2027.totalExpense).toBe(17497);
    expect(jan2027.creditCardTotal).toBe(3001); // Santander (2294) + Sicredi (507) + Itaú (200)
  });
});

describe('Sincronização Firebase (helpers puros)', () => {
  it('stripUndefined remove propriedades undefined recursivamente preservando valores válidos', () => {
    const cleaned = stripUndefined({
      a: 1,
      b: undefined,
      c: 'ok',
      nested: { x: 0, y: undefined, flag: false },
      arr: [{ id: '1', note: undefined }, { id: '2', note: 'abc' }],
    });
    expect(cleaned).toEqual({
      a: 1,
      c: 'ok',
      nested: { x: 0, flag: false },
      arr: [{ id: '1' }, { id: '2', note: 'abc' }],
    });
    expect('b' in cleaned).toBe(false);
    expect('y' in cleaned.nested).toBe(false);
  });

  it('computeCloudDiff detecta apenas o mês modificado sem marcar meta ou outros meses', () => {
    const base = createInitialAppData('2026-12', true);
    const luz = base.months['2026-12']!.entries.find((e) => e.templateId === 'tpl-luz')!;
    const updated = saveEntryWithInstallments(base, '2026-12', {
      id: luz.id,
      name: luz.name,
      type: 'expense',
      categoryId: luz.categoryId,
      amount: 120,
      isRecurring: luz.isRecurring,
    });

    const diff = computeCloudDiff(base, updated);
    expect(diff.metaChanged).toBe(false);
    expect(diff.changedMonths).toEqual(['2026-12']);
    expect(diff.removedMonths).toEqual([]);
  });

  it('assembleAppDataFromCloud reconstrói AppData normalizado a partir dos documentos do Firestore', () => {
    const initial = createInitialAppData('2026-12', true);
    const assembled = assembleAppDataFromCloud(
      {
        version: 1,
        templates: initial.templates,
        creditCards: getCreditCards(initial),
        theme: 'dark',
        sicrediDec2026Seeded: true,
      },
      [
        {
          monthKey: '2026-12',
          entries: initial.months['2026-12']!.entries,
          cardPurchases: initial.months['2026-12']!.cardPurchases,
        },
      ],
    );

    expect(assembled.theme).toBe('dark');
    expect(assembled.templates).toHaveLength(initial.templates.length);
    expect(assembled.months['2026-12']!.cardPurchases).toHaveLength(36);
    expect(calculateSummary(assembled.months['2026-12']!, undefined, getCreditCards(assembled)).totalExpense).toBe(18694.45);
  });

  it('parseFirebaseConfigText interpreta snippet JS do Firebase Console e JSON puro', () => {
    const jsSnippet = `
      const firebaseConfig = {
        apiKey: "AIzaSyTestKey123",
        authDomain: "minhas-financas-severo.firebaseapp.com",
        projectId: "minhas-financas-severo",
        storageBucket: "minhas-financas-severo.firebasestorage.app",
        messagingSenderId: "123456789",
        appId: "1:123456789:web:abcdef"
      };
    `;
    const parsedJs = parseFirebaseConfigText(jsSnippet);
    expect(parsedJs).toEqual({
      apiKey: 'AIzaSyTestKey123',
      authDomain: 'minhas-financas-severo.firebaseapp.com',
      projectId: 'minhas-financas-severo',
      storageBucket: 'minhas-financas-severo.firebasestorage.app',
      messagingSenderId: '123456789',
      appId: '1:123456789:web:abcdef',
    });

    const parsedJson = parseFirebaseConfigText(JSON.stringify(parsedJs));
    expect(parsedJson?.projectId).toBe('minhas-financas-severo');
    expect(parseFirebaseConfigText('texto invalido')).toBeNull();
  });
});
