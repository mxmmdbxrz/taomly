/**
 * Public configuration. Each value must be written as process.env.EXPO_PUBLIC_X
 * literally so Expo can inline it at build time.
 */
function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing ${name}. Copy apps/mobile/.env.example to apps/mobile/.env and fill it in.`);
  }
  return value;
}

export const env = {
  supabaseUrl: required('EXPO_PUBLIC_SUPABASE_URL', process.env.EXPO_PUBLIC_SUPABASE_URL),
  supabaseKey: required('EXPO_PUBLIC_SUPABASE_KEY', process.env.EXPO_PUBLIC_SUPABASE_KEY),
  sentryDsn: process.env.EXPO_PUBLIC_SENTRY_DSN || undefined,
  posthogKey: process.env.EXPO_PUBLIC_POSTHOG_KEY || undefined,
  posthogHost: process.env.EXPO_PUBLIC_POSTHOG_HOST || 'https://eu.i.posthog.com',
  legalBaseUrl: process.env.EXPO_PUBLIC_LEGAL_BASE_URL || undefined,
};
