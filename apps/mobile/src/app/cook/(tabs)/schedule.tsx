import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { useAuth } from '../../../features/auth/AuthProvider';
import { useMyCook } from '../../../features/cook/api';
import {
  type ScheduleEntry,
  useDeleteScheduleEntry,
  usePublishSchedule,
  useSchedule,
  useUpdateScheduleEntry,
} from '../../../features/schedule/api';
import { handleError, tKey } from '../../../lib/errors';
import { Button } from '../../../ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../../../ui/StateViews';
import { colors, font, fonts, radius, space } from '../../../ui/theme';

export default function CookScheduleScreen() {
  const { t } = useTranslation();
  const { userId } = useAuth();
  const cook = useMyCook(userId).data;
  const schedule = useSchedule(userId);
  const update = useUpdateScheduleEntry(userId);
  const remove = useDeleteScheduleEntry(userId);
  const publish = usePublishSchedule(userId);
  const approved = cook?.status === 'approved';

  const showError = (e: unknown, context: string) => Alert.alert('', tKey(t, handleError(e, context)));

  if (schedule.isPending) return <LoadingState />;
  if (schedule.isError) return <ErrorState error={schedule.error} onRetry={() => void schedule.refetch()} />;

  const onPublish = () =>
    publish.mutate(undefined, {
      onSuccess: (count) => Alert.alert('', t('schedule.published', { count })),
      onError: (e) => showError(e, 'publish_schedule'),
    });

  const confirmDelete = (entry: ScheduleEntry) =>
    Alert.alert(t('schedule.delete_confirm'), entry.dishes?.name ?? '', [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => remove.mutate(entry.id, { onError: (e) => showError(e, 'delete_schedule') }),
      },
    ]);

  return (
    <FlatList
      style={styles.list}
      contentContainerStyle={styles.content}
      data={schedule.data}
      keyExtractor={(e) => e.id}
      onRefresh={() => void schedule.refetch()}
      refreshing={schedule.isRefetching}
      ListHeaderComponent={
        <View style={styles.header}>
          <Button title={`+ ${t('schedule.add')}`} size="lg" onPress={() => router.push('/cook/schedule/new')} />
          <Text style={styles.note}>{t('schedule.auto_note')}</Text>
        </View>
      }
      ListEmptyComponent={<EmptyState title={t('schedule.empty_title')} body={t('schedule.empty_body')} />}
      ListFooterComponent={
        approved && (schedule.data?.length ?? 0) > 0 ? (
          <Button title={t('schedule.publish')} variant="secondary" size="lg" onPress={onPublish} loading={publish.isPending} />
        ) : undefined
      }
      renderItem={({ item }) => (
        <Pressable
          style={styles.card}
          onLongPress={() => confirmDelete(item)}
          accessibilityHint={t('common.delete')}
          accessibilityActions={[{ name: 'delete', label: t('common.delete') }]}
          onAccessibilityAction={() => confirmDelete(item)}
        >
          <View style={styles.cardText}>
            <Text style={styles.day}>{tKey(t, `weekday.${item.weekday}`)}</Text>
            <Text style={styles.dish}>{item.dishes?.name}</Text>
            <Text style={styles.meta}>
              {t('schedule.entry_summary', {
                time: item.ready_time.slice(0, 5),
                portions: item.portions,
                hours: item.cutoff_hours,
              })}
            </Text>
          </View>
          <Switch
            value={item.is_active}
            onValueChange={(is_active) =>
              update.mutate({ id: item.id, is_active }, { onError: (e) => showError(e, 'toggle_schedule') })
            }
            accessibilityLabel={item.dishes?.name ?? ''}
            trackColor={{ true: colors.primary, false: colors.border }}
          />
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, gap: space.md },
  header: { gap: space.sm, marginBottom: space.sm },
  note: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: space.lg,
  },
  cardText: { flex: 1, gap: 2 },
  day: { fontSize: font.sm, fontFamily: fonts.bold, color: colors.primary, textTransform: 'uppercase' },
  dish: { fontSize: font.lg, fontFamily: fonts.bold, color: colors.text },
  meta: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted },
});
