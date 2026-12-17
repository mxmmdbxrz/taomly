'use client';

import type { Database } from '@qo/shared';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient<Database> | null = null;

/** Browser-only Supabase client (session kept in localStorage). */
export function supabase(): SupabaseClient<Database> {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_KEY;
  if (!url || !key) throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_KEY (see apps/web/.env.example)');
  client = createClient<Database>(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'taomly-admin' },
  });
  return client;
}

/** Database error names -> short English text for the admin. */
export function errorText(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e);
  const known: Record<string, string> = {
    FORBIDDEN: 'Your account is not an admin.',
    NOT_FOUND: 'Not found (maybe already handled).',
    REASON_REQUIRED: 'Please write a reason (at least 3 letters).',
    BAD_REQUEST: 'This action is not allowed.',
    PROFANITY: 'That text contains a word from the bad-word list.',
  };
  return known[m] ?? m;
}
