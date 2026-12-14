import { Category, PaymentMethod } from '../types/finance';

export const EXPENSE_CATEGORIES: Category[] = [
  { id: 'moradia', name: 'Moradia & Contas', type: 'expense', color: '#3b82f6', icon: 'home', group: 'essential' },
  { id: 'cartoes', name: 'Cartões & Limites', type: 'expense', color: '#8b5cf6', icon: 'credit-card', group: 'debt' },
  { id: 'emprestimos', name: 'Empréstimos & Juros', type: 'expense', color: '#ef4444', icon: 'landmark', group: 'debt' },
  { id: 'transporte', name: 'Transporte & Carro', type: 'expense', color: '#f97316', icon: 'car', group: 'essential' },
  { id: 'saude', name: 'Saúde & Vitaminas', type: 'expense', color: '#10b981', icon: 'heart-pulse', group: 'essential' },
  { id: 'telecom', name: 'Internet & Telefonia', type: 'expense', color: '#06b6d4', icon: 'wifi', group: 'essential' },
  { id: 'impostos', name: 'Impostos & Taxas', type: 'expense', color: '#eab308', icon: 'file-text', group: 'essential' },
  { id: 'educacao', name: 'Educação & Eletrônicos', type: 'expense', color: '#6366f1', icon: 'graduation-cap', group: 'essential' },
  { id: 'familia', name: 'Família & Outros', type: 'expense', color: '#ec4899', icon: 'users', group: 'lifestyle' },
];

export const INCOME_CATEGORIES: Category[] = [
  { id: 'salario', name: 'Salário & Trabalho', type: 'income', color: '#16a34a', icon: 'briefcase' },
  { id: 'alugueis', name: 'Aluguéis', type: 'income', color: '#0d9488', icon: 'building-2' },
  { id: 'extras', name: 'Benefícios & Extras', type: 'income', color: '#22c55e', icon: 'sparkles' },
];

export const ALL_CATEGORIES: Category[] = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];

export const CATEGORY_MAP: Record<string, Category> = Object.fromEntries(
  ALL_CATEGORIES.map((category) => [category.id, category]),
);

export const DEFAULT_CREDIT_CARDS: string[] = [
  'Santander cartão',
  'BB cartão',
  'Sicredi cartão',
  'Nubank',
  'Nubank mãe',
  'Outro cartão',
];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  pix: 'Pix / Transferência',
  debit: 'Débito',
  cash: 'Dinheiro',
  boleto: 'Boleto',
  credit_card: 'Cartão de Crédito',
};
