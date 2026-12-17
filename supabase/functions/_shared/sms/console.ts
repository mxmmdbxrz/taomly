import type { SmsProvider } from './provider.ts';

/**
 * Local development only: "sends" the SMS by printing it to the function log,
 * so you can read the code in `supabase functions serve` output.
 * createSmsProvider() refuses to use this in production.
 */
export class ConsoleProvider implements SmsProvider {
  readonly name = 'console';
  readonly sent: { to: string; text: string }[] = [];

  send(to: string, text: string): Promise<void> {
    this.sent.push({ to, text });
    console.log(`[sms:console] to ${to}: ${text}`);
    return Promise.resolve();
  }
}
