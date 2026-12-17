import { useTranslation } from 'react-i18next';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';

import { type OpenReport, type ReportAction, useOpenReports, useResolveReport } from '../../features/admin/api';
import { handleError, tKey } from '../../lib/errors';
import { formatWhen } from '../../lib/format';
import { Button } from '../../ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../../ui/StateViews';
import { colors, font, fonts, radius, shadow, space } from '../../ui/theme';

/** Reported reviews, messages, dishes and people. Oldest first. */
export default function AdminReportsScreen() {
  const { t } = useTranslation();
  const reports = useOpenReports();
  const resolve = useResolveReport();

  const act = (r: OpenReport, action: ReportAction) => {
    const run = () =>
      resolve.mutate(
        { id: r.id, action },
        { onError: (e) => Alert.alert('', tKey(t, handleError(e, 'admin_resolve_report'))) },
      );
    if (action === 'ban') {
      Alert.alert(t('admin.action_ban'), t('admin.ban_confirm'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('admin.action_ban'), style: 'destructive', onPress: run },
      ]);
    } else {
      run();
    }
  };

  if (reports.isPending) return <LoadingState />;
  if (reports.isError) return <ErrorState error={reports.error} onRetry={() => void reports.refetch()} />;

  return (
    <FlatList
      style={styles.root}
      contentContainerStyle={styles.content}
      data={reports.data}
      keyExtractor={(r) => r.id}
      onRefresh={() => void reports.refetch()}
      refreshing={reports.isRefetching}
      ListEmptyComponent={<EmptyState title={t('admin.reports_empty')} />}
      renderItem={({ item: r }) => (
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.type}>{tKey(t, `admin.target_${r.target_type}`)}</Text>
            <Text style={styles.reason}>{tKey(t, `report.reason_${r.reason}`)}</Text>
            {r.is_hidden ? <Text style={styles.hidden}>{t('admin.hidden')}</Text> : null}
          </View>
          <Text style={styles.preview}>{r.preview ?? '—'}</Text>
          {r.details ? <Text style={styles.meta}>“{r.details}”</Text> : null}
          <Text style={styles.meta}>
            {[r.owner_name && t('admin.author', { name: r.owner_name }), t('admin.reported_times', { n: r.report_count }), formatWhen(t, r.created_at)]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          <View style={styles.actions}>
            <View style={styles.action}>
              <Button title={t('admin.action_dismiss')} variant="secondary" onPress={() => act(r, 'dismiss')} disabled={resolve.isPending} />
            </View>
            {r.target_type !== 'user' ? (
              <View style={styles.action}>
                <Button title={t('admin.action_hide')} variant="soft" onPress={() => act(r, 'hide')} disabled={resolve.isPending} />
              </View>
            ) : null}
            <View style={styles.action}>
              <Button title={t('admin.action_ban')} variant="danger" onPress={() => act(r, 'ban')} disabled={resolve.isPending} />
            </View>
          </View>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, gap: space.md, flexGrow: 1 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, gap: space.sm, ...shadow.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  type: { fontSize: font.sm, fontFamily: fonts.bold, color: colors.primary, textTransform: 'uppercase' },
  reason: { fontSize: font.sm, fontFamily: fonts.medium, color: colors.text },
  hidden: {
    fontSize: 12,
    fontFamily: fonts.semibold,
    color: colors.warning,
    backgroundColor: colors.warningSoft,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  preview: { fontSize: font.md, fontFamily: fonts.regular, color: colors.text, lineHeight: 22 },
  meta: { fontSize: font.sm, fontFamily: fonts.regular, color: colors.textMuted },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.xs },
  action: { flex: 1 },
});
