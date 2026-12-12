export const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function getCurrentYearMonth(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function isValidYearMonth(ym: string): boolean {
  if (!/^\d{4}-\d{2}$/.test(ym)) return false;
  const month = Number(ym.slice(5, 7));
  return month >= 1 && month <= 12;
}

export function formatYearMonthIndo(ym: string): string {
  if (!isValidYearMonth(ym)) return ym;
  const year = ym.slice(0, 4);
  const monthIdx = Number(ym.slice(5, 7)) - 1;
  return `${MONTHS_ID[monthIdx]} ${year}`;
}

export function parseBergabungToYearMonth(
  bergabung?: string | null,
  fallbackYm?: string
): string {
  const currentYm = fallbackYm && isValidYearMonth(fallbackYm)
    ? fallbackYm
    : getCurrentYearMonth();
  const raw = (bergabung || '').trim();
  if (!raw || raw === '-') return currentYm;

  if (isValidYearMonth(raw)) {
    return raw > currentYm ? currentYm : raw;
  }

  const parts = raw.split(/\s+/);
  if (parts.length >= 2) {
    const monthName = parts[0].toLowerCase();
    const yearStr = parts[parts.length - 1];
    const monthIdx = MONTHS_ID.findIndex((m) => m.toLowerCase() === monthName);
    if (monthIdx !== -1 && /^\d{4}$/.test(yearStr)) {
      const ym = `${yearStr}-${String(monthIdx + 1).padStart(2, '0')}`;
      return ym > currentYm ? currentYm : ym;
    }
  }

  return currentYm;
}

function addMonths(ym: string, delta: number): string {
  const year = Number(ym.slice(0, 4));
  const month = Number(ym.slice(5, 7)) - 1;
  const dt = new Date(year, month + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function listMonthsRange(startYm: string, endYm: string): string[] {
  if (!isValidYearMonth(startYm) || !isValidYearMonth(endYm) || startYm > endYm) {
    return [];
  }
  const result: string[] = [];
  let cursor = startYm;
  let guard = 0;
  while (cursor <= endYm && guard < 120) {
    result.push(cursor);
    cursor = addMonths(cursor, 1);
    guard++;
  }
  return result;
}

export function listUpcomingMonths(fromYm: string, count: number = 6): string[] {
  if (!isValidYearMonth(fromYm)) return [];
  const result: string[] = [];
  for (let i = 1; i <= count; i++) {
    result.push(addMonths(fromYm, i));
  }
  return result;
}
