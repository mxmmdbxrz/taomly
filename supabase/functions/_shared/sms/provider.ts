/**
 * Anything that can send an SMS. To switch providers, write another class with
 * this shape and add it to createSmsProvider() in index.ts. Nothing else changes.
 *
 * This folder must stay free of Deno-only APIs so Vitest can test it in Node.
 */
export interface SmsProvider {
  readonly name: string;
  /** `to` is E.164 ("+998901234567"). Throws SmsSendError on failure. */
  send(to: string, text: string): Promise<void>;
}

export class SmsSendError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'SmsSendError';
  }
}
