import { ConsoleProvider } from './console.ts';
import { EskizProvider } from './eskiz.ts';
import type { SmsProvider } from './provider.ts';

export type { SmsProvider } from './provider.ts';
export { SmsSendError } from './provider.ts';

/**
 * Picks the SMS provider from environment variables:
 *   SMS_PROVIDER=eskiz    needs ESKIZ_EMAIL, ESKIZ_PASSWORD, optional ESKIZ_FROM
 *   SMS_PROVIDER=console  prints codes to the log (refused when APP_ENV=production)
 */
export function createSmsProvider(env: Record<string, string | undefined>): SmsProvider {
  const kind = env.SMS_PROVIDER ?? 'console';
  switch (kind) {
    case 'eskiz':
      return new EskizProvider({
        email: env.ESKIZ_EMAIL ?? '',
        password: env.ESKIZ_PASSWORD ?? '',
        from: env.ESKIZ_FROM || undefined,
      });
    case 'console':
      if (env.APP_ENV === 'production') {
        throw new Error('SMS_PROVIDER=console is not allowed in production');
      }
      return new ConsoleProvider();
    default:
      throw new Error(`Unknown SMS_PROVIDER "${kind}"`);
  }
}
