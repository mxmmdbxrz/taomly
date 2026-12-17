import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Alert } from 'react-native';

import { identify, resetAnalytics, track } from '../../lib/analytics';
import i18n, { currentLocale, loadSavedLocale, setAppLocale } from '../../lib/i18n';
import { unregisterPush } from '../../lib/push';
import { Sentry } from '../../lib/sentry';
import { supabase } from '../../lib/supabase';
import { type Profile, useProfileQuery } from '../profile/api';

interface AuthContextValue {
  /** False only during the very first launch check. */
  isBootstrapped: boolean;
  isSignedIn: boolean;
  userId: string | null;
  /** E.164 phone of the signed-in user, e.g. +998901234567. */
  phone: string | null;
  profile: Profile | null;
  /** Signed in but hasn't told us their name yet. */
  needsName: boolean;
  profileError: unknown;
  retryProfile: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [isBootstrapped, setBootstrapped] = useState(false);

  useEffect(() => {
    void loadSavedLocale();
    supabase.auth
      .getSession()
      .then(({ data }) => setSession(data.session))
      .catch((e: unknown) => Sentry.captureException(e))
      .finally(() => setSessionChecked(true));

    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id ?? null;
  const profileQuery = useProfileQuery(userId);
  const profile = profileQuery.data ?? null;

  // The splash/loading screen shows until we know who the user is, once.
  useEffect(() => {
    if (isBootstrapped || !sessionChecked) return;
    if (!userId || !profileQuery.isPending) setBootstrapped(true);
  }, [isBootstrapped, sessionChecked, userId, profileQuery.isPending]);

  useEffect(() => {
    if (userId) {
      identify(userId);
      Sentry.setUser({ id: userId });
    } else {
      Sentry.setUser(null);
    }
  }, [userId]);

  // The language saved on the account follows the user to a new phone.
  useEffect(() => {
    if (profile?.locale && profile.locale !== currentLocale()) void setAppLocale(profile.locale);
  }, [profile?.locale]);

  const signOut = useCallback(async () => {
    // Stop this phone receiving the account's notifications (needs the session, so first).
    await unregisterPush();
    // 'local' works even if the account was just deleted on the server.
    await supabase.auth.signOut({ scope: 'local' });
    queryClient.clear();
    track('signed_out');
    resetAnalytics();
  }, [queryClient]);

  // Banned accounts are signed out with an explanation.
  useEffect(() => {
    if (profile?.is_banned) {
      Alert.alert('', i18n.t('errors.banned'));
      void signOut();
    }
  }, [profile?.is_banned, signOut]);

  const value = useMemo<AuthContextValue>(
    () => ({
      isBootstrapped,
      isSignedIn: !!userId,
      userId,
      phone: session?.user.phone ? `+${session.user.phone.replace(/^\+/, '')}` : null,
      profile,
      needsName: !!userId && !!profile && !profile.full_name,
      profileError: userId && !profile ? profileQuery.error : null,
      retryProfile: () => void profileQuery.refetch(),
      signOut,
    }),
    [isBootstrapped, userId, session?.user.phone, profile, profileQuery, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
