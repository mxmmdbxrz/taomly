import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useAuth } from '../../features/auth/AuthProvider';
import { useAmIAdmin } from '../../features/cook/api';
import { EmptyState, LoadingState } from '../../ui/StateViews';
import { colors, fonts } from '../../ui/theme';

/** Admin tools. The database refuses non-admins anyway; this just hides the screens. */
export default function AdminLayout() {
  const { t } = useTranslation();
  const { userId } = useAuth();
  const admin = useAmIAdmin(userId);
  if (admin.isPending) return <LoadingState />;
  if (!admin.data) return <EmptyState title={t('errors.forbidden')} />;
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fonts.semibold },
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Admin' }} />
      <Stack.Screen name="cooks" options={{ title: t('admin.title') }} />
      <Stack.Screen name="cook/[id]" options={{ title: t('admin.title') }} />
      <Stack.Screen name="reports" options={{ title: t('admin.tab_reports') }} />
      <Stack.Screen name="disputes" options={{ title: t('admin.tab_disputes') }} />
    </Stack>
  );
}
