export type EntryType = 'expense' | 'income';

export type EntryStatus = 'pending' | 'partial' | 'paid';

export type PaymentMethod = 'pix' | 'debit' | 'cash' | 'boleto' | 'credit_card';

export type ExpenseGroup = 'essential' | 'debt' | 'lifestyle';

export interface PaymentRecord {
  id: string;
  amount: number;
  date: string;
  method: PaymentMethod;
  creditCardName?: string;
  installments?: number;
  note?: string;
}

export interface Category {
  id: string;
  name: string;
  type: EntryType;
  color: string;
  icon: string;
  group?: ExpenseGroup;
}

export interface ItemTemplate {
  id: string;
  name: string;
  type: EntryType;
  categoryId: string;
  isRecurring: boolean;
}

export interface CardPurchase {
  id: string;
  cardTemplateId: string;
  cardName: string;
  description: string;
  date: string;
  amount: number;
  totalAmount?: number;
  installmentNumber?: number;
  installments?: number;
  installmentGroupId?: string;
  categoryId: string;
  notes?: string;
  createdAt: string;
}

export interface MonthEntry {
  id: string;
  templateId?: string;
  name: string;
  type: EntryType;
  categoryId: string;
  amount: number;
  baseAmount?: number;
  paidAmount: number;
  status: EntryStatus;
  paymentMethod?: PaymentMethod;
  creditCardName?: string;
  installments?: number;
  installmentNumber?: number;
  installmentGroupId?: string;
  dueDay?: number;
  paidAt?: string;
  payments?: PaymentRecord[];
  notes?: string;
  isRecurring: boolean;
  updatedAt: string;
}

export interface MonthData {
  monthKey: string;
  entries: MonthEntry[];
  cardPurchases?: CardPurchase[];
}

export type ThemePreference = 'system' | 'light' | 'dark';

export interface CreditCardAccount {
  templateId: string;
  name: string;
  shortName: string;
  color: string;
}

export interface AppData {
  version: 1;
  templates: ItemTemplate[];
  months: Record<string, MonthData>;
  creditCards?: CreditCardAccount[];
  sicrediDec2026Seeded?: boolean;
  theme: ThemePreference;
}

export type SuggestionSeverity = 'danger' | 'warning' | 'info' | 'success';

export interface Suggestion {
  id: string;
  severity: SuggestionSeverity;
  title: string;
  message: string;
  actionTip: string;
  metric?: string;
}

export interface CategorySummary {
  categoryId: string;
  name: string;
  color: string;
  total: number;
  paid: number;
  percentOfExpense: number;
  percentOfIncome: number;
  count: number;
}

export interface CreditCardSummary {
  cardName: string;
  total: number;
  paid: number;
  count: number;
}

export interface FinancialSummary {
  totalIncome: number;
  receivedIncome: number;
  pendingIncome: number;
  receivedPercent: number;
  totalExpense: number;
  paidExpense: number;
  pendingExpense: number;
  paidPercent: number;
  balance: number;
  realizedBalance: number;
  savingsRate: number;
  incomeCommitment: number;
  creditCardTotal: number;
  creditCardByCard: CreditCardSummary[];
  installmentsCount: number;
  byCategory: CategorySummary[];
  topExpenses: MonthEntry[];
  healthScore: number;
  rule503020: {
    essentialPercent: number;
    debtPercent: number;
    lifestylePercent: number;
    essentialTotal: number;
    debtTotal: number;
    lifestyleTotal: number;
  };
  expenseDiffPercent: number | null;
  topIncreaseItem: { name: string; diff: number } | null;
}
