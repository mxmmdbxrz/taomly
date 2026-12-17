import { formatSom } from '@qo/shared';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../../../features/auth/AuthProvider';
import { useMyCook } from '../../../features/cook/api';
import { KitchenStatus } from '../../../features/cook/KitchenStatus';
import {
  activeBatches,
  type Batch,
  type DishWithBatches,
  useArchiveDish,
  useMyDishes,
  useUpdateBatch,
} from '../../../features/dishes/api';
import { handleError, tKey } from '../../../lib/errors';
import { formatWhen } from '../../../lib/format';
import { currentLocale } from '../../../lib/i18n';
import { Banner } from '../../../ui/Banner';
import { Button } from '../../../ui/Button';
import { ListPhoto } from '../../../ui/ListPhoto';
import { EmptyState, ErrorState, LoadingState } from '../../../ui/StateViews';
import { Stepper } from '../../../ui/Stepper';
import { colors, font, fonts, radius, space } from '../../../ui/theme';

export default function CookMenuScreen() {
  const { t } = useTranslation();
  const { userId } = useAuth();
  const cook = useMyCook(userId).data;
  const dishes = useMyDishes(userId);
  const updateBatch = useUpdateBatch(userId);
  const archive = useArchiveDish(userId);
  const approved = cook?.status === 'approved';

  const showError = (e: unknown, context: string) => Alert.alert('', tKey(t, handleError(e, context)));

  const header = (
    <View style={styles.header}>
      <KitchenStatus userId={userId} showOpen={false} onMenu />
      <Button title={`+ ${t('menu.new_dish')}`} size="lg" onPress={() => router.push('/cook/dish/new')} />
    </View>
  );

  if (dishes.isPending) return <LoadingState />;
  if (dishes.isError) return <ErrorState error={dishes.error} onRetry={() => void dishes.refetch()} />;

  const confirmClose = (batch: Batch) =>
    Alert.alert(t('menu.close_sales'), t('menu.close_confirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('menu.close_sales'),
        style: 'destructive',
        onPress: () =>
          updateBatch.mutate({ id: batch.id, changes: { status: 'closed' } }, { onError: (e) => showError(e, 'close_batch') }),
      },
    ]);

  const confirmArchive = (dish: DishWithBatches) =>
    Alert.alert(t('menu.archive'), t('menu.archive_confirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('menu.archive'),
        style: 'destructive',
        onPress: () => archive.mutate(dish.id, { onError: (e) => showError(e, 'archive_dish') }),
      },
    ]);

  return (
    <FlatList
      style={styles.list}
      contentContainerStyle={styles.content}
      data={dishes.data}
      keyExtractor={(d) => d.id}
      ListHeaderComponent={header}
      ListEmptyComponent={<EmptyState title={t('menu.empty_title')} body={t('menu.empty_body')} />}
      onRefresh={() => void dishes.refetch()}
      refreshing={dishes.isRefetching}
      renderItem={({ item: dish }) => {
        const active = activeBatches(dish);
        const photo = dish.dish_photos[0];
        return (
          <Pressable
            style={styles.card}
            onLongPress={() => confirmArchive(dish)}
            accessibilityHint={t('menu.archive')}
            accessibilityActions={[{ name: 'archive', label: t('menu.archive') }]}
            onAccessibilityAction={() => confirmArchive(dish)}
          >
            <View style={styles.cardTop}>
              {photo ? (
                <ListPhoto bucket="dish-photos" path={photo.storage_path} style={styles.photo} />
              ) : (
                <View style={[styles.photo, styles.photoEmpty]} />
              )}
              <View style={styles.cardText}>
                <Text style={styles.name}>{dish.name}</Text>
                <Text style={styles.price}>
                  {formatSom(dish.price, currentLocale())}
                  {dish.portion_label ? ` · ${dish.portion_label}` : ''}
                </Text>
              </View>
            </View>

            {active.map((b) => {
              const sold = b.portions_total - b.portions_left;
              return (
                <View key={b.id} style={styles.batch}>
                  <Text style={styles.batchWhen}>{t('menu.ready_at', { when: formatWhen(t, b.ready_at) })}</Text>
                  <Text style={styles.batchMeta}>
                    {t('menu.order_until', { when: formatWhen(t, b.order_deadline) })} ·{' '}
                    {t('menu.portions_left', { left: b.portions_left, total: b.portions_total })}
                  </Text>
                  <View style={styles.batchActions}>
                    <Stepper
                      value={b.portions_total}
                      min={Math.max(1, sold)}
                      onChange={(portions_total) =>
                        updateBatch.mutate(
                          { id: b.id, changes: { portions_total } },
                          { onError: (e) => showError(e, 'change_portions') },
                        )
                      }
                      decreaseLabel={t('menu.remove_portion')}
                      increaseLabel={t('menu.add_portion')}
                      disabled={updateBatch.isPending}
                    />
                  </View>
                  <Button title={t('menu.close_sales')} variant="ghost" onPress={() => confirmClose(b)} />
                </View>
              );
            })}

            {active.length === 0 ? (
              <View style={styles.batch}>
                <Text style={styles.batchMeta}>{t('menu.not_on_sale')}</Text>
                {approved ? (
                  <Button
                    title={t('menu.sell_again')}
                    variant="secondary"
                    size="lg"
                    onPress={() => router.push({ pathname: '/cook/dish/[id]/sell', params: { id: dish.id } })}
                  />
                ) : (
                  <Text style={styles.batchMeta}>{t('menu.pending_note')}</Text>
                )}
              </View>
            ) : null}
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.lg, gap: space.lg },
  header: { gap: space.lg },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: space.md,
    gap: space.md,
  },
  cardTop: { flexDirection: 'row', gap: space.md },
  photo: { width: 88, height: 88, borderRadius: radius.md },
  photoEmpty: { backgroundColor: colors.border },
  cardText: { flex: 1, gap: space.xs, justifyContent: 'center' },
  name: { fontSize: font.lg, fontFamily: fonts.bold, color: colors.text },
  price: { fontFamily: fonts.regular, fontSize: font.md, color: colors.textMuted },
  batch: {
    gap: space.sm,
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  batchWhen: { fontSize: font.md, fontFamily: fonts.bold, color: colors.success },
  batchMeta: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted },
  batchActions: { flexDirection: 'row', alignItems: 'center' },
});
