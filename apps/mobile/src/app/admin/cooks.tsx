import type { Enums } from '@qo/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, View } from 'react-native';

import { useCookApplications } from '../../features/admin/api';
import { formatWhen } from '../../lib/format';
import { Chip, ChipRow } from '../../ui/Chip';
import { ListItem } from '../../ui/ListItem';
import { EmptyState, ErrorState, LoadingState } from '../../ui/StateViews';
import { colors, space } from '../../ui/theme';

const TABS: Enums<'cook_status'>[] = ['pending', 'approved', 'rejected'];

export default function AdminCooksScreen() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<Enums<'cook_status'>>('pending');
  const list = useCookApplications(status);

  return (
    <View style={styles.root}>
      <View style={styles.tabs}>
        <ChipRow>
          {TABS.map((s) => (
            <Chip key={s} label={t(`admin.${s}` as 'admin.pending')} selected={status === s} onPress={() => setStatus(s)} />
          ))}
        </ChipRow>
      </View>
      {list.isPending ? (
        <LoadingState />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : (
        <FlatList
          data={list.data}
          keyExtractor={(c) => c.id}
          onRefresh={() => void list.refetch()}
          refreshing={list.isRefetching}
          ListEmptyComponent={<EmptyState title={t('admin.empty')} />}
          renderItem={({ item }) => (
            <ListItem
              icon="person-outline"
              title={item.display_name}
              subtitle={`${item.profiles?.full_name ?? ''} · ${formatWhen(t, item.created_at)}`}
              onPress={() => router.push({ pathname: '/admin/cook/[id]', params: { id: item.id } })}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  tabs: { padding: space.lg },
});
