import { CardPurchase, ItemTemplate, MonthData, MonthEntry } from '../types/finance';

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
    'tpl-sicredi-cartao': 2960.45,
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

interface SeedCardPurchaseSpec {
  id: string;
  description: string;
  date: string;
  amount: number;
  categoryId: string;
  installmentNumber?: number;
  installments?: number;
  notes?: string;
}

const SICREDI_DEC_2026_SPECS: SeedCardPurchaseSpec[] = [
  // Cartão final 2117
  { id: 'sicredi-202612-01', date: '2026-12-08', description: 'Cob Anuidade Dez/26', amount: 8.33, categoryId: 'cartoes', notes: 'Cartão final 2117' },
  { id: 'sicredi-202612-02', date: '2026-12-06', description: 'Ifd Ifood Club', amount: 7.95, categoryId: 'familia', notes: 'Cartão final 2117 • Osasco' },
  { id: 'sicredi-202612-03', date: '2026-12-05', description: 'Ifd Atacadao S A', amount: 142.05, categoryId: 'moradia', installmentNumber: 1, installments: 2, notes: 'Cartão final 2117 • Joinville' },
  { id: 'sicredi-202612-04', date: '2026-12-05', description: 'Juda Refeicoes', amount: 159.98, categoryId: 'familia', notes: 'Cartão final 2117 • Joinville' },
  { id: 'sicredi-202612-05', date: '2026-12-05', description: 'Ifd Atacadao S A Joinville Br (Estorno)', amount: -20.41, categoryId: 'moradia', notes: 'Cartão final 2117 • Crédito/Estorno' },
  { id: 'sicredi-202612-06', date: '2026-12-04', description: 'Ifd Souza Eliseu Comer', amount: 44.90, categoryId: 'familia', notes: 'Cartão final 2117 • Joinville' },
  { id: 'sicredi-202612-07', date: '2026-12-03', description: 'Ifoodcom Agencia De R', amount: 23.68, categoryId: 'familia', notes: 'Cartão final 2117 • Joinville' },
  { id: 'sicredi-202612-08', date: '2026-11-29', description: 'Ifoodcom Agencia De R', amount: 44.90, categoryId: 'familia', notes: 'Cartão final 2117 • Joinville' },
  { id: 'sicredi-202612-09', date: '2026-11-29', description: 'Ifd Cafe Pacifico S A', amount: 20.98, categoryId: 'familia', notes: 'Cartão final 2117 • Joinville' },
  { id: 'sicredi-202612-10', date: '2026-11-28', description: 'Dea Marmita', amount: 46.90, categoryId: 'familia', notes: 'Cartão final 2117 • Joinville' },
  { id: 'sicredi-202612-11', date: '2026-11-27', description: 'Mp Brittusburgue', amount: 69.95, categoryId: 'familia', notes: 'Cartão final 2117 • Osasco' },
  { id: 'sicredi-202612-12', date: '2026-11-26', description: 'Restaurante Dona Patr', amount: 51.98, categoryId: 'familia', notes: 'Cartão final 2117 • Joinville' },
  { id: 'sicredi-202612-13', date: '2026-11-26', description: 'Uber Pending', amount: 6.01, categoryId: 'transporte', notes: 'Cartão final 2117 • São Paulo' },
  { id: 'sicredi-202612-14', date: '2026-11-24', description: 'Dengolandia Pet Shop E', amount: 125.01, categoryId: 'familia', notes: 'Cartão final 2117 • Joinville' },
  { id: 'sicredi-202612-15', date: '2026-11-24', description: 'Ifd Vila Shake Ltda', amount: 28.88, categoryId: 'familia', notes: 'Cartão final 2117 • Joinville' },
  { id: 'sicredi-202612-16', date: '2026-11-22', description: 'Ki Delicia', amount: 24.00, categoryId: 'familia', notes: 'Cartão final 2117 • Palhoça' },
  { id: 'sicredi-202612-17', date: '2026-11-21', description: 'Cappta Armazem Das Fr', amount: 92.66, categoryId: 'moradia', notes: 'Cartão final 2117 • Joinville' },
  { id: 'sicredi-202612-18', date: '2026-11-21', description: 'Mp Shellbox', amount: 277.09, categoryId: 'transporte', notes: 'Cartão final 2117 • Osasco' },
  { id: 'sicredi-202612-19', date: '2026-11-21', description: 'Realhortifruti', amount: 90.91, categoryId: 'moradia', notes: 'Cartão final 2117 • Joinville' },
  { id: 'sicredi-202612-20', date: '2026-11-14', description: 'Ifd 54 587 193 Mahara', amount: 43.97, categoryId: 'familia', notes: 'Cartão final 2117 • Joinville' },
  { id: 'sicredi-202612-21', date: '2026-11-13', description: 'Ifd Rota Delivery Ltda', amount: 39.10, categoryId: 'familia', notes: 'Cartão final 2117 • Joinville' },
  { id: 'sicredi-202612-22', date: '2026-11-11', description: 'Dengolandia Pet Sho', amount: 201.45, categoryId: 'familia', installmentNumber: 1, installments: 2, notes: 'Cartão final 2117 • Joinville' },
  { id: 'sicredi-202612-23', date: '2026-11-11', description: 'Magda Mews De Mello', amount: 76.00, categoryId: 'familia', notes: 'Cartão final 2117 • Joinville' },
  { id: 'sicredi-202612-24', date: '2026-11-10', description: 'Cred Anuidade Dez/26', amount: -16.67, categoryId: 'cartoes', notes: 'Cartão final 2117 • Crédito anuidade' },
  { id: 'sicredi-202612-25', date: '2026-11-10', description: 'Sams Joinville Am 4672', amount: 626.73, categoryId: 'moradia', notes: 'Cartão final 2117 • Joinville' },
  { id: 'sicredi-202612-26', date: '2026-10-27', description: 'Hna', amount: 84.84, categoryId: 'familia', installmentNumber: 2, installments: 2, notes: 'Cartão final 2117' },
  { id: 'sicredi-202612-27', date: '2026-10-15', description: 'Ifd Atacadao S A', amount: 71.63, categoryId: 'moradia', installmentNumber: 2, installments: 3, notes: 'Cartão final 2117' },
  { id: 'sicredi-202612-28', date: '2026-10-12', description: 'Ifd Dimed S/a', amount: 20.92, categoryId: 'saude', installmentNumber: 2, installments: 3, notes: 'Cartão final 2117' },
  { id: 'sicredi-202612-29', date: '2026-09-24', description: 'Rd Saude Online', amount: 121.65, categoryId: 'saude', installmentNumber: 3, installments: 3, notes: 'Cartão final 2117' },
  { id: 'sicredi-202612-30', date: '2026-09-24', description: 'Help Kids Brinquedo', amount: 83.33, categoryId: 'familia', installmentNumber: 3, installments: 3, notes: 'Cartão final 2117' },
  { id: 'sicredi-202612-31', date: '2026-08-16', description: 'Milium Loja 04', amount: 63.56, categoryId: 'moradia', installmentNumber: 4, installments: 4, notes: 'Cartão final 2117' },
  { id: 'sicredi-202612-32', date: '2026-08-15', description: 'Casas Da Agua F01', amount: 83.02, categoryId: 'moradia', installmentNumber: 4, installments: 4, notes: 'Cartão final 2117' },

  // Cartão virtual Fransielly M Severo (final 2919)
  { id: 'sicredi-202612-33', date: '2026-12-05', description: 'Google Google One 01m', amount: 96.99, categoryId: 'educacao', notes: 'Cartão virtual Fransielly (final 2919) • São Paulo' },
  { id: 'sicredi-202612-34', date: '2026-11-26', description: 'Htm Orgao Cc Detox', amount: 50.17, categoryId: 'educacao', installmentNumber: 1, installments: 2, notes: 'Cartão virtual Fransielly (final 2919) • Belo Horizonte' },
  { id: 'sicredi-202612-35', date: '2026-10-30', description: 'Drogaria Cat Dcat', amount: 47.66, categoryId: 'saude', installmentNumber: 2, installments: 2, notes: 'Cartão virtual Fransielly (final 2919)' },
  { id: 'sicredi-202612-36', date: '2026-10-27', description: 'Hna Oboticario', amount: 20.35, categoryId: 'familia', installmentNumber: 2, installments: 6, notes: 'Cartão virtual Fransielly (final 2919)' },
];

