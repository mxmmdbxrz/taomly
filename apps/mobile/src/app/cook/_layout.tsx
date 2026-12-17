import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useAuth } from '../../features/auth/AuthProvider';
import { isOnboardingComplete, useMyCook } from '../../features/cook/api';
import { ErrorState, LoadingState } from '../../ui/StateViews';
import { colors, fonts } from '../../ui/theme';

/**
 * Cook area. Until the application, a kitchen photo and an ID document are in,
 * every cook screen redirects to the step-by-step onboarding.
 */
export default function CookLayout() {
  const { t } = useTranslation();
  const { userId } = useAuth();
  const cook = useMyCook(userId);

  if (cook.isPending) return <LoadingState />;
  if (cook.isError) return <ErrorState error={cook.error} onRetry={() => void cook.refetch()} />;

  const complete = isOnboardingComplete(cook.data);

  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.text,
        headerBackTitle: t('common.back'),
        headerTitleStyle: { fontFamily: fonts.semibold },
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Protected guard={complete} redirectTo="/cook/onboarding">
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="dish/new" options={{ title: t('dish.new_title') }} />
        <Stack.Screen name="dish/[id]/sell" options={{ title: t('dish.sell_title') }} />
        <Stack.Screen name="schedule/new" options={{ title: t('schedule.new_title') }} />
      </Stack.Protected>
      <Stack.Screen name="onboarding" options={{ title: t('onboarding.title') }} />
    </Stack>
  );
}
