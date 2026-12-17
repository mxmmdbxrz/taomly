import AsyncStorage from '@react-native-async-storage/async-storage';
import { type AppLocale, DEFAULT_LOCALE, isSupportedLocale, pickLocale, resources } from '@qo/i18n';
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

/**
 * Language rules:
 *   1. a signed-in user's profile.locale wins (applied by AuthProvider)
 *   2. otherwise the language last chosen on this phone
 *   3. otherwise the phone's language, if we support it
 *   4. otherwise Uzbek
 */

const STORAGE_KEY = 'app.locale';

void i18n.use(initReactI18next).init({
  resources,
  lng: pickLocale(getLocales().map((l) => l.languageTag)),
  fallbackLng: DEFAULT_LOCALE,
  interpolation: { escapeValue: false }, // React already escapes
  returnNull: false,
});

export async function loadSavedLocale(): Promise<void> {
  try {
    const saved = await AsyncStorage.getItem(STORAGE_KEY);
    if (isSupportedLocale(saved) && saved !== i18n.language) {
      await i18n.changeLanguage(saved);
    }
  } catch {
    // Storage can fail on a broken install; the device language is a fine fallback.
  }
}

export async function setAppLocale(locale: AppLocale): Promise<void> {
  await i18n.changeLanguage(locale);
  try {
    await AsyncStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // Not critical: the choice still applies for this session.
  }
}

export function currentLocale(): AppLocale {
  return isSupportedLocale(i18n.language) ? i18n.language : DEFAULT_LOCALE;
}

export default i18n;
