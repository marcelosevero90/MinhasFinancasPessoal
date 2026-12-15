import { CATEGORY_MAP } from '../data/categories';
import { AppData } from '../types/finance';
import { getEffectivePaidAmount } from '../utils/calculations';

const GSHEETS_CONFIG_KEY = 'minhas_financas_gsheets_config';

export interface GoogleSheetsConfig {
  webAppUrl: string;
  token: string;
}

export function loadGoogleSheetsConfig(): GoogleSheetsConfig {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(GSHEETS_CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<GoogleSheetsConfig>;
        return {
          webAppUrl: String(parsed.webAppUrl ?? '').trim(),
          token: String(parsed.token ?? '').trim(),
        };
      }
    }
  } catch {
    // ignore
  }
  return { webAppUrl: '', token: '' };
}

export function saveGoogleSheetsConfig(config: GoogleSheetsConfig): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        GSHEETS_CONFIG_KEY,
        JSON.stringify({
          webAppUrl: config.webAppUrl.trim(),
          token: config.token.trim(),
        }),
      );
    }
  } catch {
    // ignore
  }
}

export interface SheetsSyncPayload {
  token: string;
  generatedAt: string;
  months: string[];
  contas: Array<{
    monthKey: string;
    name: string;
    category: string;
    amount: number;
    paidAmount: number;
    status: string;
  }>;
  receitas: Array<{
    monthKey: string;
    name: string;
    category: string;
    amount: number;
    paidAmount: number;
    status: string;
  }>;
  cartoes: Array<{
    monthKey: string;
    cardName: string;
    description: string;
    date: string;
    amount: number;
    installment: string;
    category: string;
    notes: string;
  }>;
}

export function buildSheetsSyncPayload(appData: AppData, token: string): SheetsSyncPayload {
  const monthKeys = Object.keys(appData.months).sort();
  const contas: SheetsSyncPayload['contas'] = [];
  const receitas: SheetsSyncPayload['receitas'] = [];
  const cartoes: SheetsSyncPayload['cartoes'] = [];

  for (const mKey of monthKeys) {
    const month = appData.months[mKey]!;
    for (const entry of month.entries) {
      const categoryName = CATEGORY_MAP[entry.categoryId]?.name ?? entry.categoryId;
      const paid = getEffectivePaidAmount(entry);
      if (entry.type === 'expense') {
        contas.push({
          monthKey: mKey,
          name: entry.name,
          category: categoryName,
          amount: entry.amount,
          paidAmount: paid,
          status: entry.status,
        });
      } else {
        receitas.push({
          monthKey: mKey,
          name: entry.name,
          category: categoryName,
          amount: entry.amount,
          paidAmount: paid,
          status: entry.status,
        });
      }
    }

    for (const p of month.cardPurchases ?? []) {
      const categoryName = CATEGORY_MAP[p.categoryId]?.name ?? p.categoryId;
      cartoes.push({
        monthKey: mKey,
        cardName: p.cardName,
        description: p.description,
        date: p.date,
        amount: p.amount,
        installment: p.installments && p.installments > 1 ? `${p.installmentNumber}/${p.installments}` : 'À vista',
        category: categoryName,
        notes: p.notes ?? '',
      });
    }
  }

  return {
    token: token.trim(),
    generatedAt: new Date().toISOString(),
    months: monthKeys,
    contas,
    receitas,
    cartoes,
  };
}

export async function syncToGoogleSheets(
  config: GoogleSheetsConfig,
  appData: AppData,
): Promise<{ monthsCount: number; rowsCount: number }> {
  const url = config.webAppUrl.trim();
  if (!url) {
    throw new Error('Configure a URL do Web App (Google Apps Script) antes de replicar.');
  }

  const payload = buildSheetsSyncPayload(appData, config.token);
  const response = await fetch(url, {
    method: 'POST',
    mode: 'no-cors',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
  });

  if (response.type !== 'opaque') {
    if (!response.ok) {
      throw new Error(`Falha ao enviar para a planilha (HTTP ${response.status}).`);
    }
    const result = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (result.ok === false) {
      throw new Error(result.error || 'O Apps Script recusou a sincronização.');
    }
  }

  return {
    monthsCount: payload.months.length,
    rowsCount: payload.contas.length + payload.receitas.length + payload.cartoes.length,
  };
}

