// Deletes the CALLER's account (required by Apple and Google).
//
// 1. Identify the caller from their JWT (never trust a user id in the body).
// 2. prepare_account_deletion(): blocks if orders are active, queues cooks who
//    still have money to settle, otherwise wipes personal data that is kept.
// 3. Delete the caller's files in every storage bucket.
// 4. Delete the auth user -> cascades to profile, addresses, favorites, tokens…

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { json } from '../_shared/http.ts';

const BUCKETS = ['avatars', 'cook-photos', 'dish-photos', 'review-photos', 'cook-documents'];

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

/** Lists every file under `prefix`, including sub-folders. */
async function listFiles(client: SupabaseClient, bucket: string, prefix: string): Promise<string[]> {
  const files: string[] = [];
  let offset = 0;
  for (;;) {
    const { data, error } = await client.storage.from(bucket).list(prefix, { limit: 1000, offset });
    if (error) throw error;
    for (const entry of data) {
      const path = `${prefix}/${entry.name}`;
      // Folders have no id in Supabase Storage listings.
      if (entry.id === null) files.push(...(await listFiles(client, bucket, path)));
      else files.push(path);
    }
    if (data.length < 1000) return files;
    offset += 1000;
  }
}

async function deleteUserFiles(userId: string): Promise<void> {
  for (const bucket of BUCKETS) {
    const paths = await listFiles(admin, bucket, userId);
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + 100));
      if (error) throw error;
    }
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'unauthorized' }, 401);
  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (authError || !auth.user) return json({ error: 'unauthorized' }, 401);
  const userId = auth.user.id;

  try {
    const { data: status, error } = await admin.rpc('prepare_account_deletion', { p_user: userId });
    if (error) throw error;

    if (status === 'active_orders') return json({ error: 'active_orders' }, 409);
    if (status === 'queued') return json({ status: 'queued' });

    await deleteUserFiles(userId);
    const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
    if (deleteError) throw deleteError;

    return json({ status: 'deleted' });
  } catch (e) {
    console.error('delete-account failed', e instanceof Error ? e.message : String(e));
    return json({ error: 'internal' }, 500);
  }
});
