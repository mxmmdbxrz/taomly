-- Phase 2: becoming a cook, dish/batch rules, weekly schedule, admin approval.
--
-- Pattern used below: checks that protect the app ("a batch can't be created with
-- a deadline in the past") only run when a signed-in user makes the change
-- (auth.uid() is not null). Server jobs, seed data and migrations run without a
-- user and are trusted.

-- ───────────────────────── becoming a cook ─────────────────────────

-- Shifts a point 150–350 m in a random direction. Used ONCE per address so the
-- public map never shows a cook's exact home, and the shift can't be averaged out.
create or replace function private.fuzz_point(p_lat double precision, p_lng double precision)
returns table (lat double precision, lng double precision)
language plpgsql volatile set search_path = '' as $$
declare
  v_angle double precision := random() * 2 * pi();
  v_dist double precision := 150 + random() * 200;  -- metres
begin
  lat := p_lat + (v_dist * cos(v_angle)) / 111320.0;
  lng := p_lng + (v_dist * sin(v_angle)) / (111320.0 * cos(radians(p_lat)));
  return next;
end;
$$;

create or replace function private.in_service_area(p_lat double precision, p_lng double precision)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.service_areas a
    where a.is_active
      and extensions.st_covers(
            a.area,
            extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography)
  );
$$;

-- Creates (or, after a rejection, re-submits) the caller's cook application.
create or replace function public.submit_cook_application(
  p_display_name    text,
  p_bio             text,
  p_district_id     smallint,
  p_address_line    text,
  p_apartment       text,
  p_landmark        text,
  p_lat             double precision,
  p_lng             double precision,
  p_offers_pickup   boolean,
  p_offers_delivery boolean,
  p_delivery_fee    int
) returns public.cooks
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_existing public.cooks;
  v_point record;
  v_row public.cooks;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if exists (select 1 from public.profiles
             where id = v_uid and (is_banned or deletion_requested_at is not null)) then
    raise exception 'ACCOUNT_BLOCKED' using errcode = 'P0001';
  end if;
  if not private.in_service_area(p_lat, p_lng) then
    raise exception 'OUTSIDE_SERVICE_AREA' using errcode = 'P0001';
  end if;

  select * into v_existing from public.cooks where id = v_uid;
  if found and v_existing.status <> 'rejected' then
    raise exception 'ALREADY_APPLIED' using errcode = 'P0001';
  end if;

  select * into v_point from private.fuzz_point(p_lat, p_lng);

  insert into public.cooks (id, display_name, bio, district_id, public_lat, public_lng,
                            offers_pickup, offers_delivery, delivery_fee, status)
  values (v_uid, trim(p_display_name), nullif(trim(p_bio), ''), p_district_id, v_point.lat, v_point.lng,
          p_offers_pickup, p_offers_delivery, coalesce(p_delivery_fee, 0), 'pending')
  on conflict (id) do update set
    display_name     = excluded.display_name,
    bio              = excluded.bio,
    district_id      = excluded.district_id,
    public_lat       = excluded.public_lat,
    public_lng       = excluded.public_lng,
    offers_pickup    = excluded.offers_pickup,
    offers_delivery  = excluded.offers_delivery,
    delivery_fee     = excluded.delivery_fee,
    status           = 'pending',
    rejection_reason = null
  returning * into v_row;

  insert into public.cook_private (cook_id, address_line, apartment, landmark, lat, lng)
  values (v_uid, trim(p_address_line), nullif(trim(p_apartment), ''), nullif(trim(p_landmark), ''), p_lat, p_lng)
  on conflict (cook_id) do update set
    address_line = excluded.address_line,
    apartment    = excluded.apartment,
    landmark     = excluded.landmark,
    lat          = excluded.lat,
    lng          = excluded.lng;

  return v_row;
end;
$$;

