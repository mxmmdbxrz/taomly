import { track } from '../../lib/analytics';
import { currentLocale } from '../../lib/i18n';
import { supabase } from '../../lib/supabase';

/** Sends the SMS code. `phone` must already be normalized (+998XXXXXXXXX). */
export async function sendOtp(phone: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOtp({
    phone,
    options: {
      channel: 'sms',
      // Used by the signup trigger to set the new profile's language.
      data: { locale: currentLocale() },
    },
  });
  if (error) throw error;
  track('otp_requested');
}

export async function verifyOtp(phone: string, token: string): Promise<void> {
  const { error } = await supabase.auth.verifyOtp({ phone, token, type: 'sms' });
  if (error) throw error;
  track('signed_in');
}