export function buildSicrediDec2026Purchases(): CardPurchase[] {
  const createdAt = '2026-12-14T21:30:00.000Z';
  return SICREDI_DEC_2026_SPECS.map((spec) => ({
    id: spec.id,
    cardTemplateId: 'tpl-sicredi-cartao',
    cardName: 'Sicredi cartão',
    description: spec.description,
    date: spec.date,
    amount: spec.amount,
    installmentNumber: spec.installmentNumber,
    installments: spec.installments,
    categoryId: spec.categoryId,
    notes: spec.notes,
    createdAt,
  }));
}

export function buildSeededMonths(
  templates: ItemTemplate[],
  createEntry: (template: ItemTemplate) => MonthEntry,
): Record<string, MonthData> {
  const months: Record<string, MonthData> = {};

  for (const [monthKey, valuesMap] of Object.entries(SEED_VALUES)) {
    const isDec2026 = monthKey === '2026-12';
    const entries = templates
      .filter((t) => t.isRecurring || (valuesMap[t.id] ?? 0) > 0)
      .map((tpl) => {
        const entry = createEntry(tpl);
        const amount = valuesMap[tpl.id] ?? 0;
        if (amount > 0) {
          return {
            ...entry,
            amount,
            ...(isDec2026 && tpl.id === 'tpl-sicredi-cartao' ? { baseAmount: 0 } : {}),
          };
        }
        return entry;
      });

    months[monthKey] = {
      monthKey,
      entries,
      ...(isDec2026 ? { cardPurchases: buildSicrediDec2026Purchases() } : {}),
    };
  }

  return months;
}
