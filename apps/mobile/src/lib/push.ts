import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import i18n from './i18n';
import { Sentry } from './sentry';
import { supabase } from './supabase';

/**
 * Push works on real phones in OUR builds. It does not work in Expo Go on Android
 * (since SDK 53), in simulators, or in the PC-browser preview, so we skip quietly.
 */
export const PUSH_SUPPORTED =
  Platform.OS !== 'web' &&
  Device.isDevice &&
  !(Platform.OS === 'android' && Constants.executionEnvironment === ExecutionEnvironment.StoreClient);

if (Platform.OS !== 'web') {
  // Show notifications even while the app is open (e.g. a chat message from another order).
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** Android channels must exist before asking for permission (Android 13+). */
async function ensureChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('orders', {
    name: i18n.t('tabs.orders'),
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'new_order.wav', // bundled by the expo-notifications plugin (app.config.ts)
    vibrationPattern: [0, 300, 150, 300],
  });
  await Notifications.setNotificationChannelAsync('chat', {
    name: i18n.t('chat.title'),
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

let currentToken: string | null = null;

/** Asks permission (once) and tells our server where to send this user's notifications. */
export async function registerPush(): Promise<void> {
  if (!PUSH_SUPPORTED) return;
  const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
  if (!projectId) return; // set up in phase 5 (eas init); until then there's nothing to register with

  try {
    await ensureChannels();
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return;

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    const { error } = await supabase.rpc('register_push_token', {
      p_token: token,
      p_platform: Platform.OS === 'ios' ? 'ios' : 'android',
    });
    if (error) throw error;
    currentToken = token;
  } catch (e) {
    // Offline or a temporary error: we try again on the next app start.
    Sentry.captureException(e, { tags: { context: 'register_push' } });
  }
}

/** Call BEFORE signing out, while we still have the user's session. */
export async function unregisterPush(): Promise<void> {
  if (!currentToken) return;
  try {
    await supabase.rpc('unregister_push_token', { p_token: currentToken });
  } catch {
    // The server also drops tokens Expo reports as dead.
  }
  currentToken = null;
}
