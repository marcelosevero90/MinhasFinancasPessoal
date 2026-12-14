import { FinancialSummary, MonthData, Suggestion } from '../types/finance';
import { getEffectivePaidAmount } from './calculations';
import { formatBRL, roundMoney } from './currency';

export function generateSuggestions(
  monthData: MonthData,
  summary: FinancialSummary,
  previousMonth?: MonthData,
): Suggestion[] {
  const suggestions: Suggestion[] = [];
  const expensesWithValue = monthData.entries.filter((e) => e.type === 'expense' && e.amount > 0);
  const incomesWithValue = monthData.entries.filter((e) => e.type === 'income' && e.amount > 0);

  // 1. Início guiado
  if (summary.totalIncome === 0 || summary.totalExpense === 0) {
    suggestions.push({
      id: 'guided-start',
      severity: 'info',
      title: 'Complete seus lançamentos do mês',
      message:
        summary.totalIncome === 0 && summary.totalExpense === 0
          ? 'Seus 46 itens de despesas e 9 receitas já estão prontos. Digite os valores do mês para liberar o diagnóstico completo.'
          : summary.totalIncome === 0
            ? 'Você já lançou despesas, mas ainda faltam as receitas (Quallit, Aluguel, Henn, etc.) para calcular seu saldo e comprometimento.'
            : 'Você já lançou receitas. Agora preencha os valores das despesas para receber alertas personalizados.',
      actionTip:
        summary.totalIncome === 0
          ? 'Acesse a aba Receitas e preencha o valor de cada entrada deste mês.'
          : 'Acesse a aba Despesas e informe os valores das contas ativas ou clique em "Copiar mês anterior".',
    });
    if (summary.totalExpense === 0) return suggestions;
  }

  // 2. Déficit mensal
  if (summary.totalIncome > 0 && summary.balance < 0) {
    const deficit = Math.abs(summary.balance);
    const top3Names = summary.topExpenses.slice(0, 3).map((e) => `${e.name} (${formatBRL(e.amount)})`).join(', ');
    suggestions.push({
      id: 'monthly-deficit',
      severity: 'danger',
      title: 'Atenção: despesas acima das receitas',
      metric: `-${formatBRL(deficit)}`,
      message: `Seus gastos previstos superam sua renda em ${formatBRL(deficit)} neste mês (${summary.incomeCommitment.toFixed(0)}% de comprometimento).`,
      actionTip: top3Names
        ? `Revise imediatamente os 3 maiores gastos (${top3Names}) ou avalie receitas extras para fechar o mês no azul.`
        : 'Corte gastos não essenciais e evite entrar no limite do banco.',
    });
  }

  // 3. Alerta de Juros e Limites (rotativo / cheque especial)
  const interestItems = expensesWithValue.filter((e) => /(juro|limite)/i.test(e.name));
  if (interestItems.length > 0) {
    const interestTotal = interestItems.reduce((acc, e) => acc + e.amount, 0);
    const names = interestItems.map((e) => e.name).join(', ');
    suggestions.push({
      id: 'interest-limit-alert',
      severity: 'danger',
      title: 'Custo elevado com juros e limites bancários',
      metric: formatBRL(interestTotal),
      message: `Você lançou ${formatBRL(interestTotal)} em ${names}. Cheque especial e rotativo têm os juros mais altos do mercado.`,
      actionTip:
        'Use qualquer sobra de caixa ou receita extra (Saque Aniversário, Dotz, Adiantamento) para zerar primeiro o Limite Santander e o Juro Itaú.',
    });
  }

  // 4. Peso de Empréstimos
  const loansCat = summary.byCategory.find((c) => c.categoryId === 'emprestimos');
  if (loansCat && summary.totalIncome > 0 && loansCat.percentOfIncome > 30) {
    suggestions.push({
      id: 'high-loans',
      severity: 'danger',
      title: 'Empréstimos comprometem mais de 30% da renda',
      metric: `${loansCat.percentOfIncome.toFixed(0)}% da renda`,
      message: `As parcelas de empréstimos somam ${formatBRL(loansCat.total)} (${loansCat.percentOfIncome.toFixed(1)}% do total de receitas). O teto saudável é até 25%–30%.`,
      actionTip:
        'Evite novos empréstimos e consulte portabilidade ou consolidação das linhas do Itaú/Sicredi para reduzir a taxa de juros mensal.',
    });
  } else if (loansCat && summary.totalIncome > 0 && loansCat.percentOfIncome >= 20) {
    suggestions.push({
      id: 'moderate-loans',
      severity: 'warning',
      title: 'Atenção ao volume de empréstimos',
      metric: `${loansCat.percentOfIncome.toFixed(0)}% da renda`,
      message: `Seus empréstimos consomem ${formatBRL(loansCat.total)} (${loansCat.percentOfIncome.toFixed(1)}% da renda).`,
      actionTip: 'Mantenha os pagamentos em dia e direcione sobras para amortizar a parcela com maior taxa de juros.',
    });
  }

  // 5. Cartões de Crédito & Compras a Crédito
  const cardsCat = summary.byCategory.find((c) => c.categoryId === 'cartoes');
  const creditExposure = roundMoney((cardsCat?.total ?? 0) + summary.creditCardTotal);
  const activeCardEntries = expensesWithValue.filter((e) => e.categoryId === 'cartoes');

  if (summary.creditCardTotal > 0 || activeCardEntries.length >= 4 || (cardsCat && summary.totalIncome > 0 && cardsCat.percentOfIncome > 25)) {
    const exposurePct = summary.totalIncome > 0 ? (creditExposure / summary.totalIncome) * 100 : 0;
    const isHigh = exposurePct > 25 || activeCardEntries.length >= 4;
    suggestions.push({
      id: 'credit-card-control',
      severity: isHigh ? 'warning' : 'info',
      title:
        summary.creditCardTotal > 0
          ? 'Monitoramento de cartões e compras a crédito'
          : 'Muitos cartões ativos ou fatura elevada',
      metric: formatBRL(creditExposure),
      message: `Faturas/limites (${formatBRL(cardsCat?.total ?? 0)}) e compras lançadas a crédito (${formatBRL(summary.creditCardTotal)}) totalizam ${formatBRL(creditExposure)}${summary.installmentsCount > 0 ? `, com ${summary.installmentsCount} item(ns) parcelado(s)` : ''}.`,
      actionTip:
        activeCardEntries.length >= 4
          ? 'Concentre os gastos em apenas 1 ou 2 cartões principais (ex.: Santander ou Nubank) e defina um teto mensal para novas parcelas.'
          : 'Acompanhe as parcelas futuras nos próximos meses para não comprometer o orçamento antes do salário cair.',
    });
  }

  // 6. Progresso de Baixas e Fluxo de Caixa Real
  if (summary.totalExpense > 0) {
    const unpaidCount = expensesWithValue.filter((e) => getEffectivePaidAmount(e) < e.amount).length;
    if (summary.pendingExpense > 0) {
      const cashCoverage = roundMoney(summary.realizedBalance + summary.pendingIncome - summary.pendingExpense);
      suggestions.push({
        id: 'pending-payments-cashflow',
        severity: cashCoverage < 0 ? 'warning' : 'info',
        title: `Faltam ${formatBRL(summary.pendingExpense)} em baixas de despesas`,
        metric: `${summary.paidPercent}% pago`,
        message: `Você já deu baixa em ${formatBRL(summary.paidExpense)} (${summary.paidPercent}%). Ainda restam ${unpaidCount} conta(s) somando ${formatBRL(summary.pendingExpense)}. Saldo real em caixa agora: ${formatBRL(summary.realizedBalance)}.`,
        actionTip:
          cashCoverage < 0
            ? 'Mesmo somando as receitas pendentes, o caixa previsto fecha negativo — segure gastos novos até regularizar.'
            : 'Vá dando baixa assim que pagar cada conta para manter seu saldo real em caixa sempre exato.',
      });
    } else if (expensesWithValue.length > 0) {
      suggestions.push({
        id: 'all-paid-month',
        severity: 'success',
        title: 'Todas as despesas lançadas foram baixadas',
        metric: '100% quitado',
        message: `Você já quitou ${formatBRL(summary.paidExpense)} neste mês, sem contas pendentes em aberto.`,
        actionTip: 'Com o mês encerrado, use a sobra para reserva de emergência ou antecipação de parcelas com juros.',
      });
    }
  }

  // 7. Taxa de Economia / Reserva
  if (summary.totalIncome > 0 && summary.balance >= 0) {
    if (summary.savingsRate >= 20) {
      suggestions.push({
        id: 'healthy-savings',
        severity: 'success',
        title: 'Excelente margem de economia no mês',
        metric: `${summary.savingsRate.toFixed(1)}% livre`,
        message: `Está sobrando ${formatBRL(summary.balance)} (${summary.savingsRate.toFixed(1)}% da sua renda).`,
        actionTip:
          interestItems.length > 0
            ? 'Direcione essa sobra para quitar limites/juros primeiro e depois reforce sua reserva de emergência.'
            : 'Separe pelo menos metade dessa sobra em uma aplicação de liquidez diária para construir reserva de 6 meses.',
      });
    } else if (summary.savingsRate >= 10) {
      suggestions.push({
        id: 'moderate-savings',
        severity: 'info',
        title: 'Saldo positivo, mas com margem moderada',
        metric: `${summary.savingsRate.toFixed(1)}% livre`,
        message: `Seu saldo previsto é de ${formatBRL(summary.balance)} (${summary.savingsRate.toFixed(1)}% das receitas).`,
        actionTip: 'Tente elevar a sobra para 15%–20% revisando assinaturas, telefonia ou gastos variáveis.',
      });
    } else {
      suggestions.push({
        id: 'tight-budget',
        severity: 'warning',
        title: 'Orçamento muito apertado (margem menor que 10%)',
        metric: `${summary.savingsRate.toFixed(1)}% livre`,
        message: `Restam apenas ${formatBRL(summary.balance)} no mês. Qualquer imprevisto pode gerar uso de cheque especial ou cartão.`,
        actionTip: 'Evite parcelar novas compras no crédito até criar uma folga de pelo menos 10% do orçamento.',
      });
    }
  }

  // 8. Comparativo com mês anterior
  if (previousMonth && summary.expenseDiffPercent !== null) {
    if (summary.expenseDiffPercent > 5) {
      suggestions.push({
        id: 'month-increase',
        severity: 'warning',
        title: 'Gastos subiram em relação ao mês anterior',
        metric: `+${summary.expenseDiffPercent.toFixed(1)}%`,
        message: `Suas despesas totais aumentaram ${summary.expenseDiffPercent.toFixed(1)}% frente ao mês anterior.${summary.topIncreaseItem ? ` Maior alta: ${summary.topIncreaseItem.name} (+${formatBRL(summary.topIncreaseItem.diff)}).` : ''}`,
        actionTip: 'Verifique se foi um gasto pontual ou se o valor fixo reajustou para ajustar os próximos meses.',
      });
    } else if (summary.expenseDiffPercent <= -5) {
      suggestions.push({
        id: 'month-reduction',
        severity: 'success',
        title: 'Ótima redução de gastos frente ao mês passado',
        metric: `${summary.expenseDiffPercent.toFixed(1)}%`,
        message: `Você reduziu suas despesas em ${Math.abs(summary.expenseDiffPercent).toFixed(1)}% comparado ao mês anterior.`,
        actionTip: 'Aproveite essa diferença economizada para abater dívidas ou guardar na reserva.',
      });
    }
  }

  // 9. Potencial de Economia 10% nos 3 maiores gastos
  if (summary.topExpenses.length > 0 && incomesWithValue.length >= 0) {
    const top3Total = summary.topExpenses.slice(0, 3).reduce((acc, e) => acc + e.amount, 0);
    const save10Monthly = roundMoney(top3Total * 0.1);
    const save10Yearly = roundMoney(save10Monthly * 12);
    if (save10Monthly >= 50) {
      suggestions.push({
        id: 'saving-potential-10',
        severity: 'info',
        title: 'Simulação rápida: -10% nos 3 maiores gastos',
        metric: `+${formatBRL(save10Yearly)}/ano`,
        message: `Reduzindo apenas 10% nas suas 3 maiores despesas (${formatBRL(top3Total)}), você economizaria ${formatBRL(save10Monthly)} por mês.`,
        actionTip: 'Negocie tarifas bancárias, planos de celular/internet ou renegocie parcelas para capturar essa economia anual.',
      });
    }
  }

  return suggestions;
}
