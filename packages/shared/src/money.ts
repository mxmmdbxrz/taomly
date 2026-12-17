/**
 * Money is always an integer number of so'm. Prices and totals are computed
 * in the database (see supabase/migrations); this file only formats them.
 */

export type Locale = 'uz' | 'ru' | 'en';

const CURRENCY_LABEL: Record<Locale, string> = {
  uz: 'so‘m', // official Uzbek Latin uses ‘ (U+2018) in o‘ and g‘
  ru: 'сум',
  en: 'UZS',
};

// Non-breaking space keeps "45 000 so'm" on one line.
const NBSP = '\u00A0';

function groupThousands(n: number, separator: string): string {
  return Math.abs(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, separator);
}

/**
 * 650 -> "650 m", 1234 -> "1,2 km" (uz/ru) / "1.2 km" (en), 12345 -> "12 km".
 */
export function formatDistance(meters: number, locale: Locale = 'uz'): string {
  const unitM = locale === 'ru' ? 'м' : 'm';
  const unitKm = locale === 'ru' ? 'км' : 'km';
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)}${NBSP}${unitM}`;
  const km = meters / 1000;
  const text = km < 10 ? km.toFixed(1) : String(Math.round(km));
  return `${locale === 'en' ? text : text.replace('.', ',')}${NBSP}${unitKm}`;
}

/**
 * formatSom(45000, 'uz') -> "45 000 so‘m"
 * formatSom(45000, 'en') -> "45,000 UZS"
 *
 * We don't rely on Intl here because device support for the "uz" locale varies.
 */
export function formatSom(amount: number, locale: Locale = 'uz'): string {
  if (!Number.isInteger(amount)) {
    throw new Error(`formatSom expects an integer amount of so'm, got ${amount}`);
  }
  const sign = amount < 0 ? '-' : '';
  const grouped = groupThousands(amount, locale === 'en' ? ',' : NBSP);
  return `${sign}${grouped}${NBSP}${CURRENCY_LABEL[locale]}`;
}
