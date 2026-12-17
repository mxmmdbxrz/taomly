import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Logo } from '../../ui/Logo';
import { colors, fonts, radius, space } from '../../ui/theme';

/**
 * Sign-in screen body: a plum block on top (logo, tagline, decorative rings)
 * and a white rounded sheet overlapping it, which holds the form.
 */
export function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <View style={styles.fill}>
      <View style={styles.hero}>
        <View style={[styles.ring, styles.ring1]} />
        <View style={[styles.ring, styles.ring2]} />
        <View style={[styles.ring, styles.ring3]} />
        <Logo size={44} light />
        <Text style={styles.tagline}>{t('auth.brand_tagline')}</Text>
      </View>
      <View style={styles.sheet}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flexGrow: 1, backgroundColor: colors.surface },
  hero: {
    backgroundColor: colors.primary,
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
    paddingBottom: space.xxl + radius.xl,
    gap: space.md,
    overflow: 'hidden',
  },
  ring: { position: 'absolute', borderWidth: 2, borderColor: colors.accent, opacity: 0.4 },
  ring1: { width: 140, height: 140, borderRadius: 70, right: -30, top: -20 },
  ring2: { width: 200, height: 200, borderRadius: 100, right: -60, top: -50 },
  ring3: { width: 260, height: 260, borderRadius: 130, right: -90, top: -80 },
  tagline: { fontFamily: fonts.serif, fontSize: 34, lineHeight: 40, color: colors.accent, maxWidth: '80%' },
  sheet: {
    flexGrow: 1,
    marginTop: -radius.xl,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: colors.surface,
    padding: space.xl,
    gap: space.lg,
  },
});
