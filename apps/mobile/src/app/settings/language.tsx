import { type AppLocale, SUPPORTED_LOCALES } from '@qo/i18n';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../../features/auth/AuthProvider';
import { useUpdateProfile } from '../../features/profile/api';
import { track } from '../../lib/analytics';
import { handleError, tKey } from '../../lib/errors';
import { currentLocale, setAppLocale } from '../../lib/i18n';
import { colors, font, fonts, space, touch } from '../../ui/theme';

export default function LanguageScreen() {
  const { t } = useTranslation();
  const { userId } = useAuth();
  const update = useUpdateProfile(userId);
  const [error, setError] = useState<string | null>(null);
  const selected = currentLocale();

  const choose = async (locale: AppLocale) => {
    setError(null);
    await setAppLocale(locale);
    track('language_changed', { locale });
    if (userId) {
      // Save on the account too, so push notifications and other phones use it.
      try {
        await update.mutateAsync({ locale });
      } catch (e) {
        setError(handleError(e, 'save_locale'));
      }
    }
  };

  return (
    <View style={styles.root} accessibilityRole="radiogroup">
      {SUPPORTED_LOCALES.map((locale) => {
        const isSelected = locale === selected;
        return (
          <Pressable
            key={locale}
            onPress={() => void choose(locale)}
            accessibilityRole="radio"
            accessibilityState={{ checked: isSelected }}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <Text style={[styles.text, isSelected && styles.selected]}>{t(`language.${locale}`)}</Text>
            {isSelected ? <Ionicons name="checkmark" size={22} color={colors.primary} /> : null}
          </Pressable>
        );
      })}
      {error ? <Text style={styles.error}>{tKey(t, error)}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, paddingTop: space.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: touch.big,
    paddingHorizontal: space.lg,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  pressed: { backgroundColor: colors.primarySoft },
  text: { fontFamily: fonts.regular, fontSize: font.lg, color: colors.text },
  selected: { fontFamily: fonts.bold, color: colors.primary },
  error: { fontFamily: fonts.regular, color: colors.danger, fontSize: font.sm, padding: space.lg },
});
