import '../lib/i18n';

import { Onest_400Regular } from '@expo-google-fonts/onest/400Regular';
import { Onest_500Medium } from '@expo-google-fonts/onest/500Medium';
import { Onest_600SemiBold } from '@expo-google-fonts/onest/600SemiBold';
import { Onest_700Bold } from '@expo-google-fonts/onest/700Bold';
import { PlayfairDisplay_400Regular_Italic } from '@expo-google-fonts/playfair-display/400Regular_Italic';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { PostHogProvider } from 'posthog-react-native';
import { type ReactNode, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '../features/auth/AuthProvider';
import { BuyerLocationProvider } from '../features/location/BuyerLocation';
import { PushHandler } from '../features/push/PushHandler';
import { posthog } from '../lib/analytics';
import { errorKey } from '../lib/errors';
import { env } from '../lib/env';
import { initSentry, Sentry } from '../lib/sentry';
import { ErrorState, LoadingState } from '../ui/StateViews';
import { colors, fonts } from '../ui/theme';

initSentry();

// Keep the launch screen up until fonts and the sign-in check are ready (see RootNavigator).
// The timer is a safety net: never leave people looking at the splash forever.
void SplashScreen.preventAutoHideAsync().catch(() => {});
setTimeout(() => SplashScreen.hide(), 8000);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Retry only when trying again can help (bad signal, server hiccup), not when the
      // server gave a clear answer like "sold out" or "not allowed".
      retry: (failureCount, error) => {
        const key = errorKey(error);
        return failureCount < 2 && (key === 'errors.network' || key === 'errors.generic');
      },
      staleTime: 30_000,
    },
    mutations: { retry: 0 },
  },
});

// Deep links land on a screen with "home" underneath, so Back always works.
export const unstable_settings = { anchor: '(tabs)' };

/**
 * Who can open what (Stack.Protected redirects when a guard is false):
 *   - everyone: home tab, profile tab (shows a sign-in prompt for guests), language
 *   - signed-in only: edit profile, addresses, delete account
 *   - signed-out only: phone + code screens
 *   - signed in without a name: only the "what's your name?" screen
 */
function RootNavigator() {
  const { t } = useTranslation();
  const { isBootstrapped, isSignedIn, needsName, profileError, retryProfile } = useAuth();

  useEffect(() => {
    if (isBootstrapped) SplashScreen.hide();
  }, [isBootstrapped]);

  if (!isBootstrapped) return <LoadingState />;
  if (profileError) return <ErrorState error={profileError} onRetry={retryProfile} />;

  // Sign-in screens: plum header that flows into the plum hero block.
  const plumHeader = {
    title: '',
    headerStyle: { backgroundColor: colors.primary },
    headerTintColor: colors.white,
    headerShadowVisible: false,
  };

  return (
    <>
    <PushHandler />
    <Stack
      screenOptions={{
        headerTintColor: colors.text,
        headerBackTitle: t('common.back'),
        headerTitleStyle: { fontFamily: fonts.semibold },
        headerBackTitleStyle: { fontFamily: fonts.regular },
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Protected guard={!needsName} redirectTo="/onboarding/name">
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="settings/language" options={{ title: t('language.title') }} />
        <Stack.Screen name="location" options={{ title: t('location.title'), presentation: 'modal' }} />
        <Stack.Screen name="dish/[id]" options={{ title: '' }} />
        <Stack.Screen name="kitchen/[id]" options={{ title: '' }} />
        <Stack.Screen name="cart" options={{ title: t('cart.title') }} />

        <Stack.Protected guard={isSignedIn} redirectTo="/auth/phone">
          <Stack.Screen name="profile/edit" options={{ title: t('profile.edit') }} />
          <Stack.Screen name="addresses/index" options={{ title: t('addresses.title') }} />
          <Stack.Screen name="addresses/[id]" options={{ title: t('addresses.edit_title') }} />
          <Stack.Screen name="settings/delete-account" options={{ title: t('delete_account.title') }} />
          <Stack.Screen name="checkout" options={{ title: t('checkout.title') }} />
          <Stack.Screen name="order/[id]/index" options={{ title: '' }} />
          <Stack.Screen name="order/[id]/chat" options={{ title: '' }} />
          <Stack.Screen name="order/[id]/review" options={{ title: t('reviews.rate_cta'), presentation: 'modal' }} />
          <Stack.Screen name="order/[id]/problem" options={{ title: t('dispute.title') }} />
          <Stack.Screen name="report" options={{ title: t('report.title'), presentation: 'modal' }} />
          {/* Cook and admin areas have their own navigators (and their own checks inside). */}
          <Stack.Screen name="cook" options={{ headerShown: false }} />
          <Stack.Screen name="admin" options={{ headerShown: false }} />
        </Stack.Protected>

        <Stack.Protected guard={!isSignedIn} redirectTo="/">
          <Stack.Screen name="auth/phone" options={plumHeader} />
          <Stack.Screen name="auth/code" options={plumHeader} />
        </Stack.Protected>
      </Stack.Protected>

      <Stack.Protected guard={needsName} redirectTo="/">
        <Stack.Screen name="onboarding/name" options={{ headerShown: false, gestureEnabled: false }} />
      </Stack.Protected>
    </Stack>
    </>
  );
}

/** Records screen views (path only, e.g. "/addresses/new") when analytics is on. */
function ScreenTracker() {
  const pathname = usePathname();
  useEffect(() => {
    posthog?.screen(pathname);
  }, [pathname]);
  return null;
}

function Analytics({ children }: { children: ReactNode }) {
  if (!posthog) return <>{children}</>;
  return (
    <PostHogProvider client={posthog} autocapture={{ captureScreens: false, captureTouches: false }}>
      <ScreenTracker />
      {children}
    </PostHogProvider>
  );
}

function RootLayout() {
  // Fonts are bundled with the app; if loading ever fails we carry on with system fonts.
  const [fontsLoaded, fontError] = useFonts({
    Onest_400Regular,
    Onest_500Medium,
    Onest_600SemiBold,
    Onest_700Bold,
    PlayfairDisplay_400Regular_Italic,
  });
  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <Analytics>
          <AuthProvider>
            <BuyerLocationProvider>
              <StatusBar style="dark" />
              <RootNavigator />
            </BuyerLocationProvider>
          </AuthProvider>
        </Analytics>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

/**
 * If anything in the app crashes while drawing, show the error instead of closing the app
 * (a release build would otherwise just quit). Plain components only: fonts may not be loaded.
 */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  useEffect(() => {
    SplashScreen.hide();
    Sentry.captureException(error, { tags: { context: 'root_error_boundary' } });
  }, [error]);
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: colors.bg }}>
      <Text style={{ fontSize: 20, fontWeight: '700', color: colors.text, marginBottom: 8 }}>
        Xatolik / Ошибка / Error
      </Text>
      <Text selectable style={{ color: colors.text, marginBottom: 20 }}>
        {String(error?.message ?? error)}
      </Text>
      <Pressable
        onPress={() => void retry()}
        style={{ backgroundColor: colors.primary, padding: 14, borderRadius: 12, alignItems: 'center' }}
      >
        <Text style={{ color: colors.white, fontWeight: '600' }}>↻</Text>
      </Pressable>
    </View>
  );
}

// Only wrap when Sentry is switched on (a DSN is set); otherwise Sentry warns at startup.
export default env.sentryDsn ? Sentry.wrap(RootLayout) : RootLayout;
