import { AppData, CreditCardAccount, FinancialSummary } from '../types/finance';
import { formatBRL, formatMonthLabel } from '../utils/currency';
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

export function buildFinancialContext(
  appData: AppData,
  selectedMonth: string,
  summary: FinancialSummary,
  creditCards: CreditCardAccount[],
  simulatedPlans: SimulatedPlanItem[],
): string {
  const monthData = appData.months[selectedMonth];
  const projection = projectFutureMonths(appData, selectedMonth, 6, simulatedPlans);

  const cardBillsText = creditCards
    .map((c) => {
      const entry = monthData?.entries.find((e) => e.templateId === c.templateId);
      const val = entry?.amount ?? 0;
      const paid = entry?.paidAmount ?? 0;
      return `- ${c.name}: fatura ${formatBRL(val)} (pago ${formatBRL(paid)})`;
    })
    .join('\n');

  const topExpensesText = summary.topExpenses
    .slice(0, 6)
    .map((e) => `- ${e.name}: ${formatBRL(e.amount)} (${e.status})`)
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
    `RESUMO DO ORÇAMENTO (${formatMonthLabel(selectedMonth)}):`,
    `- Receitas previstas: ${formatBRL(summary.totalIncome)} (Recebido: ${formatBRL(summary.receivedIncome)})`,
    `- Despesas previstas: ${formatBRL(summary.totalExpense)} (Pago: ${formatBRL(summary.paidExpense)}, Falta pagar: ${formatBRL(summary.pendingExpense)})`,
    `- Saldo previsto do mês: ${formatBRL(summary.balance)}`,
    `- Score de saúde financeira: ${summary.healthScore}/100 | Taxa de poupança: ${summary.savingsRate}%`,
    `- Regra 50/30/20 atual: Essenciais ${summary.rule503020.essentialPercent}% | Dívidas/Cartões ${summary.rule503020.debtPercent}% | Estilo de vida ${summary.rule503020.lifestylePercent}%`,
    '',
    'CARTÕES DE CRÉDITO NO MÊS:',
    cardBillsText || '- Nenhum cartão cadastrado',
    '',
    'MAIORES DESPESAS DO MÊS:',
    topExpensesText || '- Sem despesas lançadas',
    '',
    'PROJEÇÃO DOS PRÓXIMOS 6 MESES:',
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
    'Você é um consultor financeiro pessoal direto, prático e claro, falando em português do Brasil (pt-BR).',
    'Use os dados reais do orçamento do usuário fornecidos abaixo para dar dicas, analisar faturas de cartão e simular impactos de compras parceladas no crédito.',
    'Sempre faça contas exatas com base nos números fornecidos, destaque se algum mês futuro ficaria negativo, e sugira alternativas (como esperar um mês melhor, aumentar parcelas ou cortar gastos).',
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
      temperature: 0.4,
      max_tokens: 1000,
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
