import { formatSom } from '@qo/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';

import { type OpenDispute, useOpenDisputes, useResolveDispute } from '../../features/admin/api';
import { statusLabel } from '../../features/orders/labels';
import { handleError, tKey } from '../../lib/errors';
import { formatWhen } from '../../lib/format';
import { currentLocale } from '../../lib/i18n';
import { Button } from '../../ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../../ui/StateViews';
import { TextField } from '../../ui/TextField';
import { colors, font, fonts, radius, shadow, space } from '../../ui/theme';

/** Order problems opened by buyers or cooks. The admin calls both sides, then writes the decision. */
export default function AdminDisputesScreen() {
  const { t } = useTranslation();
  const disputes = useOpenDisputes();

  if (disputes.isPending) return <LoadingState />;
  if (disputes.isError) return <ErrorState error={disputes.error} onRetry={() => void disputes.refetch()} />;

  return (
    <FlatList
      style={styles.root}
      contentContainerStyle={styles.content}
      data={disputes.data}
      keyExtractor={(d) => d.id}
      onRefresh={() => void disputes.refetch()}
      refreshing={disputes.isRefetching}
      ListEmptyComponent={<EmptyState title={t('admin.disputes_empty')} />}
      renderItem={({ item }) => <DisputeCard d={item} />}
    />
  );
}

function DisputeCard({ d }: { d: OpenDispute }) {
  const { t } = useTranslation();
  const resolve = useResolveDispute();
  const [resolution, setResolution] = useState('');

  const close = (status: 'resolved_refund' | 'resolved_no_refund') =>
    resolve.mutate(
      { id: d.id, status, resolution },
      {
        onSuccess: () => Alert.alert('', t('admin.done')),
        onError: (e) => Alert.alert('', tKey(t, handleError(e, 'admin_resolve_dispute'))),
      },
    );

  const who = `${d.opened_by_name ?? ''} (${d.opened_by_cook ? t('admin.opened_by_cook') : t('admin.opened_by_buyer')})`;

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.code}>{t('orders.code', { code: d.order_code })}</Text>
        <Text style={styles.meta}>
          {statusLabel(t, d.order_status)} · {formatSom(d.order_total, currentLocale())}
        </Text>
      </View>
      <Text style={styles.meta}>
        {d.cook_name} → {d.buyer_name ?? '—'}
      </Text>
      <Text style={styles.reason}>“{d.reason}”</Text>
      <Text style={styles.meta}>
        {t('admin.opened_by', { name: who })} · {formatWhen(t, d.created_at)}
      </Text>
      <TextField
        label={t('admin.resolution_placeholder')}
        value={resolution}
        onChangeText={setResolution}
        maxLength={1000}
        multiline
      />
      <View style={styles.actions}>
        <View style={styles.action}>
          <Button
            title={t('admin.resolve_refund')}
            onPress={() => close('resolved_refund')}
            disabled={resolution.trim().length < 3}
            loading={resolve.isPending}
          />
        </View>
        <View style={styles.action}>
          <Button
            title={t('admin.resolve_no_refund')}
            variant="secondary"
            onPress={() => close('resolved_no_refund')}
            disabled={resolution.trim().length < 3 || resolve.isPending}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, gap: space.md, flexGrow: 1 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, gap: space.sm, ...shadow.card },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  code: { fontSize: font.lg, fontFamily: fonts.bold, color: colors.text },
  reason: { fontSize: font.md, fontFamily: fonts.regular, color: colors.text, lineHeight: 22 },
  meta: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.textMuted },
  actions: { flexDirection: 'row', gap: space.sm },
  action: { flex: 1 },
});
