// Sends queued notifications (public.notification_outbox) through Expo's push service.
//
// Woken by the database (trigger + 1-minute retry job) with a shared secret header.
// Each run: claim a batch -> look up tokens, language and role -> send -> mark sent.
// Tokens Expo reports as dead (app uninstalled) are deleted.

import { createClient } from 'npm:@supabase/supabase-js@2';

import { json } from '../_shared/http.ts';
import { asLocale, buildPush, type OutboxRow, type Role } from '../_shared/push/messages.ts';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});
const SECRET = Deno.env.get('PUSH_FUNCTION_SECRET') ?? '';
const EXPO_ACCESS_TOKEN = Deno.env.get('EXPO_ACCESS_TOKEN'); // optional ("enhanced push security" in Expo)

interface Claimed extends OutboxRow {
  id: number;
  user_id: string;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  if (!timingSafeEqual(req.headers.get('x-push-secret') ?? '', SECRET)) return json({ error: 'unauthorized' }, 401);

  const { data: rows, error } = await db.rpc('claim_push_batch', { p_limit: 100 });
  if (error) {
    console.error('claim failed', error.message);
    return json({ error: 'claim_failed' }, 500);
  }
  const claimed = (rows ?? []) as Claimed[];
  if (claimed.length === 0) return json({ sent: 0 });

  const userIds = [...new Set(claimed.map((r) => r.user_id))];
  const orderIds = [...new Set(claimed.map((r) => r.payload.order_id).filter(Boolean))] as string[];

  const [tokens, profiles, orders] = await Promise.all([
    db.from('push_tokens').select('user_id, expo_token').in('user_id', userIds),
    db.from('profiles').select('id, locale').in('id', userIds),
    orderIds.length
      ? db.from('orders').select('id, buyer_id, cook_id').in('id', orderIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (tokens.error || profiles.error || orders.error) {
    console.error('lookup failed');
    return json({ error: 'lookup_failed' }, 500);
  }

  const localeOf = new Map(profiles.data.map((p) => [p.id, asLocale(p.locale)]));
  const orderById = new Map((orders.data ?? []).map((o) => [o.id, o]));

  // Build one Expo message per (row, token).
  const messages: { to: string; rowId: number; body: Record<string, unknown> }[] = [];
  const doneIds: number[] = [];
  for (const row of claimed) {
    const order = orderById.get(String(row.payload.order_id));
    const role: Role | null = order ? (order.buyer_id === row.user_id ? 'buyer' : 'cook') : null;
    const content = buildPush(row, localeOf.get(row.user_id) ?? 'uz', role);
    const userTokens = tokens.data.filter((t) => t.user_id === row.user_id);
    doneIds.push(row.id); // nothing to send (no content or no phone) also counts as handled
    if (!content) continue;
    for (const t of userTokens) {
      messages.push({
        to: t.expo_token,
        rowId: row.id,
        body: {
          to: t.expo_token,
          title: content.title,
          body: content.body,
          data: { url: content.url },
          sound: content.channelId === 'orders' ? 'new_order.wav' : 'default',
          channelId: content.channelId,
          priority: 'high',
        },
      });
    }
  }

  // Expo accepts up to 100 messages per request.
  const dead: string[] = [];
  const failedRows = new Set<number>();
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    try {
      const res = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${EXPO_ACCESS_TOKEN}` } : {}),
        },
        body: JSON.stringify(chunk.map((m) => m.body)),
      });
      if (!res.ok) throw new Error(`Expo push HTTP ${res.status}`);
      const result = (await res.json()) as { data?: { status: string; details?: { error?: string } }[] };
      result.data?.forEach((ticket, idx) => {
        if (ticket.status === 'error') {
          if (ticket.details?.error === 'DeviceNotRegistered') dead.push(chunk[idx]!.to);
          else failedRows.add(chunk[idx]!.rowId);
        }
      });
    } catch (e) {
      console.error('expo send failed', e instanceof Error ? e.message : String(e));
      chunk.forEach((m) => failedRows.add(m.rowId));
    }
  }

  // Sent (or nothing to send): mark done. Failed: leave for the retry job (max 5 attempts).
  const sentIds = doneIds.filter((id) => !failedRows.has(id));
  if (sentIds.length) await db.from('notification_outbox').update({ sent_at: new Date().toISOString() }).in('id', sentIds);
  if (dead.length) await db.from('push_tokens').delete().in('expo_token', dead);

  return json({ sent: sentIds.length, failed: failedRows.size, removed_tokens: dead.length });
});
