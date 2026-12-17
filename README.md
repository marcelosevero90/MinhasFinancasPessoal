# Minhas Finanças Pessoal

Aplicação web responsiva (desktop e celular) para controle pessoal de despesas, receitas, baixas parciais/totais, compras no cartão de crédito e sugestões financeiras inteligentes.

## Funcionalidades

- **Planilha Pré-carregada**: 46 despesas e 9 receitas já organizadas por categoria (Moradia, Cartões & Limites, Empréstimos & Juros, Transporte & Carro, Saúde & Vitaminas, Internet & Telefonia, Impostos & Taxas, Educação & Eletrônicos, Família & Outros).
- **Lançamento Rápido**: edição inline de valores em R$ estilo planilha ou cadastro completo de novos itens.
- **Baixas e Contabilização**:
  - Baixa rápida 100% com 1 toque ou baixa parcial/total detalhada com data e forma de pagamento (Pix, Débito, Dinheiro, Boleto ou Cartão de Crédito).
  - Contabilização em tempo real de **Total Lançado**, **Já Pago (Baixado)**, **Falta Pagar** e **Saldo Real em Caixa**.
  - Histórico de baixas com opção de estorno individual.
- **Cartão de Crédito e Parcelamento**:
  - Opção de pagar uma conta ou lançar uma compra nova no cartão de crédito à vista (1x) ou parcelado (2x a 24x), gerando automaticamente as parcelas nos meses futuros.
  - Resumo no painel por cartão utilizado.
- **Sugestões Inteligentes**:
  - Score de saúde financeira (0 a 100), análise de divisão por grupos, alertas para juros/limites, empréstimos e cartões, e simulador de economia.
- **Backup e Exportação**:
  - Persistência automática no navegador (`localStorage`), exportação/importação de backup `.json`, exportação do mês para Excel (`.csv`) e cópia rápida de valores do mês anterior.

## Desenvolvimento Local

```bash
npm install
npm run dev
```

## Testes e Build

```bash
npm test
npm run build
```

## Deploy na Vercel

O projeto já inclui `vercel.json` configurado para SPA. Basta importar o repositório no painel da Vercel com o preset **Vite** e clicar em **Deploy**.

## Firebase / Nuvem

- **Projeto Firebase:** `minhas-financas-severo`
- **Conta Google vinculada no Firebase Console:** `caic.cinema.app@gmail.com`
- **Recursos:** Firebase Authentication (E-mail/Senha) e Cloud Firestore (`southamerica-east1`) com regras em `firestore.rules`.
