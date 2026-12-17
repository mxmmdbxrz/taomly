import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';

import { env } from './env';

// Uzbek phone numbers in any common format. We never want these in error reports.
const PHONE_RE = /\+?998[\s-]?\(?\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/g;

function scrub<T>(value: T): T {
  return JSON.parse(JSON.stringify(value).replace(PHONE_RE, '[phone]')) as T;
}

export function initSentry(): void {
  if (!env.sentryDsn) return; // disabled until you add a DSN
  Sentry.init({
    dsn: env.sentryDsn,
    environment: String(Constants.expoConfig?.extra?.appVariant ?? 'development'),
    sendDefaultPii: false,
    tracesSampleRate: 0.1,
    beforeSend: (event) => scrub(event),
    beforeBreadcrumb: (crumb) => scrub(crumb),
  });
}

export { Sentry };
