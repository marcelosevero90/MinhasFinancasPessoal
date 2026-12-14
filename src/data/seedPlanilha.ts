import { ItemTemplate, MonthData, MonthEntry } from '../types/finance';

const BASE_EXPENSES_2027_FEB_ONWARD: Record<string, number> = {
  'tpl-casa': 870,
  'tpl-dimdim-santander': 50,
  'tpl-seguro-carro': 185,
  'tpl-seguro-vida-bb': 165,
  'tpl-seguro-e-conta': 120,
  'tpl-itau-emprestimo-apto': 1980,
  'tpl-unimed': 900,
  'tpl-mp-computador': 250,
  'tpl-claro': 80,
  'tpl-agua': 60,
  'tpl-luz': 100,
  'tpl-condominio': 270,
  'tpl-iptu-joinville': 40,
  'tpl-carro-novo': 850,
  'tpl-emprestimo-empresa-2': 1200,
  'tpl-remedios-vitaminas': 220,
  'tpl-ipva-carro': 100,
  'tpl-internet-claro': 140,
  'tpl-impostos': 3000,
};

export const SEED_VALUES: Record<string, Record<string, number>> = {
  // Histórico de Receitas 2026-05 a 2026-11
  '2026-05': {
    'tpl-quallit': 15880,
    'tpl-aluguel': 1550,
  },
  '2026-06': {
    'tpl-quallit': 14580,
    'tpl-aluguel': 1550,
    'tpl-henn': 1800,
    'tpl-dotz': 180,
  },
  '2026-07': {
    'tpl-quallit': 14134,
    'tpl-aluguel': 1550,
    'tpl-henn': 2000,
    'tpl-saque-aniversario': 465,
  },
  '2026-08': {
    'tpl-quallit': 14284,
    'tpl-aluguel': 1550,
    'tpl-henn': 2000,
    'tpl-saque-aniversario': 500,
  },
  '2026-09': {
    'tpl-quallit': 13400,
    'tpl-aluguel': 400,
    'tpl-henn': 1950,
    'tpl-saque-aniversario': 2000,
  },
  '2026-10': {
    'tpl-quallit': 13700,
    'tpl-aluguel': 1215,
  },
  '2026-11': {
    'tpl-quallit': 15200,
    'tpl-aluguel': 1215,
    'tpl-henn': 7800,
  },

  // 2026-12 (Receitas + Despesas)
  '2026-12': {
    'tpl-quallit': 15130,
    'tpl-aluguel': 1215,
    'tpl-henn': 695,
    'tpl-saque-aniversario': 900,
    'tpl-itau-mercado': 400,

    'tpl-casa': 870,
    'tpl-santander-cartao': 3173,
    'tpl-dimdim-santander': 50,
    'tpl-seguro-carro': 185,
    'tpl-seguro-vida-bb': 165,
    'tpl-seguro-e-conta': 120,
    'tpl-sicredi-cartao': 2973,
    'tpl-itau-emprestimo-apto': 1980,
    'tpl-emprestimo-empresa': 700,
    'tpl-unimed': 1666,
    'tpl-mp-computador': 346,
    'tpl-claro': 80,
    'tpl-luz': 44,
    'tpl-condominio': 315,
    'tpl-iptu-joinville': 40,
    'tpl-carro-novo': 850,
    'tpl-emprestimo-empresa-2': 950,
    'tpl-pix-moto-mae': 350,
    'tpl-internet-claro': 140,
    'tpl-imposto-renda': 260,
    'tpl-mae': 300,
    'tpl-impostos': 3000,
    'tpl-limites': 150,
  },

  // 2027-01
  '2027-01': {
    'tpl-quallit': 14500,
    'tpl-aluguel': 1215,
    'tpl-henn': 2000,

    'tpl-casa': 870,
    'tpl-santander-cartao': 2294,
    'tpl-dimdim-santander': 50,
    'tpl-seguro-carro': 185,
    'tpl-seguro-vida-bb': 165,
    'tpl-seguro-e-conta': 120,
    'tpl-sicredi-cartao': 507,
    'tpl-itau-emprestimo-apto': 1980,
    'tpl-emprestimo-empresa': 700,
    'tpl-unimed': 900,
    'tpl-mp-computador': 346,
    'tpl-claro': 80,
    'tpl-agua': 60,
    'tpl-luz': 100,
    'tpl-condominio': 270,
    'tpl-iptu-joinville': 40,
    'tpl-carro-novo': 850,
    'tpl-emprestimo-empresa-2': 970,
    'tpl-remedios-vitaminas': 220,
    'tpl-ipva-carro': 100,
    'tpl-pix-moto-mae': 350,
    'tpl-internet-claro': 140,
    'tpl-impostos': 6000,
  },

  // 2027-02
  '2027-02': {
    'tpl-quallit': 14000,
    'tpl-aluguel': 1215,
    ...BASE_EXPENSES_2027_FEB_ONWARD,
    'tpl-santander-cartao': 555,
    'tpl-sicredi-cartao': 21,
    'tpl-emprestimo-empresa': 700,
    'tpl-iptu-mondai': 160,
    'tpl-pix-moto-mae': 350,
  },

  // 2027-03
  '2027-03': {
    'tpl-quallit': 14000,
    'tpl-aluguel': 1215,
    ...BASE_EXPENSES_2027_FEB_ONWARD,
    'tpl-santander-cartao': 345,
    'tpl-sicredi-cartao': 21,
    'tpl-emprestimo-empresa': 620,
    'tpl-iptu-mondai': 160,
    'tpl-pix-moto-mae': 350,
  },

  // 2027-04
  '2027-04': {
    'tpl-quallit': 14000,
    'tpl-aluguel': 1215,
    ...BASE_EXPENSES_2027_FEB_ONWARD,
    'tpl-santander-cartao': 284,
    'tpl-sicredi-cartao': 21,
    'tpl-emprestimo-empresa': 620,
    'tpl-iptu-mondai': 160,
    'tpl-pix-moto-mae': 350,
  },

  // 2027-05
  '2027-05': {
    'tpl-quallit': 14000,
    'tpl-aluguel': 1215,
    ...BASE_EXPENSES_2027_FEB_ONWARD,
    'tpl-santander-cartao': 225,
    'tpl-emprestimo-empresa': 620,
    'tpl-iptu-mondai': 160,
    'tpl-pix-moto-mae': 350,
  },

  // 2027-06
  '2027-06': {
    'tpl-quallit': 14000,
    'tpl-aluguel': 1215,
    ...BASE_EXPENSES_2027_FEB_ONWARD,
    'tpl-santander-cartao': 225,
    'tpl-emprestimo-empresa': 620,
    'tpl-iptu-mondai': 160,
    'tpl-pix-moto-mae': 350,
  },

  // 2027-07
  '2027-07': {
    'tpl-quallit': 14000,
    'tpl-aluguel': 1215,
    ...BASE_EXPENSES_2027_FEB_ONWARD,
    'tpl-emprestimo-empresa': 620,
    'tpl-iptu-mondai': 160,
    'tpl-pix-moto-mae': 350,
  },

  // 2027-08
  '2027-08': {
    'tpl-quallit': 14000,
    'tpl-aluguel': 1000,
    ...BASE_EXPENSES_2027_FEB_ONWARD,
    'tpl-emprestimo-empresa': 620,
    'tpl-iptu-mondai': 160,
    'tpl-pix-moto-mae': 350,
  },

  // 2027-09
  '2027-09': {
    'tpl-quallit': 14000,
    'tpl-aluguel': 1000,
    ...BASE_EXPENSES_2027_FEB_ONWARD,
    'tpl-emprestimo-empresa': 620,
    'tpl-iptu-mondai': 160,
    'tpl-pix-moto-mae': 350,
  },

  // 2027-10
  '2027-10': {
    'tpl-quallit': 14000,
    'tpl-aluguel': 1000,
    ...BASE_EXPENSES_2027_FEB_ONWARD,
    'tpl-emprestimo-empresa': 620,
    'tpl-pix-moto-mae': 350,
  },

  // 2027-11
  '2027-11': {
    'tpl-quallit': 14000,
    'tpl-aluguel': 1000,
    ...BASE_EXPENSES_2027_FEB_ONWARD,
    'tpl-emprestimo-empresa': 620,
  },

  // 2027-12
  '2027-12': {
    'tpl-quallit': 14000,
    'tpl-aluguel': 1000,
    ...BASE_EXPENSES_2027_FEB_ONWARD,
    'tpl-emprestimo-empresa': 620,
  },
};

export function buildSeededMonths(
  templates: ItemTemplate[],
  createEntry: (template: ItemTemplate) => MonthEntry,
): Record<string, MonthData> {
  const months: Record<string, MonthData> = {};

  for (const [monthKey, valuesMap] of Object.entries(SEED_VALUES)) {
    const entries = templates
      .filter((t) => t.isRecurring || (valuesMap[t.id] ?? 0) > 0)
      .map((tpl) => {
        const entry = createEntry(tpl);
        const amount = valuesMap[tpl.id] ?? 0;
        if (amount > 0) {
          return {
            ...entry,
            amount,
          };
        }
        return entry;
      });

    months[monthKey] = {
      monthKey,
      entries,
    };
  }

  return months;
}
