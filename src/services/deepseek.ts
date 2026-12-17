import { CATEGORY_MAP } from '../data/categories';
import { AppData, CreditCardAccount, FinancialSummary, MonthData } from '../types/finance';
import { calculateSummary, getEffectivePaidAmount } from '../utils/calculations';
import { formatBRL, formatDateBR, formatMonthLabel, roundMoney } from '../utils/currency';
import { projectFutureMonths, SimulatedPlanItem } from '../utils/simulation';

const DEEPSEEK_KEY_STORAGE = 'minhas_financas_deepseek_key';
const DEEPSEEK_API_URL = 'https://api.deepseek.com/chat/completions';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export function getSavedDeepSeekKey(): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const local = window.localStorage.getItem(DEEPSEEK_KEY_STORAGE)?.trim();
      if (local) return local;
    }
  } catch {
    // ignore storage errors
  }
  const envKey = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_DEEPSEEK_API_KEY;
  return envKey?.trim() ?? '';
}

export function saveDeepSeekKey(key: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const trimmed = key.trim();
      if (trimmed) {
        window.localStorage.setItem(DEEPSEEK_KEY_STORAGE, trimmed);
      } else {
        window.localStorage.removeItem(DEEPSEEK_KEY_STORAGE);
      }
    }
  } catch {
    // ignore
  }
}

const MONTH_NAME_MAP: Record<string, string> = {
  janeiro: '01',
  jan: '01',
  fevereiro: '02',
  fev: '02',
  marco: '03',
  mar: '03',
  abril: '04',
  abr: '04',
  maio: '05',
  mai: '05',
  junho: '06',
  jun: '06',
  julho: '07',
  jul: '07',
  agosto: '08',
  ago: '08',
  setembro: '09',
  set: '09',
  outubro: '10',
  out: '10',
  novembro: '11',
  nov: '11',
  dezembro: '12',
  dez: '12',
};

const SEARCH_STOPWORDS = new Set([
  'qual', 'quais', 'quanto', 'quantos', 'quantas', 'valor', 'valores', 'conta', 'contas',
  'mes', 'meses', 'ano', 'anos', 'periodo', 'periodos', 'total', 'totais', 'soma', 'somar',
  'gasto', 'gastos', 'gastei', 'paguei', 'pagar', 'pago', 'pagos', 'recebi', 'receber',
  'despesa', 'despesas', 'receita', 'receitas', 'lancamento', 'lancamentos', 'fatura', 'faturas',
  'cartao', 'cartoes', 'compra', 'compras', 'orcamento', 'saldo', 'resumo', 'diga', 'me',
  'do', 'da', 'de', 'dos', 'das', 'em', 'no', 'na', 'nos', 'nas', 'para', 'pra', 'por',
  'com', 'sem', 'que', 'como', 'foi', 'foram', 'vai', 'vao', 'ficar', 'fica', 'ficou',
  'entre', 'ate', 'meu', 'minha', 'meus', 'minhas', 'seu', 'sua', 'esse', 'essa', 'este',
  'esta', 'isso', 'aquele', 'aquela', 'sobre', 'nosso', 'nossa', 'tem', 'teve', 'tinha',
  'houve', 'esta', 'estao', 'estava', 'sera', 'seria', 'posso', 'consigo', 'quero', 'saber',
  'preciso', 'ver', 'mostrar', 'mostre', 'analise', 'analisar', 'comparar', 'compare',
  'diferenca', 'maior', 'menor', 'melhor', 'pior', 'proximo', 'proximos', 'passado',
  'atual', 'hoje', 'agora', 'todos', 'todas', 'tudo', 'cada', 'ou', 'e', 'a', 'o', 'as', 'os',
  ...Object.keys(MONTH_NAME_MAP),
]);

const STATUS_LABELS: Record<string, string> = {
  paid: 'Pago',
  partial: 'Parcial',
  pending: 'Pendente',
};

