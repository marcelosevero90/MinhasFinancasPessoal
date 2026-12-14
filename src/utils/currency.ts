const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const inputFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const SHORT_MONTH_NAMES_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatBRL(value: number): string {
  return brlFormatter.format(Number.isFinite(value) ? value : 0);
}

export function formatInputCurrency(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '';
  return inputFormatter.format(value);
}

/**
 * Converte texto digitado em pt-BR ("1.250,50"), formato US ("1250.50") ou com "R$"
 * para número >= 0 com 2 casas decimais.
 */
export function parseBRL(raw: string | number): number {
  if (typeof raw === 'number') {
    return raw > 0 && Number.isFinite(raw) ? roundMoney(raw) : 0;
  }

  const trimmed = raw.trim();
  if (!trimmed) return 0;

  let cleaned = trimmed.replace(/[^\d.,-]/g, '');
  if (!cleaned || cleaned === '-') return 0;

  // Ignora valores negativos no lançamento de contas
  if (cleaned.startsWith('-')) return 0;

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  if (hasComma && hasDot) {
    const lastComma = cleaned.lastIndexOf(',');
    const lastDot = cleaned.lastIndexOf('.');
    if (lastComma > lastDot) {
      // Ex: 1.250,50
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      // Ex: 1,250.50
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    // Ex: 1250,50 ou 1,500
    const parts = cleaned.split(',');
    if (parts.length > 2) {
      const decimal = parts.pop() ?? '';
      cleaned = `${parts.join('')}.${decimal}`;
    } else {
      cleaned = cleaned.replace(',', '.');
    }
  } else if (hasDot) {
    const parts = cleaned.split('.');
    if (parts.length > 2) {
      // Ex: 1.250.000
      cleaned = parts.join('');
    } else if (parts[1] && parts[1].length === 3 && Number(parts[0]) >= 1) {
      // Ex: 1.250 (milhar em pt-BR sem centavos)
      cleaned = parts.join('');
    }
  }

  const parsed = Number.parseFloat(cleaned);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return roundMoney(parsed);
}

export function getCurrentMonthKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number.parseInt(yearStr ?? '', 10);
  const month = Number.parseInt(monthStr ?? '', 10);
  if (!Number.isFinite(year) || !Number.isFinite(month)) {
    return getCurrentMonthKey();
  }
  const date = new Date(year, month - 1 + delta, 1);
  return getCurrentMonthKey(date);
}

export function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number.parseInt(yearStr ?? '', 10);
  const monthIndex = Number.parseInt(monthStr ?? '', 10) - 1;
  const monthName = MONTH_NAMES_PT[monthIndex] ?? monthStr;
  return `${monthName} ${year}`;
}

export function formatShortMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = (yearStr ?? '').slice(-2);
  const monthIndex = Number.parseInt(monthStr ?? '', 10) - 1;
  const monthName = SHORT_MONTH_NAMES_PT[monthIndex] ?? monthStr;
  return `${monthName}/${year}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateBR(isoDate?: string): string {
  if (!isoDate) return '';
  const dateOnly = isoDate.slice(0, 10);
  const parts = dateOnly.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}