-- Moving house: new private address and a NEW random public point.
create or replace function public.update_cook_address(
  p_district_id  smallint,
  p_address_line text,
  p_apartment    text,
  p_landmark     text,
  p_lat          double precision,
  p_lng          double precision
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_point record;
begin
  if v_uid is null or not exists (select 1 from public.cooks where id = v_uid) then
    raise exception 'NOT_A_COOK' using errcode = '42501';
  end if;
  if not private.in_service_area(p_lat, p_lng) then
    raise exception 'OUTSIDE_SERVICE_AREA' using errcode = 'P0001';
  end if;
  select * into v_point from private.fuzz_point(p_lat, p_lng);
  update public.cooks set district_id = p_district_id, public_lat = v_point.lat, public_lng = v_point.lng
   where id = v_uid;
  update public.cook_private
     set address_line = trim(p_address_line), apartment = nullif(trim(p_apartment), ''),
         landmark = nullif(trim(p_landmark), ''), lat = p_lat, lng = p_lng
   where cook_id = v_uid;
end;
$$;

revoke execute on function public.submit_cook_application(text, text, smallint, text, text, text,
  double precision, double precision, boolean, boolean, int) from public, anon;
grant execute on function public.submit_cook_application(text, text, smallint, text, text, text,
  double precision, double precision, boolean, boolean, int) to authenticated;
revoke execute on function public.update_cook_address(smallint, text, text, text, double precision, double precision)
  from public, anon;
grant execute on function public.update_cook_address(smallint, text, text, text, double precision, double precision)
  to authenticated;
revoke all on function private.fuzz_point(double precision, double precision) from public;
grant execute on function private.in_service_area(double precision, double precision) to authenticated;

-- ───────────────────────── batches ─────────────────────────

create or replace function private.batches_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_dish public.dishes;
  v_cook public.cooks;
begin
  if auth.uid() is null then
    return new;  -- trusted server/seed insert
  end if;

  select * into v_dish from public.dishes where id = new.dish_id;
  if v_dish.is_archived or v_dish.is_hidden then
    raise exception 'DISH_NOT_AVAILABLE' using errcode = 'P0001';
  end if;

  select * into v_cook from public.cooks where id = new.cook_id;
  -- A batch can only offer what the cook offers at all.
  new.offers_pickup := new.offers_pickup and v_cook.offers_pickup;
  new.offers_delivery := new.offers_delivery and v_cook.offers_delivery;
  if not (new.offers_pickup or new.offers_delivery) then
    raise exception 'NO_FULFILLMENT_OPTION' using errcode = 'P0001';
  end if;

  if new.order_deadline <= now() then
    raise exception 'DEADLINE_IN_PAST' using errcode = 'P0001';
  end if;
  if new.ready_at > now() + interval '30 days' then
    raise exception 'TOO_FAR_AHEAD' using errcode = 'P0001';
  end if;
  if new.ready_at < now() - interval '12 hours' then
    raise exception 'READY_TIME_IN_PAST' using errcode = 'P0001';
  end if;

  -- The app can't choose these.
  new.portions_left := new.portions_total;
  new.status := 'open';
  return new;
end;
$$;

create trigger batches_before_insert
  before insert on public.batches
  for each row execute function private.batches_before_insert();

create or replace function private.batches_before_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  -- Changing the total moves "left" by the same amount, never below what's already sold.
  if new.portions_total <> old.portions_total then
    new.portions_left := old.portions_left + (new.portions_total - old.portions_total);
    if new.portions_left < 0 then
      raise exception 'PORTIONS_ALREADY_SOLD' using errcode = 'P0001',
        hint = 'The new total is lower than the number of portions already ordered';
    end if;
  end if;

  if auth.uid() is not null then
    if new.order_deadline <> old.order_deadline and new.order_deadline <= now() then
      raise exception 'DEADLINE_IN_PAST' using errcode = 'P0001';
    end if;
    if old.status <> 'open' and new.status = 'open' and new.order_deadline <= now() then
      raise exception 'DEADLINE_IN_PAST' using errcode = 'P0001';
    end if;
    if old.status = 'cancelled' and new.status <> 'cancelled' then
      raise exception 'BATCH_CANCELLED' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger batches_before_update
  before update on public.batches
  for each row execute function private.batches_before_update();

-- ───────────────────────── weekly schedule → batches ─────────────────────────

-- Creates batches for the next p_days days from active schedule entries.
-- Safe to run many times: unique (schedule_entry_id, ready_at) skips existing ones.
-- p_cook = null means all cooks (the nightly job); a cook can run it for themselves.
create or replace function private.generate_scheduled_batches(p_days int, p_cook uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Tashkent')::date;
  v_count int := 0;
  v_added int;
  v_day int;
  v_date date;
  e record;
  v_ready timestamptz;
  v_deadline timestamptz;
begin
  for e in
    select s.*, d.price, c.offers_pickup, c.offers_delivery
    from public.schedule_entries s
    join public.dishes d on d.id = s.dish_id and not d.is_archived and not d.is_hidden
    join public.cooks c on c.id = s.cook_id and c.status = 'approved' and not c.is_on_vacation
    where s.is_active and (p_cook is null or s.cook_id = p_cook)
  loop
    for v_day in 0 .. p_days - 1 loop
      v_date := v_today + v_day;
      continue when extract(isodow from v_date)::int <> e.weekday;
      v_ready := (v_date + e.ready_time) at time zone 'Asia/Tashkent';
      v_deadline := v_ready - make_interval(hours => e.cutoff_hours);
      continue when v_deadline <= now();

      insert into public.batches (dish_id, cook_id, schedule_entry_id, price, portions_total, portions_left,
                                  ready_at, order_deadline, offers_pickup, offers_delivery)
      values (e.dish_id, e.cook_id, e.id, e.price, e.portions, e.portions,
              v_ready, v_deadline, e.offers_pickup, e.offers_delivery)
      on conflict (schedule_entry_id, ready_at) do nothing;
      get diagnostics v_added = row_count;
      v_count := v_count + v_added;
    end loop;
  end loop;
  return v_count;
end;
$$;
revoke all on function private.generate_scheduled_batches(int, uuid) from public;

-- Server job entry point (pg_cron, below). Not callable from the app.
create or replace function public.generate_scheduled_batches(p_days int default 7)
returns int language sql security definer set search_path = '' as $$
  select private.generate_scheduled_batches(p_days, null);
$$;
revoke execute on function public.generate_scheduled_batches(int) from public, anon, authenticated;
grant execute on function public.generate_scheduled_batches(int) to service_role;

-- "Publish my week now" button for a cook.
create or replace function public.publish_my_schedule()
returns int language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.cooks where id = auth.uid() and status = 'approved') then
    raise exception 'NOT_APPROVED' using errcode = '42501';
  end if;
  return private.generate_scheduled_batches(7, auth.uid());
end;
$$;
revoke execute on function public.publish_my_schedule() from public, anon;
grant execute on function public.publish_my_schedule() to authenticated;

-- Selling stops automatically at the deadline.
create or replace function public.close_past_deadline_batches()
returns int language sql security definer set search_path = '' as $$
  with closed as (
    update public.batches set status = 'closed'
     where status = 'open' and order_deadline < now()
    returning 1
  )
  select count(*)::int from closed;
$$;
revoke execute on function public.close_past_deadline_batches() from public, anon, authenticated;
grant execute on function public.close_past_deadline_batches() to service_role;

-- Nightly at 00:05 Tashkent (19:05 UTC) and every 5 minutes. Skipped where pg_cron isn't installed.
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.schedule('generate-scheduled-batches', '5 19 * * *',
                          'select public.generate_scheduled_batches(7)');
    perform cron.schedule('close-past-deadline-batches', '*/5 * * * *',
                          'select public.close_past_deadline_batches()');
  end if;
end;
$$;

-- ───────────────────────── admin: reviewing cooks ─────────────────────────

create or replace function public.admin_review_cook(p_cook uuid, p_approve boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if p_approve then
    update public.cooks
       set status = 'approved', approved_at = now(), approved_by = auth.uid(), rejection_reason = null
     where id = p_cook;
  else
    if coalesce(trim(p_reason), '') = '' then
      raise exception 'REASON_REQUIRED' using errcode = 'P0001';
    end if;
    update public.cooks set status = 'rejected', rejection_reason = trim(p_reason) where id = p_cook;
  end if;
  if not found then
    raise exception 'COOK_NOT_FOUND' using errcode = 'P0002';
  end if;

  -- Push notification is sent in phase 5 from this outbox row.
  insert into public.notification_outbox (user_id, kind, payload)
  values (p_cook, 'cook_reviewed', jsonb_build_object('approved', p_approve, 'reason', p_reason));
end;
$$;

create or replace function public.admin_set_cook_verified(p_cook uuid, p_verified boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  update public.cooks set is_verified = p_verified where id = p_cook;
end;
$$;

-- Admins need to call a cook during review. Phones live only in auth.users.
create or replace function public.admin_get_phone(p_user uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return (select '+' || ltrim(phone, '+') from auth.users where id = p_user);
end;
$$;

-- The app shows admin tools only when this returns true (the database checks again anyway).
create or replace function public.am_i_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin();
$$;

revoke execute on function public.admin_review_cook(uuid, boolean, text) from public, anon;
revoke execute on function public.admin_set_cook_verified(uuid, boolean) from public, anon;
revoke execute on function public.admin_get_phone(uuid) from public, anon;
revoke execute on function public.am_i_admin() from public, anon;
grant execute on function public.admin_review_cook(uuid, boolean, text) to authenticated;
grant execute on function public.admin_set_cook_verified(uuid, boolean) to authenticated;
grant execute on function public.admin_get_phone(uuid) to authenticated;
grant execute on function public.am_i_admin() to authenticated;
