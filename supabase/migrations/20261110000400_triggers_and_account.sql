-- Triggers and account functions.

-- ───────────────────────── updated_at ─────────────────────────

create or replace function private.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.cooks
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.dishes
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.orders
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.platform_settings
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.push_tokens
  for each row execute function private.set_updated_at();

-- ───────────────────────── profile on signup ─────────────────────────
-- Every auth user gets a profile row. The app may pass its current language
-- as user metadata { locale: 'ru' }; anything unknown falls back to Uzbek.

create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_locale text := new.raw_user_meta_data ->> 'locale';
begin
  insert into public.profiles (id, locale)
  values (
    new.id,
    case when v_locale in ('uz', 'ru', 'en') then v_locale::public.app_locale else 'uz'::public.app_locale end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ───────────────────────── addresses ─────────────────────────
-- * at most 10 addresses per user (abuse limit)
-- * the first address becomes the default automatically
-- * making an address default un-defaults the others

create or replace function private.addresses_before_write()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_count int;
begin
  if tg_op = 'INSERT' then
    select count(*) into v_count from public.addresses where user_id = new.user_id;
    if v_count >= 10 then
      raise exception 'ADDRESS_LIMIT' using errcode = 'P0001', hint = 'A user can have at most 10 addresses';
    end if;
    if v_count = 0 then
      new.is_default := true;
    end if;
  end if;

  if new.is_default and (tg_op = 'INSERT' or not old.is_default) then
    update public.addresses
       set is_default = false
     where user_id = new.user_id and is_default and id <> new.id;
  end if;
  return new;
end;
$$;

create trigger addresses_before_write
  before insert or update on public.addresses
  for each row execute function private.addresses_before_write();

-- ───────────────────────── account deletion ─────────────────────────
-- Called ONLY by the delete-account edge function (service role), which then
-- removes storage files and the auth user (cascading to the profile and all
-- personal rows). Returns:
--   'active_orders' – user has unfinished orders; nothing changed
--   'queued'        – cook still has money to settle; account deactivated,
--                     admin finishes deletion after the final payout
--   'ok'            – personal data that outlives the auth user is wiped;
--                     caller should now delete files + auth user

create or replace function public.prepare_account_deletion(p_user uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_balance bigint;
begin
  if exists (
    select 1 from public.orders o
    where (o.buyer_id = p_user or o.cook_id = p_user)
      and o.status not in ('delivered', 'rejected', 'cancelled', 'expired')
  ) then
    return 'active_orders';
  end if;

  if exists (select 1 from public.cooks where id = p_user) then
    select coalesce(sum(amount), 0) into v_balance from public.ledger_entries where cook_id = p_user;
    if v_balance <> 0
       or exists (select 1 from public.payouts where cook_id = p_user and status = 'pending') then
      update public.profiles set deletion_requested_at = now() where id = p_user;
      update public.cooks set status = 'suspended', is_on_vacation = true where id = p_user;
      delete from public.push_tokens where user_id = p_user;
      return 'queued';
    end if;
  end if;

  -- Orders are kept for accounting, but without personal details.
  update public.orders set delivery_address = null, buyer_note = null where buyer_id = p_user;
  -- The user's own content.
  delete from public.messages where sender_id = p_user;
  delete from public.reviews where buyer_id = p_user;
  delete from public.notification_outbox where user_id = p_user;
  return 'ok';
end;
$$;

revoke execute on function public.prepare_account_deletion(uuid) from public, anon, authenticated;
grant execute on function public.prepare_account_deletion(uuid) to service_role;
