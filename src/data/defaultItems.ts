import { ItemTemplate } from '../types/finance';

export const DEFAULT_TEMPLATES: ItemTemplate[] = [
  // Moradia & Contas (8)
  { id: 'tpl-casa', name: 'Casa', type: 'expense', categoryId: 'moradia', isRecurring: true },
  { id: 'tpl-agua', name: 'Água', type: 'expense', categoryId: 'moradia', isRecurring: true },
  { id: 'tpl-luz', name: 'Luz', type: 'expense', categoryId: 'moradia', isRecurring: true },
  { id: 'tpl-luz-mondai', name: 'Luz agosto Mondaí última', type: 'expense', categoryId: 'moradia', isRecurring: false },
  { id: 'tpl-condominio', name: 'Condomínio', type: 'expense', categoryId: 'moradia', isRecurring: true },
  { id: 'tpl-vianda', name: 'Vianda, queijo e chá', type: 'expense', categoryId: 'moradia', isRecurring: true },
  { id: 'tpl-pedreiro', name: 'Pedreiro', type: 'expense', categoryId: 'moradia', isRecurring: false },
  { id: 'tpl-materiais-mondai', name: 'Materiais Mondaí', type: 'expense', categoryId: 'moradia', isRecurring: false },

  // Cartões & Limites (8)
  { id: 'tpl-santander-cartao', name: 'Santander cartão', type: 'expense', categoryId: 'cartoes', isRecurring: true },
  { id: 'tpl-dimdim-santander', name: 'Conta Dim Dim e manutenção Santander', type: 'expense', categoryId: 'cartoes', isRecurring: true },
  { id: 'tpl-bb-cartao', name: 'BB cartão', type: 'expense', categoryId: 'cartoes', isRecurring: true },
  { id: 'tpl-sicredi-cartao', name: 'Sicredi cartão', type: 'expense', categoryId: 'cartoes', isRecurring: true },
  { id: 'tpl-nubank', name: 'Nubank', type: 'expense', categoryId: 'cartoes', isRecurring: true },
  { id: 'tpl-nubank-mae', name: 'Nubank mãe', type: 'expense', categoryId: 'cartoes', isRecurring: true },
  { id: 'tpl-limite-santander', name: 'Limite Santander', type: 'expense', categoryId: 'cartoes', isRecurring: true },
  { id: 'tpl-limites', name: 'Limites', type: 'expense', categoryId: 'cartoes', isRecurring: true },

  // Empréstimos & Juros (7)
  { id: 'tpl-sicredi-emprestimo', name: 'Sicredi empréstimo', type: 'expense', categoryId: 'emprestimos', isRecurring: true },
  { id: 'tpl-itau-emprestimo-1', name: 'Itaú Empréstimo 1', type: 'expense', categoryId: 'emprestimos', isRecurring: true },
  { id: 'tpl-itau-emprestimo-2', name: 'Itaú Empréstimo 2', type: 'expense', categoryId: 'emprestimos', isRecurring: true },
  { id: 'tpl-itau-emprestimo-apto', name: 'Itaú Empréstimo Apartamento', type: 'expense', categoryId: 'emprestimos', isRecurring: true },
  { id: 'tpl-emprestimo-empresa', name: 'Empréstimo empresa', type: 'expense', categoryId: 'emprestimos', isRecurring: true },
  { id: 'tpl-emprestimo-empresa-2', name: 'Empréstimo empresa 2', type: 'expense', categoryId: 'emprestimos', isRecurring: true },
  { id: 'tpl-juro-itau', name: 'Juro Itaú', type: 'expense', categoryId: 'emprestimos', isRecurring: true },

  // Transporte & Carro (4)
  { id: 'tpl-santander-carro', name: 'Santander carro', type: 'expense', categoryId: 'transporte', isRecurring: true },
  { id: 'tpl-carro-novo', name: 'Carro novo', type: 'expense', categoryId: 'transporte', isRecurring: true },
  { id: 'tpl-seguro-carro', name: 'Seguro carro contínuo', type: 'expense', categoryId: 'transporte', isRecurring: true },
  { id: 'tpl-ipva-carro', name: 'IPVA Carro', type: 'expense', categoryId: 'transporte', isRecurring: false },

  // Saúde & Vitaminas (8)
  { id: 'tpl-unimed', name: 'Unimed', type: 'expense', categoryId: 'saude', isRecurring: true },
  { id: 'tpl-seguro-vida-bb', name: 'Seguro vida BB', type: 'expense', categoryId: 'saude', isRecurring: true },
  { id: 'tpl-seguro-e-conta', name: 'Seguro e conta', type: 'expense', categoryId: 'saude', isRecurring: true },
  { id: 'tpl-injecoes', name: 'Injeções', type: 'expense', categoryId: 'saude', isRecurring: true },
  { id: 'tpl-remedios-vitaminas', name: 'Remédios e Vitaminas', type: 'expense', categoryId: 'saude', isRecurring: true },
  { id: 'tpl-vitaminas-laborsan', name: 'Vitaminas Laborsan', type: 'expense', categoryId: 'saude', isRecurring: true },
  { id: 'tpl-vitaminas-whey', name: 'Vitaminas mensal + Whey', type: 'expense', categoryId: 'saude', isRecurring: true },
  { id: 'tpl-vacina-titi', name: 'Vacina Titi', type: 'expense', categoryId: 'saude', isRecurring: false },

  // Internet & Telefonia (3)
  { id: 'tpl-tim', name: 'Tim', type: 'expense', categoryId: 'telecom', isRecurring: true },
  { id: 'tpl-claro', name: 'Claro', type: 'expense', categoryId: 'telecom', isRecurring: true },
  { id: 'tpl-internet-claro', name: 'Internet Claro', type: 'expense', categoryId: 'telecom', isRecurring: true },

  // Impostos & Taxas (4)
  { id: 'tpl-iptu-joinville', name: 'IPTU Joinville', type: 'expense', categoryId: 'impostos', isRecurring: true },
  { id: 'tpl-iptu-mondai', name: 'IPTU Mondaí', type: 'expense', categoryId: 'impostos', isRecurring: true },
  { id: 'tpl-imposto-renda', name: 'Imposto de Renda', type: 'expense', categoryId: 'impostos', isRecurring: false },
  { id: 'tpl-impostos', name: 'Impostos', type: 'expense', categoryId: 'impostos', isRecurring: true },

  // Educação & Eletrônicos (2)
  { id: 'tpl-faculdade', name: 'Faculdade', type: 'expense', categoryId: 'educacao', isRecurring: true },
  { id: 'tpl-mp-computador', name: 'Mercado Pago computador', type: 'expense', categoryId: 'educacao', isRecurring: true },

  // Família & Outros (3)
  { id: 'tpl-pix-moto-mae', name: 'Pix moto mãe parcelado', type: 'expense', categoryId: 'familia', isRecurring: true },
  { id: 'tpl-mae', name: 'Mãe', type: 'expense', categoryId: 'familia', isRecurring: true },
  { id: 'tpl-presentes-criancas', name: 'Presentes Dia das Crianças', type: 'expense', categoryId: 'familia', isRecurring: false },

  // Receitas - Salário & Trabalho (4)
  { id: 'tpl-quallit', name: 'Quallit', type: 'income', categoryId: 'salario', isRecurring: true },
  { id: 'tpl-adiantamento-quallit', name: 'Adiantamento Quallit', type: 'income', categoryId: 'salario', isRecurring: true },
  { id: 'tpl-henn', name: 'Henn', type: 'income', categoryId: 'salario', isRecurring: true },
  { id: 'tpl-salario-mobinha', name: 'Salário Mobinha', type: 'income', categoryId: 'salario', isRecurring: true },

  // Receitas - Aluguéis (2)
  { id: 'tpl-aluguel', name: 'Aluguel', type: 'income', categoryId: 'alugueis', isRecurring: true },
  { id: 'tpl-aluguel-mondai', name: 'Aluguel Mondaí', type: 'income', categoryId: 'alugueis', isRecurring: true },

  // Receitas - Benefícios & Extras (3)
  { id: 'tpl-saque-aniversario', name: 'Saque Aniversário', type: 'income', categoryId: 'extras', isRecurring: false },
  { id: 'tpl-itau-mercado', name: 'Itaú - Mercado', type: 'income', categoryId: 'extras', isRecurring: true },
  { id: 'tpl-dotz', name: 'Dotz', type: 'income', categoryId: 'extras', isRecurring: true },
];
