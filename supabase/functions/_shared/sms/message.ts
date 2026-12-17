/**
 * The OTP text. Plain ASCII on purpose: SMS with only basic Latin characters
 * fit 160 chars per part; one Cyrillic or ‘ character switches the whole SMS
 * to 70-char Unicode parts, which costs more.
 * This exact text must be approved as a template in the Eskiz cabinet.
 */
export function buildOtpMessage(code: string): string {
  return `Taomly: tasdiqlash kodi ${code}. Kodni hech kimga bermang.`;
}

/** Only Uzbek mobile numbers. Blocks paying for SMS to premium foreign numbers. */
export function isAllowedPhone(phone: string): boolean {
  return /^\+?998[1-9]\d{8}$/.test(phone);
}

/** SHA-256 hex of the normalized number, so the quota table never stores phones. */
export async function hashPhone(phone: string): Promise<string> {
  const normalized = phone.replace(/^\+/, '');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalized));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