export function normalizeSearch(text: string): string {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function resolveYearForMonthNum(
  mm: string,
  availableMonths: string[],
  selectedMonth: string,
): string[] {
  const defaultYear = selectedMonth.split('-')[0] || '2026';
  const matching = availableMonths.filter((m) => m.endsWith(`-${mm}`));
  if (matching.length === 0) {
    return [`${defaultYear}-${mm}`];
  }
  // Prioriza o ano do mês selecionado, mantendo também outros anos disponíveis se houver mais de um
  return matching.sort((a, b) => {
    if (a.startsWith(defaultYear) && !b.startsWith(defaultYear)) return -1;
    if (!a.startsWith(defaultYear) && b.startsWith(defaultYear)) return 1;
    return a.localeCompare(b);
  });
}

export function extractMentionedMonths(
  question: string,
  availableMonths: string[],
  selectedMonth: string,
): string[] {
  const raw = String(question || '');
  const norm = normalizeSearch(raw);
  const found = new Set<string>();

  // 1. Formatos explícitos YYYY-MM
  for (const match of raw.matchAll(/\b(20\d{2})-(0?[1-9]|1[0-2])\b/g)) {
    found.add(`${match[1]}-${match[2]!.padStart(2, '0')}`);
  }

  // 2. Formatos MM/YYYY ou MM/YY
  for (const match of raw.matchAll(/\b(0?[1-9]|1[0-2])\/(20\d{2}|\d{2})\b/g)) {
    const mm = match[1]!.padStart(2, '0');
    const yy = match[2]!.length === 2 ? `20${match[2]}` : match[2]!;
    found.add(`${yy}-${mm}`);
  }

  // 3. Nomes de meses em português (com ou sem ano)
  const monthNamesRegex = new RegExp(
    `\\b(${Object.keys(MONTH_NAME_MAP).join('|')})(?:\\s+(?:de\\s+)?(20\\d{2}))?\\b`,
    'g',
  );
  for (const match of norm.matchAll(monthNamesRegex)) {
    const mm = MONTH_NAME_MAP[match[1]!]!;
    const explicitYear = match[2];
    if (explicitYear) {
      found.add(`${explicitYear}-${mm}`);
    } else {
      for (const mk of resolveYearForMonthNum(mm, availableMonths, selectedMonth)) {
        found.add(mk);
      }
    }
  }

  // 4. Padrões numéricos como "mes 11", "meses 11 e 12", "do 10 ao 12", "mes 11, 12"
  for (const match of norm.matchAll(
    /\b(?:mes|meses|do|entre)\s+((?:0?[1-9]|1[0-2])(?:\s*(?:e|a|ate)\s*(?:0?[1-9]|1[0-2]))*)(?:\s+(?:de\s+)?(20\d{2}))?\b/g,
  )) {
    const expr = match[1]!;
    const explicitYear = match[2];
    const nums = Array.from(expr.matchAll(/\b(0?[1-9]|1[0-2])\b/g)).map((m) => Number(m[1]));
    const isRange = /\b(?:a|ate)\b/.test(expr) && nums.length === 2 && nums[0]! <= nums[1]!;
    const expandedNums = isRange
      ? Array.from({ length: nums[1]! - nums[0]! + 1 }, (_, i) => nums[0]! + i)
      : nums;

    for (const n of expandedNums) {
      const mm = String(n).padStart(2, '0');
      if (explicitYear) {
        found.add(`${explicitYear}-${mm}`);
      } else {
        for (const mk of resolveYearForMonthNum(mm, availableMonths, selectedMonth)) {
          found.add(mk);
        }
      }
    }
  }

  // 5. Anos isolados (ex.: "em 2027")
  for (const match of norm.matchAll(/\b(20\d{2})\b/g)) {
    const yr = match[1]!;
    const hasYearMonthAlready = Array.from(found).some((m) => m.startsWith(`${yr}-`));
    if (!hasYearMonthAlready) {
      for (const m of availableMonths) {
        if (m.startsWith(`${yr}-`)) found.add(m);
      }
    }
  }

  return Array.from(found).sort();
}

export function extractSearchTerms(question: string): string[] {
  const norm = normalizeSearch(question);
  if (!norm) return [];
  const tokens = norm.split(/\s+/);
  const terms = new Set<string>();
  for (const token of tokens) {
    if (token.length < 2) continue;
    if (/^\d+$/.test(token)) continue;
    if (SEARCH_STOPWORDS.has(token)) continue;
    terms.add(token);
  }
  return Array.from(terms);
}

function matchesSearchTerms(text: string, terms: string[]): boolean {
  if (terms.length === 0) return false;
  const norm = normalizeSearch(text);
  return terms.some((t) => norm.includes(t));
}

function formatMonthDetailForQuery(
  monthKey: string,
  monthData: MonthData | undefined,
  terms: string[],
): string[] {
  const label = `${monthKey} (${formatMonthLabel(monthKey)})`;
  if (!monthData) {
    return [`- ${label}: Sem dados cadastrados no banco para este mês.`];
  }

  const lines: string[] = [];
  const s = calculateSummary(monthData);

  if (terms.length > 0) {
    const matchedEntries = monthData.entries.filter((e) => {
      const catName = CATEGORY_MAP[e.categoryId]?.name ?? '';
      return matchesSearchTerms(`${e.name} ${catName} ${e.creditCardName ?? ''} ${e.notes ?? ''}`, terms);
    });
    const matchedPurchases = (monthData.cardPurchases ?? []).filter((p) => {
      const catName = CATEGORY_MAP[p.categoryId]?.name ?? '';
      return matchesSearchTerms(`${p.description} ${p.cardName} ${catName} ${p.notes ?? ''}`, terms);
    });

    if (matchedEntries.length === 0 && matchedPurchases.length === 0) {
      lines.push(`- ${label}: Nenhum lançamento ou compra encontrado com os termos buscados.`);
    } else {
      lines.push(`- ${label} (Resumo do mês: Rec ${formatBRL(s.totalIncome)} | Desp ${formatBRL(s.totalExpense)} | Saldo ${formatBRL(s.balance)}):`);
      for (const e of matchedEntries) {
        const paid = getEffectivePaidAmount(e);
        const statusTxt = STATUS_LABELS[e.status] ?? e.status;
        const valText =
          e.amount > 0
            ? `${formatBRL(e.amount)} (${statusTxt}${paid > 0 && paid < e.amount ? `, pago ${formatBRL(paid)}` : ''})`
            : 'R$ 0,00 (sem valor lançado neste mês)';
        lines.push(`  • [${e.type === 'income' ? 'Receita' : 'Despesa'}] ${e.name}: ${valText}`);
      }
      for (const p of matchedPurchases) {
        const parc = p.installments && p.installments > 1 ? ` [${p.installmentNumber}/${p.installments}]` : '';
        lines.push(`  • [Cartão ${p.cardName}] ${formatDateBR(p.date)} ${p.description}${parc}: ${formatBRL(p.amount)}`);
      }
    }
    return lines;
  }

  // Sem termos específicos: mostra resumo completo do mês solicitado
  lines.push(`- ${label}: Receitas ${formatBRL(s.totalIncome)} | Despesas ${formatBRL(s.totalExpense)} | Saldo ${formatBRL(s.balance)}`);
  const nonZeroEntries = monthData.entries.filter((e) => e.amount > 0);
  if (nonZeroEntries.length === 0) {
    lines.push('  • Nenhum lançamento com valor > R$ 0,00 neste mês.');
  } else {
    for (const e of nonZeroEntries) {
      lines.push(`  • [${e.type === 'income' ? 'Rec' : 'Desp'}] ${e.name}: ${formatBRL(e.amount)} (${STATUS_LABELS[e.status] ?? e.status})`);
    }
  }
  return lines;
}

function buildQueryFocusedSection(
  appData: AppData,
  selectedMonth: string,
  userQuery?: string,
): string | null {
  if (!userQuery || !userQuery.trim()) return null;

  const availableMonths = Object.keys(appData.months).sort();
  const mentionedMonths = extractMentionedMonths(userQuery, availableMonths, selectedMonth);
  const terms = extractSearchTerms(userQuery);

  if (mentionedMonths.length === 0 && terms.length === 0) return null;

  const lines: string[] = ['CONSULTA DIRECIONADA À PERGUNTA DO USUÁRIO:'];
  if (mentionedMonths.length > 0) {
    lines.push(`Meses identificados na pergunta: ${mentionedMonths.join(', ')}`);
  }
  if (terms.length > 0) {
    lines.push(`Termos buscados: ${terms.join(', ')}`);
  }

  if (mentionedMonths.length > 0) {
    for (const mKey of mentionedMonths) {
      lines.push(...formatMonthDetailForQuery(mKey, appData.months[mKey], terms));
    }
  } else if (terms.length > 0) {
    // Busca nos todos os meses disponíveis quando não há mês explícito
    let totalMatched = 0;
    let countMatched = 0;
    for (const mKey of availableMonths) {
      const mData = appData.months[mKey]!;
      const matchedEntries = mData.entries.filter(
        (e) =>
          e.amount > 0 &&
          matchesSearchTerms(`${e.name} ${CATEGORY_MAP[e.categoryId]?.name ?? ''} ${e.creditCardName ?? ''}`, terms),
      );
      const matchedPurchases = (mData.cardPurchases ?? []).filter((p) =>
        matchesSearchTerms(`${p.description} ${p.cardName} ${CATEGORY_MAP[p.categoryId]?.name ?? ''} ${p.notes ?? ''}`, terms),
      );
      if (matchedEntries.length > 0 || matchedPurchases.length > 0) {
        for (const e of matchedEntries) {
          totalMatched = roundMoney(totalMatched + e.amount);
          countMatched += 1;
          lines.push(`- ${mKey} (${e.type === 'income' ? 'Receita' : 'Despesa'}): ${e.name} = ${formatBRL(e.amount)} (${STATUS_LABELS[e.status] ?? e.status})`);
        }
        for (const p of matchedPurchases) {
          totalMatched = roundMoney(totalMatched + p.amount);
          countMatched += 1;
          lines.push(`- ${mKey} (Cartão ${p.cardName}): ${formatDateBR(p.date)} ${p.description} = ${formatBRL(p.amount)}`);
        }
      }
    }
    if (countMatched === 0) {
      lines.push('- Nenhum lançamento com valor > R$ 0,00 encontrado em todo o período para esses termos.');
    } else {
      lines.push(`- Soma total encontrada no período (${countMatched} registro(s)): ${formatBRL(totalMatched)}`);
    }
  }

  return lines.join('\n');
}

export function buildFinancialContext(
  appData: AppData,
  selectedMonth: string,
  summary: FinancialSummary,
  creditCards: CreditCardAccount[],
  simulatedPlans: SimulatedPlanItem[],
  userQuery?: string,
): string {
  const monthData = appData.months[selectedMonth];
  const projection = projectFutureMonths(appData, selectedMonth, 12, simulatedPlans);
  const querySection = buildQueryFocusedSection(appData, selectedMonth, userQuery);

  const cardBillsText = creditCards
    .map((c) => {
      const entry = monthData?.entries.find((e) => e.templateId === c.templateId);
      const val = entry?.amount ?? 0;
      const paid = entry?.paidAmount ?? 0;
      return `- ${c.name}: fatura ${formatBRL(val)} (pago ${formatBRL(paid)})`;
    })
    .join('\n');

  const allMonthsText = Object.keys(appData.months)
    .sort()
    .map((mKey) => {
      const mData = appData.months[mKey]!;
      const s = calculateSummary(mData);
      const incomes = mData.entries
        .filter((e) => e.type === 'income' && e.amount > 0)
        .map((e) => `${e.name} ${formatBRL(e.amount)} (${STATUS_LABELS[e.status] ?? e.status})`);
      const expenses = mData.entries
        .filter((e) => e.type === 'expense' && e.amount > 0)
        .map((e) => {
          const paid = getEffectivePaidAmount(e);
          const partial = paid > 0 && paid < e.amount ? `, pago ${formatBRL(paid)}` : '';
          return `${e.name} ${formatBRL(e.amount)} (${STATUS_LABELS[e.status] ?? e.status}${partial})`;
        });
      const purchases = (mData.cardPurchases ?? []).map((p) => {
        const parc = p.installments && p.installments > 1 ? ` ${p.installmentNumber}/${p.installments}` : '';
        return `${formatDateBR(p.date).slice(0, 5)} ${p.cardName} - ${p.description}${parc} ${formatBRL(p.amount)}`;
      });

      const lines = [
        `[${mKey} - ${formatMonthLabel(mKey)}] Rec: ${formatBRL(s.totalIncome)} | Desp: ${formatBRL(s.totalExpense)} | Saldo: ${formatBRL(s.balance)}`,
        `  Receitas: ${incomes.length > 0 ? incomes.join('; ') : 'nenhuma receita > R$ 0,00'}`,
        `  Despesas: ${expenses.length > 0 ? expenses.join('; ') : 'nenhuma despesa lançada neste mês'}`,
      ];
      if (purchases.length > 0) {
        lines.push(`  Compras Cartão (${purchases.length}): ${purchases.join('; ')}`);
      }
      return lines.join('\n');
    })
    .join('\n');

  const futureText = projection.rows
    .map(
      (r) =>
        `- ${r.label}: Receitas ${formatBRL(r.baseIncome)} | Despesas ${formatBRL(r.baseExpense)} | Saldo base ${formatBRL(r.baseBalance)}${
          r.simulatedExpenseDelta > 0 || r.simulatedIncomeDelta > 0
            ? ` | Com simulação: ${formatBRL(r.simulatedBalance)}`
            : ''
        }`,
    )
    .join('\n');

  const simText =
    simulatedPlans.length > 0
      ? simulatedPlans
          .map((p) => `- ${p.description}: ${formatBRL(p.totalAmount)} em ${p.installments}x a partir de ${p.startMonthKey}`)
          .join('\n')
      : 'Nenhum plano fixado no simulador no momento.';

  return [
    ...(querySection ? [querySection, ''] : []),
    `RESUMO DO MÊS SELECIONADO (${formatMonthLabel(selectedMonth)}):`,
    `- Receitas previstas: ${formatBRL(summary.totalIncome)} (Recebido: ${formatBRL(summary.receivedIncome)})`,
    `- Despesas previstas: ${formatBRL(summary.totalExpense)} (Pago: ${formatBRL(summary.paidExpense)}, Falta pagar: ${formatBRL(summary.pendingExpense)})`,
    `- Saldo previsto do mês: ${formatBRL(summary.balance)} | Saldo em caixa: ${formatBRL(summary.realizedBalance)}`,
    `- Score de saúde financeira: ${summary.healthScore}/100 | Taxa de poupança: ${summary.savingsRate}%`,
    `- Regra 50/30/20 atual: Essenciais ${summary.rule503020.essentialPercent}% | Dívidas/Cartões ${summary.rule503020.debtPercent}% | Estilo de vida ${summary.rule503020.lifestylePercent}%`,
    '',
    'CARTÕES DE CRÉDITO NO MÊS SELECIONADO:',
    cardBillsText || '- Nenhum cartão cadastrado',
    '',
    'BASE COMPLETA POR MÊS (TODOS OS LANÇAMENTOS DO BANCO):',
    allMonthsText || '- Sem meses cadastrados',
    '',
    'PROJEÇÃO DOS PRÓXIMOS 12 MESES:',
    futureText,
    '',
    'CENÁRIO ATUAL DO SIMULADOR:',
    simText,
  ].join('\n');
}

export async function sendDeepSeekMessage(
  apiKey: string,
  messages: ChatMessage[],
  financialContext: string,
): Promise<string> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('Configure sua chave da API DeepSeek antes de enviar uma mensagem.');
  }

  const systemPrompt = [
    'Você é um consultor financeiro pessoal direto, preciso e prático, falando em português do Brasil (pt-BR).',
    'REGRAS OBRIGATÓRIAS DE ANÁLISE:',
    '1. Você TEM acesso completo ao banco de dados financeiro do usuário (todos os meses, receitas, despesas e compras de cartão) na base abaixo.',
    '2. Para qualquer pergunta sobre valores, contas, faturas, meses ou períodos específicos, consulte PRIMEIRO a seção "CONSULTA DIRECIONADA À PERGUNTA DO USUÁRIO" e depois a "BASE COMPLETA POR MÊS".',
    '3. Responda sempre de forma concreta com os números exatos em R$, indicando o mês/ano e o status (Pago, Parcial ou Pendente).',
    '4. Se um item existir no mês com valor R$ 0,00 ou se o mês não tiver despesas lançadas (ex.: mês só com receitas), diga isso objetivamente (ex.: "Em 11/2026 não há valor lançado para Luz (R$ 0,00); em 12/2026 é R$ 44,00") — NUNCA diga que não tem acesso ou que não sabe.',
    '5. Para simulações no cartão ou orçamento futuro, faça as contas exatas com base na "PROJEÇÃO DOS PRÓXIMOS 12 MESES", avise se algum mês ficar negativo e sugira alternativas práticas.',
    '6. Nunca invente valores ou lançamentos que não constem nos dados abaixo.',
    '',
    financialContext,
  ].join('\n');

  const response = await fetch(DEEPSEEK_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cleanKey}`,
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages.slice(-12),
      ],
      temperature: 0.2,
      max_tokens: 1500,
    }),
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Chave DeepSeek inválida ou expirada (401). Verifique a chave configurada.');
    }
    if (response.status === 402 || response.status === 429) {
      throw new Error('Limite de uso ou saldo da API DeepSeek atingido.');
    }
    const errText = await response.text().catch(() => '');
    throw new Error(`Erro na API DeepSeek (${response.status}): ${errText || 'tente novamente.'}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const reply = data.choices?.[0]?.message?.content?.trim();
  if (!reply) {
    throw new Error('A API DeepSeek retornou uma resposta vazia.');
  }
  return reply;
}
