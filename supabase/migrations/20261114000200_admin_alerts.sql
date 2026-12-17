-- Tell every admin when someone applies to become a cook (also when a rejected cook applies again).
-- The push goes out through the same outbox -> send-push pipeline as order notifications.

create or replace function private.cooks_notify_admins()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'pending' and (tg_op = 'INSERT' or old.status is distinct from 'pending') then
    insert into public.notification_outbox (user_id, kind, payload)
    select a.user_id, 'cook_applied', jsonb_build_object('cook_id', new.id, 'name', new.display_name)
    from public.admins a
    where a.user_id <> new.id;   -- an admin testing the cook flow doesn't alert themselves
  end if;
  return new;
end;
$$;

create trigger cooks_notify_admins
  after insert or update of status on public.cooks
  for each row execute function private.cooks_notify_admins();
