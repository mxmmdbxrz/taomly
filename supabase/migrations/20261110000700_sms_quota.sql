-- Per-phone SMS limit, checked by the send-sms-hook edge function before every SMS.
-- Protects against "SMS pumping": bots requesting codes for many numbers to run up our Eskiz bill.
-- Supabase Auth already limits resends (60 s) and total SMS per hour; this adds a per-number cap.
-- We store a SHA-256 hash of the phone, not the number itself.

create table public.sms_send_log (
  id         bigint primary key generated always as identity,
  phone_hash text not null,
  created_at timestamptz not null default now()
);
create index sms_send_log_phone_idx on public.sms_send_log (phone_hash, created_at desc);
create index sms_send_log_created_idx on public.sms_send_log (created_at);

alter table public.sms_send_log enable row level security;   -- no policies: server only
revoke all on public.sms_send_log from anon, authenticated;

-- Returns true (and records the send) if this phone is still under its limits.
create or replace function public.register_sms_send(
  p_phone_hash text,
  p_per_hour int default 5,
  p_per_day int default 10
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_hour int;
  v_day int;
begin
  -- One request per phone at a time, so two parallel requests can't both sneak under the limit.
  perform pg_advisory_xact_lock(hashtext(p_phone_hash));

  select count(*) filter (where created_at > now() - interval '1 hour'),
         count(*)
    into v_hour, v_day
    from public.sms_send_log
   where phone_hash = p_phone_hash
     and created_at > now() - interval '1 day';

  if v_hour >= p_per_hour or v_day >= p_per_day then
    return false;
  end if;

  insert into public.sms_send_log (phone_hash) values (p_phone_hash);
  delete from public.sms_send_log where created_at < now() - interval '2 days';  -- keep the table tiny
  return true;
end;
$$;

revoke execute on function public.register_sms_send(text, int, int) from public, anon, authenticated;
grant execute on function public.register_sms_send(text, int, int) to service_role;