export const APPS_SCRIPT_TEMPLATE = `// Cole este código em Extensões > Apps Script na sua planilha Google Sheets
// Publique como Web App (Executar como: Você | Quem tem acesso: Qualquer pessoa)
const SECRET_TOKEN = ''; // Opcional: defina um token igual ao configurado no App

const ITEM_ALIASES = {
  'vianda queijo e cha': 'vianda e queijo e cha',
  'remedios e vitaminas': 'remedios vitaminas',
  'imposto de renda': 'imposto renda',
  'materiais mondai': 'materias mondai',
  'presentes dia das criancas': 'presentes crianca dia',
  'aluguel mondai': 'algual mondai',
  'adiantamento quallit': 'adiantamento qualiit',
};

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\\u0300-\\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function toMonthHeader(monthKey) {
  const parts = String(monthKey || '').split('-');
  if (parts.length !== 2) return '';
  return parts[1] + '/' + parts[0]; // MM/YYYY
}

function formatHeaderCell(val) {
  if (val instanceof Date) {
    const m = ('0' + (val.getMonth() + 1)).slice(-2);
    const y = val.getFullYear();
    return m + '/' + y;
  }
  return String(val || '').trim();
}

function updateMatrixTab(ss, tabName, items) {
  const sheet = ss.getSheetByName(tabName);
  if (!sheet) return;
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 2) return;

  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const colByMonth = {};
  for (let c = 1; c < headers.length; c++) {
    const h = formatHeaderCell(headers[c]);
    if (h && !colByMonth[h]) colByMonth[h] = c + 1;
  }

  // Mapeia todas as ocorrências de cada nome na Coluna A (suporta nomes repetidos como "empréstimo empresa")
  const rowNames = sheet.getRange(1, 1, lastRow, 1).getValues();
  const rowsByItem = {};
  for (let r = 1; r < rowNames.length; r++) {
    const norm = normalizeText(rowNames[r][0]);
    if (!norm) continue;
    if (!rowsByItem[norm]) rowsByItem[norm] = [];
    rowsByItem[norm].push(r + 1);
  }

  // Só atualiza meses que realmente possuem pelo menos 1 valor > 0 nesta aba (protege histórico)
  const activeMonths = {};
  for (let i = 0; i < items.length; i++) {
    if (Number(items[i].amount) > 0) {
      activeMonths[items[i].monthKey] = true;
    }
  }

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!activeMonths[item.monthKey]) continue;
    const col = colByMonth[toMonthHeader(item.monthKey)];
    if (!col) continue;

    const norm = normalizeText(item.name);
    let row = null;

    if (norm === 'emprestimo empresa 2' && rowsByItem['emprestimo empresa'] && rowsByItem['emprestimo empresa'].length > 1) {
      row = rowsByItem['emprestimo empresa'][1];
    } else if (rowsByItem[norm]) {
      row = rowsByItem[norm][0];
    } else if (ITEM_ALIASES[norm] && rowsByItem[ITEM_ALIASES[norm]]) {
      row = rowsByItem[ITEM_ALIASES[norm]][0];
    }

    if (row) {
      sheet.getRange(row, col).setValue(item.amount);
    }
  }
}

function writeCartoesTab(ss, tabName, rows) {
  let sheet = ss.getSheetByName(tabName);
  if (!sheet) sheet = ss.insertSheet(tabName);
  const headers = ['Mês', 'Cartão', 'Descrição', 'Data', 'Valor', 'Parcela', 'Categoria', 'Obs'];
  sheet.clearContents();
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  if (rows.length > 0) {
    sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
  }
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    if (SECRET_TOKEN && data.token !== SECRET_TOKEN) {
      return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Token inválido' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    updateMatrixTab(ss, 'Contas', data.contas || []);
    updateMatrixTab(ss, 'Receitas', data.receitas || []);
    writeCartoesTab(
      ss,
      'Cartões',
      (data.cartoes || []).map(r => [r.monthKey, r.cardName, r.description, r.date, r.amount, r.installment, r.category, r.notes])
    );

    return ContentService.createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;
