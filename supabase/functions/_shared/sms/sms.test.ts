import { describe, expect, it, vi } from 'vitest';

import { ConsoleProvider } from './console.ts';
import { EskizProvider } from './eskiz.ts';
import { createSmsProvider } from './index.ts';
import { buildOtpMessage, hashPhone, isAllowedPhone } from './message.ts';
import { SmsSendError } from './provider.ts';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function fakeEskiz(responses: Response[]) {
  const calls: { url: string; auth: string | null; form: Record<string, string> }[] = [];
  const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const form: Record<string, string> = {};
    (init?.body as FormData | undefined)?.forEach((v, k) => (form[k] = String(v)));
    calls.push({ url: String(url), auth: new Headers(init?.headers).get('Authorization'), form });
    const next = responses.shift();
    if (!next) throw new Error('unexpected fetch');
    return next;
  });
  return { calls, fetch: fetchMock as unknown as typeof fetch };
}

describe('EskizProvider', () => {
  it('logs in once, then sends with the token and a phone without "+"', async () => {
    const fake = fakeEskiz([json({ data: { token: 'T1' } }), json({ id: 1 }), json({ id: 2 })]);
    const eskiz = new EskizProvider({ email: 'a@b.uz', password: 'pw', fetch: fake.fetch });

    await eskiz.send('+998901234567', 'hello');
    await eskiz.send('+998901234568', 'hello again');

    expect(fake.calls.map((c) => c.url.split('/api')[1])).toEqual([
      '/auth/login',
      '/message/sms/send',
      '/message/sms/send',
    ]);
    expect(fake.calls[1]?.auth).toBe('Bearer T1');
    expect(fake.calls[1]?.form.mobile_phone).toBe('998901234567');
    expect(fake.calls[1]?.form.from).toBe('4546');
  });

  it('logs in again when the token has expired', async () => {
    const fake = fakeEskiz([
      json({ data: { token: 'OLD' } }),
      json({ message: 'Expired' }, 401),
      json({ data: { token: 'NEW' } }),
      json({ id: 1 }),
    ]);
    const eskiz = new EskizProvider({ email: 'a@b.uz', password: 'pw', fetch: fake.fetch });
    await eskiz.send('+998901234567', 'hi');
    expect(fake.calls[3]?.auth).toBe('Bearer NEW');
  });

  it('throws SmsSendError without leaking the message text', async () => {
    const fake = fakeEskiz([json({ data: { token: 'T' } }), json({ message: 'code 123456 rejected' }, 400)]);
    const eskiz = new EskizProvider({ email: 'a@b.uz', password: 'pw', fetch: fake.fetch });
    const err = await eskiz.send('+998901234567', 'code 123456').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SmsSendError);
    expect((err as Error).message).not.toContain('123456');
  });

  it('refuses to start without credentials', () => {
    expect(() => new EskizProvider({ email: '', password: '' })).toThrow();
  });
});

describe('createSmsProvider', () => {
  it('uses the console provider for local development', () => {
    expect(createSmsProvider({ SMS_PROVIDER: 'console' })).toBeInstanceOf(ConsoleProvider);
  });
  it('never uses the console provider in production', () => {
    expect(() => createSmsProvider({ SMS_PROVIDER: 'console', APP_ENV: 'production' })).toThrow();
  });
  it('builds Eskiz from env vars', () => {
    expect(createSmsProvider({ SMS_PROVIDER: 'eskiz', ESKIZ_EMAIL: 'a', ESKIZ_PASSWORD: 'b' }).name).toBe('eskiz');
  });
  it('rejects unknown providers', () => {
    expect(() => createSmsProvider({ SMS_PROVIDER: 'carrier-pigeon' })).toThrow();
  });
});

describe('message helpers', () => {
  it('keeps the OTP text in plain ASCII so it fits one cheap SMS', () => {
    const text = buildOtpMessage('123456');
    expect(text).toContain('123456');
    expect(/^[\x20-\x7E]+$/.test(text)).toBe(true);
    expect(text.length).toBeLessThanOrEqual(160);
  });

  it('only allows Uzbek numbers', () => {
    expect(isAllowedPhone('+998901234567')).toBe(true);
    expect(isAllowedPhone('998901234567')).toBe(true);
    expect(isAllowedPhone('+79011234567')).toBe(false);
    expect(isAllowedPhone('+998001234567')).toBe(false);
  });

  it('hashes phones the same with or without "+"', async () => {
    const a = await hashPhone('+998901234567');
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashPhone('998901234567')).toBe(a);
    expect(await hashPhone('+998901234568')).not.toBe(a);
  });
});
