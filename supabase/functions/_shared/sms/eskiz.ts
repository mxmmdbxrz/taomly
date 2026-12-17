import { type SmsProvider, SmsSendError } from './provider.ts';

/**
 * Eskiz.uz SMS gateway (https://notify.eskiz.uz).
 * Auth: log in with account email + password to get a token (valid ~30 days).
 * We cache the token in memory and log in again when Eskiz answers 401.
 *
 * Note: Eskiz only delivers texts that match a template approved in your Eskiz
 * cabinet. Submit the text from message.ts for approval before going live.
 */
export interface EskizConfig {
  email: string;
  password: string;
  /** Sender name/number approved by Eskiz; "4546" is Eskiz's default test sender. */
  from?: string;
  baseUrl?: string;
  /** Injected in tests. */
  fetch?: typeof fetch;
}

export class EskizProvider implements SmsProvider {
  readonly name = 'eskiz';
  private token: string | null = null;
  private readonly baseUrl: string;
  private readonly doFetch: typeof fetch;

  constructor(private readonly config: EskizConfig) {
    if (!config.email || !config.password) {
      throw new Error('EskizProvider needs ESKIZ_EMAIL and ESKIZ_PASSWORD');
    }
    this.baseUrl = config.baseUrl ?? 'https://notify.eskiz.uz/api';
    this.doFetch = config.fetch ?? fetch;
  }

  async send(to: string, text: string): Promise<void> {
    const phone = to.replace(/^\+/, ''); // Eskiz wants 998XXXXXXXXX
    let response = await this.postSms(await this.getToken(), phone, text);

    if (response.status === 401) {
      // Token expired: log in once more and retry.
      this.token = null;
      response = await this.postSms(await this.getToken(), phone, text);
    }
    if (!response.ok) {
      // Don't include the response body: it can echo the message, which contains the code.
      throw new SmsSendError(`Eskiz send failed with HTTP ${response.status}`, response.status);
    }
  }

  private async getToken(): Promise<string> {
    if (this.token) return this.token;
    const body = new FormData();
    body.set('email', this.config.email);
    body.set('password', this.config.password);

    const response = await this.doFetch(`${this.baseUrl}/auth/login`, { method: 'POST', body });
    if (!response.ok) throw new SmsSendError(`Eskiz login failed with HTTP ${response.status}`, response.status);

    const json = (await response.json()) as { data?: { token?: string } };
    const token = json.data?.token;
    if (!token) throw new SmsSendError('Eskiz login returned no token');
    this.token = token;
    return token;
  }

  private postSms(token: string, phone: string, text: string): Promise<Response> {
    const body = new FormData();
    body.set('mobile_phone', phone);
    body.set('message', text);
    body.set('from', this.config.from ?? '4546');
    return this.doFetch(`${this.baseUrl}/message/sms/send`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body,
    });
  }
}
