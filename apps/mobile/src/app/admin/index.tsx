import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';

import { useCookApplications, useOpenDisputes, useOpenReports } from '../../features/admin/api';
import { ListItem } from '../../ui/ListItem';
import { colors } from '../../ui/theme';

/** Admin home: cook applications, reports and order problems, with what's waiting. */
export default function AdminHomeScreen() {
  const { t } = useTranslation();
  const pending = useCookApplications('pending');
  const reports = useOpenReports();
  const disputes = useOpenDisputes();
  const count = (n: number | undefined) => (n ? String(n) : undefined);

  return (
    <ScrollView style={styles.root}>
      <ListItem
        icon="person-add-outline"
        title={t('admin.tab_cooks')}
        badge={count(pending.data?.length)}
        onPress={() => router.push('/admin/cooks')}
      />
      <ListItem
        icon="flag-outline"
        title={t('admin.tab_reports')}
        badge={count(reports.data?.length)}
        onPress={() => router.push('/admin/reports')}
      />
      <ListItem
        icon="alert-circle-outline"
        title={t('admin.tab_disputes')}
        badge={count(disputes.data?.length)}
        onPress={() => router.push('/admin/disputes')}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
});
