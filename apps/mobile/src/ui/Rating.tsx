import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { colors, font, fonts } from './theme';

/** "★ 4.8 (64) ✓" or "New cook" when there are no ratings yet. */
export function Rating({ rating, count, verified }: { rating: number; count: number; verified?: boolean }) {
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      {count > 0 ? (
        <>
          <Ionicons name="star" size={14} color={colors.star} />
          <Text style={styles.text}>
            {Number(rating).toFixed(1)} ({count})
          </Text>
        </>
      ) : (
        <Text style={styles.text}>{t('kitchen.new_cook')}</Text>
      )}
      {verified ? (
        <View style={styles.row} accessibilityLabel={t('onboarding.verified')}>
          <Ionicons name="checkmark-circle" size={14} color={colors.success} />
          <Text style={[styles.text, styles.verified]}>{t('onboarding.verified')}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  text: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted },
  verified: { color: colors.success, fontFamily: fonts.semibold },
});
