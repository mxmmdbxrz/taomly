-- Phase 5: order chat + push notification delivery.

-- Live chat (Realtime respects RLS: only the two people of the order hear messages).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.messages;
    exception when duplicate_object then null;
    end;
  end if;
end;
$$;

-- ───────────────────────── chat ─────────────────────────

-- A new message notifies the other side of the order.
create or replace function private.messages_after_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders;
  v_to uuid;
begin
  select * into v_order from public.orders where id = new.order_id;
  v_to := case when new.sender_id = v_order.buyer_id then v_order.cook_id else v_order.buyer_id end;
  if v_to is not null then
    insert into public.notification_outbox (user_id, kind, payload)
    values (v_to, 'chat_message', jsonb_build_object(
      'order_id', v_order.id,
      'code', v_order.code,
      'preview', left(new.body, 100)));
  end if;
  return new;
end;
$$;

create trigger messages_after_insert
  after insert on public.messages
  for each row execute function private.messages_after_insert();

-- Marks the OTHER person's messages in this order as read. Returns how many.
create or replace function public.mark_messages_read(p_order uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_count int;
begin
  if auth.uid() is null or not private.is_order_participant(p_order) then
    raise exception 'ORDER_NOT_FOUND' using errcode = 'P0002';
  end if;
  update public.messages
     set read_at = now()
   where order_id = p_order and read_at is null and sender_id is distinct from auth.uid();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Unread messages per order for the current user (RLS limits it to their orders).
create or replace function public.my_unread_counts()
returns table (order_id uuid, unread int)
language sql stable set search_path = '' as $$
  select m.order_id, count(*)::int
  from public.messages m
  where m.read_at is null and m.sender_id is distinct from (select auth.uid()) and not m.is_hidden
  group by m.order_id;
$$;

-- ───────────────────────── push tokens ─────────────────────────

-- A phone's token belongs to whoever is signed in on it NOW. If someone else
-- used this phone before, the token moves to the new account (otherwise the old
-- account would keep receiving this phone's notifications).
create or replace function public.register_push_token(p_token text, p_platform text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if p_token is null or p_token !~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,}\]$' or p_platform not in ('ios', 'android') then
    raise exception 'BAD_REQUEST' using errcode = 'P0001';
  end if;
  insert into public.push_tokens (user_id, expo_token, platform)
  values (auth.uid(), p_token, p_platform)
  on conflict (expo_token) do update set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end;
$$;

create or replace function public.unregister_push_token(p_token text)
returns void language sql security definer set search_path = '' as $$
  delete from public.push_tokens where expo_token = p_token and user_id = auth.uid();
$$;

-- ───────────────────────── delivery: outbox -> send-push edge function ─────────────────────────

alter table public.notification_outbox add column if not exists claimed_at timestamptz;

-- Wakes the send-push edge function. The function URL and a shared secret live in
-- Supabase Vault (set once per project, see PROGRESS.md). Without them (local
-- tests, a fresh project) this quietly does nothing and rows wait in the outbox.
create or replace function private.request_push_send()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_url text;
  v_secret text;
begin
  if to_regclass('vault.decrypted_secrets') is null or to_regnamespace('net') is null then
    return;
  end if;
  execute $q$ select decrypted_secret from vault.decrypted_secrets where name = 'push_function_url' $q$ into v_url;
  execute $q$ select decrypted_secret from vault.decrypted_secrets where name = 'push_function_secret' $q$ into v_secret;
  if v_url is null or v_secret is null then
    return;
  end if;
  execute $q$ select net.http_post(url := $1, headers := $2, body := '{}'::jsonb) $q$
    using v_url, jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret);
end;
$$;

create or replace function private.notification_outbox_kick()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.request_push_send();
  return null;
end;
$$;

-- One HTTP call per INSERT statement (not per row).
create trigger notification_outbox_kick
  after insert on public.notification_outbox
  for each statement execute function private.notification_outbox_kick();

-- The edge function takes a batch to send. "skip locked" + claimed_at mean two
-- runs at the same time never send the same notification twice.
create or replace function public.claim_push_batch(p_limit int default 100)
returns setof public.notification_outbox
language sql security definer set search_path = '' as $$
  update public.notification_outbox o
     set claimed_at = now(), attempts = o.attempts + 1
   where o.id in (
     select id from public.notification_outbox
      where sent_at is null and attempts < 5
        and (claimed_at is null or claimed_at < now() - interval '2 minutes')
      order by id
      limit least(greatest(p_limit, 1), 500)
      for update skip locked)
  returning o.*;
$$;

create or replace function public.retry_push_send()
returns void language sql security definer set search_path = '' as $$
  select private.request_push_send()
  where exists (select 1 from public.notification_outbox where sent_at is null and attempts < 5);
$$;

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.schedule('retry-push-send', '* * * * *', 'select public.retry_push_send()');
  end if;
end;
$$;

-- ───────────────────────── grants ─────────────────────────

revoke all on function private.request_push_send() from public;
revoke execute on function public.mark_messages_read(uuid) from public, anon;
revoke execute on function public.my_unread_counts() from public, anon;
revoke execute on function public.register_push_token(text, text) from public, anon;
revoke execute on function public.unregister_push_token(text) from public, anon;
revoke execute on function public.claim_push_batch(int) from public, anon, authenticated;
revoke execute on function public.retry_push_send() from public, anon, authenticated;

grant execute on function public.mark_messages_read(uuid) to authenticated;
grant execute on function public.my_unread_counts() to authenticated;
grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.unregister_push_token(text) to authenticated;
grant execute on function public.claim_push_batch(int) to service_role;
grant execute on function public.retry_push_send() to service_role;
