import * as Notifications from 'expo-notifications';
import { type Href, router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { registerPush } from '../../lib/push';
import { useAuth } from '../auth/AuthProvider';

/**
 * - registers the phone for push whenever someone signs in
 * - opens the right screen when a notification is tapped (also when the tap
 *   started the app)
 */
export function PushHandler() {
  const { userId } = useAuth();
  const lastResponse = Platform.OS === 'web' ? null : Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (userId) void registerPush();
  }, [userId]);

  useEffect(() => {
    if (!lastResponse || lastResponse.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const id = lastResponse.notification.request.identifier;
    if (handled.current === id) return; // don't navigate twice for the same tap
    handled.current = id;
    const url = lastResponse.notification.request.content.data?.url;
    // Only our own in-app paths ("/order/..."), never external links from a payload.
    if (typeof url === 'string' && url.startsWith('/')) router.push(url as Href);
  }, [lastResponse]);

  return null;
}
