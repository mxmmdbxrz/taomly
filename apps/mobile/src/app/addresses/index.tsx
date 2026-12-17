import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet } from 'react-native';

import { addressLabel } from '../../features/addresses/labels';
import { useAddresses } from '../../features/addresses/api';
import { useAuth } from '../../features/auth/AuthProvider';
import { Button } from '../../ui/Button';
import { ListItem } from '../../ui/ListItem';
import { Screen } from '../../ui/Screen';
import { EmptyState, ErrorState, LoadingState } from '../../ui/StateViews';
import { colors } from '../../ui/theme';

export default function AddressesScreen() {
  const { t } = useTranslation();
  const { userId } = useAuth();
  const addresses = useAddresses(userId);
  const add = () => router.push('/addresses/new');

  let body;
  if (addresses.isPending) body = <LoadingState />;
  else if (addresses.isError) body = <ErrorState error={addresses.error} onRetry={() => void addresses.refetch()} />;
  else if (addresses.data.length === 0)
    body = <EmptyState title={t('addresses.empty_title')} body={t('addresses.empty_body')} />;
  else
    body = (
      <FlatList
        style={styles.list}
        data={addresses.data}
        keyExtractor={(a) => a.id}
        onRefresh={() => void addresses.refetch()}
        refreshing={addresses.isRefetching}
        renderItem={({ item }) => (
          <ListItem
            icon="location-outline"
            title={addressLabel(t, item.label)}
            subtitle={[item.address_line, item.landmark].filter(Boolean).join(' · ')}
            badge={item.is_default ? t('addresses.default_badge') : undefined}
            onPress={() => router.push({ pathname: '/addresses/[id]', params: { id: item.id } })}
          />
        )}
      />
    );

  return (
    <Screen padded={false} footer={<Button title={t('addresses.add')} onPress={add} size="lg" />}>
      {body}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: colors.bg },
});
