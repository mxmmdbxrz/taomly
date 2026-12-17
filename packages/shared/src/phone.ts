/**
 * Uzbek phone numbers: +998 followed by 9 digits (2-digit operator code + 7 digits).
 * We store and send numbers in E.164 form: "+998901234567".
 *
 * We deliberately don't validate operator codes: new codes appear (e.g. 20, 77)
 * and a strict list would lock real users out.
 */

const COUNTRY_CODE = '998';
const LOCAL_LENGTH = 9;

/** Turns user input like "90 123-45-67" or "+998 (90) 123 45 67" into "+998901234567", or null if invalid. */
export function normalizeUzPhone(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  let local: string;
  if (digits.length === LOCAL_LENGTH) {
    local = digits;
  } else if (digits.length === COUNTRY_CODE.length + LOCAL_LENGTH && digits.startsWith(COUNTRY_CODE)) {
    local = digits.slice(COUNTRY_CODE.length);
  } else {
    return null;
  }
  if (local.startsWith('0')) return null;
  return `+${COUNTRY_CODE}${local}`;
}

export function isUzPhone(e164: string): boolean {
  return /^\+998[1-9]\d{8}$/.test(e164);
}

/** "+998901234567" -> "+998 90 123 45 67" (for display only). */
export function formatUzPhone(e164: string): string {
  if (!isUzPhone(e164)) return e164;
  const d = e164.slice(4);
  return `+998 ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 7)} ${d.slice(7, 9)}`;
}

/** Formats partial input while typing the 9 local digits: "9012345" -> "90 123 45". */
export function formatLocalDigitsAsTyped(digits: string): string {
  const d = digits.replace(/\D/g, '').slice(0, LOCAL_LENGTH);
  const parts = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean);
  return parts.join(' ');
}
