// Supabase Auth "Send SMS" hook.
// Auth generates and checks the OTP code itself; this function only delivers it.
//
// Flow: Auth -> (signed webhook) -> this function -> quota check -> SmsProvider (Eskiz)
// Test phone numbers configured in Auth never reach this function.

import { createClient } from 'npm:@supabase/supabase-js@2';
import { Webhook } from 'npm:standardwebhooks@1.0.0';

import { json } from '../_shared/http.ts';
import { createSmsProvider } from '../_shared/sms/index.ts';
import { buildOtpMessage, hashPhone, isAllowedPhone } from '../_shared/sms/message.ts';

const hookSecret = (Deno.env.get('SEND_SMS_HOOK_SECRET') ?? '').replace('v1,whsec_', '');
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

interface HookPayload {
  user: { phone?: string };
  sms: { otp?: string };
}

/**
 * How a hook reports an error. Supabase Auth turns HTTP 400/403 hook responses
 * into a generic 500 and drops our message, so we answer HTTP 200 and put the
 * real status + message in the body; Auth then returns them to the app.
 */
function hookError(status: number, message: string): Response {
  return json({ error: { http_code: status, message } }, 200);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return hookError(405, 'Method not allowed');

  // 1. Only Supabase Auth (which knows the secret) may call us.
  let payload: HookPayload;
  try {
    payload = new Webhook(hookSecret).verify(await req.text(), Object.fromEntries(req.headers)) as HookPayload;
  } catch {
    return hookError(401, 'Invalid webhook signature');
  }

  const phone = payload.user?.phone;
  const otp = payload.sms?.otp;
  if (!phone || !otp) return hookError(400, 'Missing phone or code');

  // 2. Uzbek numbers only.
  if (!isAllowedPhone(phone)) return hookError(400, 'Only Uzbek (+998) phone numbers are supported');

  // 3. Per-phone limit (see migration ..._sms_quota.sql).
  const { data: allowed, error: quotaError } = await db.rpc('register_sms_send', {
    p_phone_hash: await hashPhone(phone),
  });
  if (quotaError) {
    console.error('sms quota check failed', quotaError.message);
    return hookError(500, 'Could not send SMS');
  }
  if (!allowed) return hookError(429, 'Too many SMS for this number. Try again later.');

  // 4. Send.
  // The provider is created here, not at startup: missing SMS settings must give a clean
  // error for this one request instead of crashing the whole function.
  try {
    const provider = createSmsProvider(Deno.env.toObject());
    await provider.send(phone, buildOtpMessage(otp));
    return json({});
  } catch (e) {
    // Never log the code or the full phone number.
    console.error('sms send failed:', e instanceof Error ? e.message : String(e));
    return hookError(502, 'Could not send SMS');
  }
});
