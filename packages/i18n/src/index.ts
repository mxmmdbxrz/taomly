import en from '../locales/en.json';
import ru from '../locales/ru.json';
import uz from '../locales/uz.json';

/**
 * All user-facing text lives in ../locales/*.json.
 * uz.json is the source of truth: every key must exist in ru.json and en.json
 * (enforced by src/locales.test.ts).
 */

export const SUPPORTED_LOCALES = ['uz', 'ru', 'en'] as const;
export type AppLocale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: AppLocale = 'uz';

export const resources = {
  uz: { translation: uz },
  ru: { translation: ru },
  en: { translation: en },
} as const;

/** The shape of a translation file, used for type-safe keys in the apps. */
export type TranslationResource = typeof uz;

export function isSupportedLocale(value: string | null | undefined): value is AppLocale {
  return !!value && (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

/** Picks our locale from a device language code like "ru-RU" or "uz-Latn-UZ". */
export function pickLocale(deviceLanguageCodes: readonly (string | null | undefined)[]): AppLocale {
  for (const code of deviceLanguageCodes) {
    const base = code?.toLowerCase().split(/[-_]/)[0];
    if (isSupportedLocale(base)) return base;
  }
  return DEFAULT_LOCALE;
}
