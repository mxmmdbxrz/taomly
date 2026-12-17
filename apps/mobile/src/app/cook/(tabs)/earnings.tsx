import { formatSom } from '@qo/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../../../features/auth/AuthProvider';
import { type Earnings, useEarnings } from '../../../features/orders/api';
import { currentLocale } from '../../../lib/i18n';
import { Chip, ChipRow } from '../../../ui/Chip';
import { ErrorState, LoadingState } from '../../../ui/StateViews';
import { colors, font, fonts, radius, space } from '../../../ui/theme';

type Period = 'today' | 'week' | 'month';

/** Sales, the platform's commission (shown openly), the cook's earnings, and the balance. */
export default function EarningsScreen() {
  const { t } = useTranslation();
  const locale = currentLocale();
  const { userId } = useAuth();
  const earnings = useEarnings(userId);
  const [period, setPeriod] = useState<Period>('today');

  if (earnings.isPending) return <LoadingState />;
  if (earnings.isError) return <ErrorState error={earnings.error} onRetry={() => void earnings.refetch()} />;

  const e: Earnings = earnings.data;
  const p = e[period];
  const percent = e.commission_bps / 100;
  const som = (n: number) => formatSom(n, locale);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <ChipRow>
        {(['today', 'week', 'month'] as const).map((k) => (
          <Chip key={k} size="lg" label={t(`earnings.${k}`)} selected={period === k} onPress={() => setPeriod(k)} />
        ))}
      </ChipRow>

      <View style={styles.card}>
        <Text style={styles.muted}>{t('earnings.orders', { count: p.orders })}</Text>
        <View style={styles.row}>
          <Text style={styles.label}>{t('earnings.sales')}</Text>
          <Text style={styles.value}>{som(p.sales)}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>{t('earnings.commission', { percent })}</Text>
          <Text style={styles.value}>− {som(p.commission)}</Text>
        </View>
        <View style={[styles.row, styles.divider]}>
          <Text style={styles.big}>{t('earnings.earnings')}</Text>
          <Text style={[styles.big, styles.green]}>{som(p.earnings)}</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.big}>{t('earnings.balance')}</Text>
        <Text style={[styles.balance, e.balance < 0 ? styles.red : styles.green]}>
          {e.balance < 0
            ? t('earnings.balance_owe', { amount: som(-e.balance) })
            : e.balance > 0
              ? t('earnings.balance_due', { amount: som(e.balance) })
              : t('earnings.balance_zero')}
        </Text>
        <Text style={styles.muted}>{t('earnings.how_it_works', { percent })}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, gap: space.lg },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: space.md },
  label: { fontFamily: fonts.regular, fontSize: font.md, color: colors.text },
  value: { fontFamily: fonts.regular, fontSize: font.md, color: colors.text },
  big: { fontSize: font.lg, fontFamily: fonts.bold, color: colors.text },
  balance: { fontSize: font.xl, fontFamily: fonts.bold },
  green: { color: colors.success },
  red: { color: colors.danger },
  muted: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted, lineHeight: 20 },
});
