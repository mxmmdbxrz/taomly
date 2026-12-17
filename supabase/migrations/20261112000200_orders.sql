-- Phase 4: ordering (cash first; Click/Payme join in phase 6).
--
-- The app never sends prices. It sends batch ids + quantities; everything with
-- money is computed here, inside one transaction, from the database's own rows.

-- Live order updates in the apps (Realtime respects RLS).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.orders;
    exception when duplicate_object then null;
    end;
  end if;
end;
$$;

-- ───────────────────────── helpers ─────────────────────────

-- Platform commission, rounded half-up to whole so'm: 45 005 at 10% -> 4 501.
create or replace function private.commission_for(p_subtotal int, p_bps int)
returns int language sql immutable set search_path = '' as $$
  select ((p_subtotal::bigint * p_bps + 5000) / 10000)::int;
$$;

-- 6-character order code without look-alike characters (no O/0, I/1).
create or replace function private.new_order_code()
returns text language plpgsql volatile set search_path = '' as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
begin
  loop
    v_code := '';
    for i in 1 .. 6 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.orders where code = v_code);
  end loop;
  return v_code;
end;
$$;

-- Reads and checks a cart: [{"batch_id": "...", "qty": 2}, ...].
-- Raises a named error for anything a buyer could get wrong; never trusts prices.
create or replace function private.check_cart(p_items jsonb)
returns table (
  batch_id uuid, qty int, dish_id uuid, dish_name text, price int, cook_id uuid,
  ready_at timestamptz, offers_pickup boolean, offers_delivery boolean
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_count int;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_CART' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_items) > 20 then
    raise exception 'TOO_MANY_ITEMS' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) e
    where (e ->> 'qty') is null or (e ->> 'qty') !~ '^\d{1,3}$' or (e ->> 'qty')::int not between 1 and 50
       or (e ->> 'batch_id') is null or (e ->> 'batch_id') !~ '^[0-9a-f-]{36}$'
  ) then
    raise exception 'BAD_QUANTITY' using errcode = 'P0001';
  end if;
  if (select count(distinct e ->> 'batch_id') from jsonb_array_elements(p_items) e) <> jsonb_array_length(p_items) then
    raise exception 'DUPLICATE_ITEM' using errcode = 'P0001';
  end if;

  return query
    select b.id, (e ->> 'qty')::int, d.id, d.name, b.price, b.cook_id, b.ready_at, b.offers_pickup, b.offers_delivery
    from jsonb_array_elements(p_items) e
    join public.batches b on b.id = (e ->> 'batch_id')::uuid
    join public.dishes d on d.id = b.dish_id
    join public.cooks c on c.id = b.cook_id
    join public.profiles cp on cp.id = c.id
    where b.status = 'open'
      and b.order_deadline > now()
      and not d.is_hidden and not d.is_archived
      and c.status = 'approved' and not c.is_on_vacation
      and not cp.is_banned and cp.deletion_requested_at is null;

  get diagnostics v_count = row_count;
  if v_count <> jsonb_array_length(p_items) then
    raise exception 'BATCH_NOT_AVAILABLE' using errcode = 'P0001';
  end if;
end;
$$;

-- check_cart's rows kept in a jsonb variable, read back as a table.
create or replace function private.cart_rows(p_rows jsonb)
returns table (
  batch_id uuid, qty int, dish_id uuid, dish_name text, price int, cook_id uuid,
  ready_at timestamptz, offers_pickup boolean, offers_delivery boolean
)
language sql immutable set search_path = '' as $$
  select * from jsonb_to_recordset(coalesce(p_rows, '[]'::jsonb)) as x(
    batch_id uuid, qty int, dish_id uuid, dish_name text, price int, cook_id uuid,
    ready_at timestamptz, offers_pickup boolean, offers_delivery boolean);
$$;

-- Can this cook deliver to this point? Uses the cook's EXACT location (private).
create or replace function private.within_delivery_radius(p_cook uuid, p_point extensions.geography)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select extensions.st_dwithin(cp.location, p_point, c.delivery_radius_m)
       from public.cooks c join public.cook_private cp on cp.cook_id = c.id
      where c.id = p_cook),
    false);
$$;

-- ───────────────────────── quote (no changes, just prices) ─────────────────────────

create or replace function public.quote_order(
  p_items       jsonb,
  p_fulfillment public.fulfillment default 'pickup',
  p_address_id  uuid default null
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_rows jsonb;
  v_cook public.cooks;
  v_cook_count int;
  v_subtotal int;
  v_ready timestamptz;
  v_all_pickup boolean;
  v_all_delivery boolean;
  v_can_deliver boolean := null;  -- null = unknown (no address chosen yet)
  v_point extensions.geography;
  v_fee int;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;

  select jsonb_agg(to_jsonb(c)) into v_rows from private.check_cart(p_items) c;
  select count(distinct i.cook_id), sum(i.price * i.qty), max(i.ready_at), bool_and(i.offers_pickup), bool_and(i.offers_delivery)
    into v_cook_count, v_subtotal, v_ready, v_all_pickup, v_all_delivery
    from private.cart_rows(v_rows) i;
  if v_cook_count > 1 then
    raise exception 'MULTIPLE_COOKS' using errcode = 'P0001';
  end if;

  select c.* into v_cook from public.cooks c where c.id = (select i.cook_id from private.cart_rows(v_rows) i limit 1);

  if p_address_id is not null then
    select a.location into v_point from public.addresses a where a.id = p_address_id and a.user_id = v_uid;
    if v_point is null then
      raise exception 'ADDRESS_NOT_FOUND' using errcode = 'P0001';
    end if;
    v_can_deliver := v_all_delivery and v_cook.offers_delivery and private.within_delivery_radius(v_cook.id, v_point);
  end if;

  v_fee := case when p_fulfillment = 'delivery' then v_cook.delivery_fee else 0 end;

  return jsonb_build_object(
    'cook_id', v_cook.id,
    'cook_name', v_cook.display_name,
    'subtotal', v_subtotal,
    'delivery_fee', v_fee,
    'total', v_subtotal + v_fee,
    'ready_at', v_ready,
    'can_pickup', v_all_pickup and v_cook.offers_pickup,
    'offers_delivery', v_all_delivery and v_cook.offers_delivery,
    'can_deliver', v_can_deliver
  );
end;
$$;

-- ───────────────────────── place order ─────────────────────────

create or replace function public.place_order(
  p_items           jsonb,
  p_fulfillment     public.fulfillment,
  p_address_id      uuid,
  p_slot_start      timestamptz,
  p_note            text,
  p_payment_method  public.pay_method,
  p_idempotency_key uuid
) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_rows jsonb;
  v_existing public.orders;
  v_settings public.platform_settings;
  v_cook public.cooks;
  v_cook_count int;
  v_subtotal int;
  v_ready timestamptz;
  v_all_pickup boolean;
  v_all_delivery boolean;
  v_address public.addresses;
  v_snapshot jsonb;
  v_fee int := 0;
  v_commission int;
  v_earliest timestamptz;
  v_order public.orders;
  r record;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if exists (select 1 from public.profiles where id = v_uid and (is_banned or deletion_requested_at is not null)) then
    raise exception 'ACCOUNT_BLOCKED' using errcode = 'P0001';
  end if;
  if p_idempotency_key is null then
    raise exception 'BAD_REQUEST' using errcode = 'P0001';
  end if;

  -- Double tap / network retry: return the order that was already created.
  select * into v_existing from public.orders where buyer_id = v_uid and idempotency_key = p_idempotency_key;
  if found then
    return v_existing;
  end if;

  if p_payment_method <> 'cash' then
    raise exception 'PAYMENT_METHOD_UNAVAILABLE' using errcode = 'P0001';  -- Click/Payme: phase 6
  end if;

  select * into v_settings from public.platform_settings where id;
  if (select count(*) from public.orders
       where buyer_id = v_uid and payment_method = 'cash'
         and status in ('placed', 'accepted', 'cooking', 'ready', 'on_the_way')) >= v_settings.max_open_cash_orders then
    raise exception 'TOO_MANY_OPEN_ORDERS' using errcode = 'P0001';
  end if;

  -- Validate the cart (availability, quantities) and keep the checked rows.
  select jsonb_agg(to_jsonb(c)) into v_rows from private.check_cart(p_items) c;

  select count(distinct i.cook_id), sum(i.price * i.qty), max(i.ready_at), bool_and(i.offers_pickup), bool_and(i.offers_delivery)
    into v_cook_count, v_subtotal, v_ready, v_all_pickup, v_all_delivery
    from private.cart_rows(v_rows) i;
  if v_cook_count > 1 then
    raise exception 'MULTIPLE_COOKS' using errcode = 'P0001';
  end if;

  select c.* into v_cook from public.cooks c where c.id = (select i.cook_id from private.cart_rows(v_rows) i limit 1);
  if v_cook.id = v_uid then
    raise exception 'CANNOT_ORDER_OWN' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.blocks
              where (blocker_id = v_uid and blocked_id = v_cook.id) or (blocker_id = v_cook.id and blocked_id = v_uid)) then
    raise exception 'BLOCKED' using errcode = 'P0001';
  end if;

  -- Pickup or delivery?
  if p_fulfillment = 'pickup' then
    if not (v_all_pickup and v_cook.offers_pickup) then
      raise exception 'PICKUP_NOT_OFFERED' using errcode = 'P0001';
    end if;
  else
    if not (v_all_delivery and v_cook.offers_delivery) then
      raise exception 'DELIVERY_NOT_OFFERED' using errcode = 'P0001';
    end if;
    select * into v_address from public.addresses where id = p_address_id and user_id = v_uid;
    if not found then
      raise exception 'ADDRESS_NOT_FOUND' using errcode = 'P0001';
    end if;
    if not private.within_delivery_radius(v_cook.id, v_address.location) then
      raise exception 'OUTSIDE_DELIVERY_RADIUS' using errcode = 'P0001';
    end if;
    v_fee := v_cook.delivery_fee;
    v_snapshot := jsonb_build_object(
      'label', v_address.label, 'line', v_address.address_line, 'apartment', v_address.apartment,
      'entrance', v_address.entrance, 'floor', v_address.floor, 'landmark', v_address.landmark,
      'lat', v_address.lat, 'lng', v_address.lng);
  end if;

  -- Time slot: 30-minute slots, from when the food is ready, up to 4 hours later.
  v_earliest := greatest(v_ready, now());
  if p_slot_start is null
     or extract(second from p_slot_start) <> 0
     or extract(minute from p_slot_start)::int % 30 <> 0
     or p_slot_start + interval '30 minutes' <= v_earliest
     or p_slot_start > v_earliest + interval '4 hours' then
    raise exception 'BAD_SLOT' using errcode = 'P0001';
  end if;

  -- Take the portions. One UPDATE per batch, in a fixed order (no deadlocks).
  -- "portions_left >= qty" inside the UPDATE is what makes overselling impossible:
  -- two buyers racing for the last portion are serialized by the row lock, and the
  -- second one finds 0 left.
  for r in select * from private.cart_rows(v_rows) order by batch_id loop
    update public.batches b
       set portions_left = b.portions_left - r.qty
     where b.id = r.batch_id and b.portions_left >= r.qty and b.status = 'open' and b.order_deadline > now();
    if not found then
      raise exception 'SOLD_OUT' using errcode = 'P0001', detail = r.batch_id::text;
    end if;
  end loop;

  v_commission := private.commission_for(v_subtotal, v_settings.commission_bps);

  insert into public.orders (
    code, buyer_id, cook_id, idempotency_key, status, fulfillment, delivery_address,
    slot_start, slot_end, buyer_note, subtotal, delivery_fee, total,
    commission_bps, commission_amount, cook_earnings, payment_method, payment_status, placed_at
  ) values (
    private.new_order_code(), v_uid, v_cook.id, p_idempotency_key, 'placed', p_fulfillment, v_snapshot,
    p_slot_start, p_slot_start + interval '30 minutes', nullif(trim(p_note), ''),
    v_subtotal, v_fee, v_subtotal + v_fee,
    v_settings.commission_bps, v_commission, v_subtotal - v_commission + v_fee,
    'cash', 'unpaid', now()
  ) returning * into v_order;

  insert into public.order_items (order_id, batch_id, dish_id, dish_name, unit_price, quantity, line_total)
  select v_order.id, i.batch_id, i.dish_id, i.dish_name, i.price, i.qty, i.price * i.qty from private.cart_rows(v_rows) i;

  insert into public.order_events (order_id, from_status, to_status, actor_id, actor_role)
  values (v_order.id, null, 'placed', v_uid, 'buyer');

  insert into public.notification_outbox (user_id, kind, payload)
  values (v_cook.id, 'new_order', jsonb_build_object('order_id', v_order.id, 'code', v_order.code));

  return v_order;
end;
$$;

-- ───────────────────────── status changes ─────────────────────────

-- The rule table (mirrored in packages/shared/src/orderStatus.ts for the buttons).
create or replace function private.transition_rule(
  p_from public.order_status, p_to public.order_status, p_role text, p_fulfillment public.fulfillment
) returns table (allowed boolean, needs_reason boolean)
language sql immutable set search_path = '' as $$
  select true, r.needs_reason
  from (values
    ('pending_payment', 'placed',     '{system}',              null,       false),
    ('pending_payment', 'expired',    '{system}',              null,       false),
    ('pending_payment', 'cancelled',  '{buyer,admin}',         null,       false),
    ('placed',          'accepted',   '{cook}',                null,       false),
    ('placed',          'rejected',   '{cook}',                null,       true),
    ('placed',          'cancelled',  '{buyer,system,admin}',  null,       false),
    ('accepted',        'cooking',    '{cook}',                null,       false),
    ('accepted',        'cancelled',  '{cook,admin}',          null,       true),
    ('cooking',         'ready',      '{cook}',                null,       false),
    ('cooking',         'cancelled',  '{cook,admin}',          null,       true),
    ('ready',           'on_the_way', '{cook}',                'delivery', false),
    ('ready',           'delivered',  '{cook}',                'pickup',   false),
    ('ready',           'cancelled',  '{cook,admin}',          null,       true),
    ('on_the_way',      'delivered',  '{cook}',                null,       false),
    ('on_the_way',      'cancelled',  '{cook,admin}',          null,       true)
  ) as r(from_s, to_s, roles, only_for, needs_reason)
  where r.from_s = p_from::text and r.to_s = p_to::text
    and p_role = any (r.roles::text[])
    and (r.only_for is null or r.only_for = p_fulfillment::text);
$$;

-- Applies an already-authorized change and all its side effects. Internal only.
create or replace function private.apply_transition(
  p_order uuid, p_to public.order_status, p_role text, p_actor uuid, p_reason text
) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders;
  v_final boolean := p_to in ('delivered', 'rejected', 'cancelled', 'expired');
  v_from public.order_status;
begin
  select * into v_order from public.orders where id = p_order for update;
  v_from := v_order.status;

  update public.orders set
    status        = p_to,
    accepted_at   = case when p_to = 'accepted' then now() else accepted_at end,
    placed_at     = case when p_to = 'placed' and placed_at is null then now() else placed_at end,
    delivered_at  = case when p_to = 'delivered' then now() else delivered_at end,
    closed_at     = case when v_final then now() else closed_at end,
    cancel_reason = case when p_to in ('rejected', 'cancelled', 'expired') then nullif(trim(p_reason), '') else cancel_reason end,
    payment_status = case
      when p_to in ('rejected', 'cancelled', 'expired') and payment_status = 'paid' then 'refund_pending'::public.pay_status
      else payment_status end
  where id = p_order
  returning * into v_order;

  -- Not happening after all: give the portions back.
  if p_to in ('rejected', 'cancelled', 'expired') then
    update public.batches b
       set portions_left = least(b.portions_total, b.portions_left + i.quantity)
      from public.order_items i
     where i.order_id = p_order and i.batch_id = b.id;

    if v_order.payment_status = 'refund_pending' then
      insert into public.refunds (order_id, amount, reason)
      values (p_order, v_order.total, coalesce(nullif(trim(p_reason), ''), p_to::text));
    end if;
  end if;

  -- Delivered: settle money with the cook.
  if p_to = 'delivered' then
    if v_order.payment_method = 'cash' then
      -- The cook holds the cash, including our commission: they owe it to us.
      if v_order.commission_amount > 0 then
        insert into public.ledger_entries (cook_id, type, amount, order_id, note)
        values (v_order.cook_id, 'cash_commission', -v_order.commission_amount, p_order, 'Commission on cash order');
      end if;
    elsif v_order.payment_status = 'paid' then
      -- We hold the money: we owe the cook their earnings.
      insert into public.ledger_entries (cook_id, type, amount, order_id, note)
      values (v_order.cook_id, 'order_earning', v_order.cook_earnings, p_order, 'Online order');
    end if;
    update public.cooks set completed_orders = completed_orders + 1 where id = v_order.cook_id;
  end if;

  insert into public.order_events (order_id, from_status, to_status, actor_id, actor_role, reason)
  values (p_order, v_from, p_to, p_actor, p_role, nullif(trim(p_reason), ''));

  -- Tell the other side (push delivery arrives in phase 5).
  insert into public.notification_outbox (user_id, kind, payload)
  select u, 'order_status', jsonb_build_object('order_id', p_order, 'code', v_order.code, 'status', p_to)
  from unnest(array[v_order.buyer_id, v_order.cook_id]) as u
  where u is not null and u is distinct from p_actor;

  return v_order;
end;
$$;
revoke all on function private.apply_transition(uuid, public.order_status, text, uuid, text) from public;

-- What the apps call: checks who you are for this order and whether the move is allowed.
create or replace function public.transition_order(p_order uuid, p_to public.order_status, p_reason text default null)
returns public.orders
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_order public.orders;
  v_role text;
  v_rule record;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  select * into v_order from public.orders where id = p_order for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND' using errcode = 'P0002';
  end if;

  v_role := case
    when v_order.buyer_id = v_uid then 'buyer'
    when v_order.cook_id = v_uid and v_order.status <> 'pending_payment' then 'cook'
    when private.is_admin() then 'admin'
  end;
  if v_role is null then
    raise exception 'ORDER_NOT_FOUND' using errcode = 'P0002';  -- don't reveal other people's orders
  end if;

  select * into v_rule from private.transition_rule(v_order.status, p_to, v_role, v_order.fulfillment);
  if not found then
    raise exception 'TRANSITION_NOT_ALLOWED' using errcode = 'P0001',
      detail = format('%s -> %s by %s', v_order.status, p_to, v_role);
  end if;
  if v_rule.needs_reason and coalesce(trim(p_reason), '') = '' then
    raise exception 'REASON_REQUIRED' using errcode = 'P0001';
  end if;

  return private.apply_transition(p_order, p_to, v_role, v_uid, p_reason);
end;
$$;

-- ───────────────────────── server jobs ─────────────────────────

-- Every minute: unpaid online orders expire; orders the cook ignores get cancelled.
create or replace function public.expire_stale_orders()
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_timeout int := (select accept_timeout_minutes from public.platform_settings where id);
  v_count int := 0;
  o record;
begin
  for o in
    select id, status from public.orders
     where (status = 'pending_payment' and payment_expires_at < now())
        or (status = 'placed' and placed_at < now() - make_interval(mins => v_timeout))
     for update skip locked
  loop
    perform private.apply_transition(
      o.id,
      case when o.status = 'pending_payment' then 'expired'::public.order_status else 'cancelled'::public.order_status end,
      'system', null,
      case when o.status = 'placed' then 'not_accepted_in_time' end);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke execute on function public.expire_stale_orders() from public, anon, authenticated;
grant execute on function public.expire_stale_orders() to service_role;

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.schedule('expire-stale-orders', '* * * * *', 'select public.expire_stale_orders()');
  end if;
end;
$$;

-- ───────────────────────── contact + earnings ─────────────────────────

-- The other side's phone (and the cook's exact address for an accepted pickup order).
create or replace function public.get_order_contact(p_order uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_order public.orders;
  v_other uuid;
  v_address jsonb := null;
begin
  select * into v_order from public.orders where id = p_order;
  if not found or v_uid is null then
    raise exception 'ORDER_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_order.buyer_id = v_uid then
    -- The buyer gets the cook's phone and address only once the cook accepted.
    if v_order.status not in ('accepted', 'cooking', 'ready', 'on_the_way', 'delivered') then
      return jsonb_build_object('phone', null, 'pickup_address', null);
    end if;
    v_other := v_order.cook_id;
    if v_order.fulfillment = 'pickup' and v_order.status <> 'delivered' then
      select jsonb_build_object('line', cp.address_line, 'apartment', cp.apartment, 'landmark', cp.landmark,
                                'lat', cp.lat, 'lng', cp.lng)
        into v_address from public.cook_private cp where cp.cook_id = v_order.cook_id;
    end if;
  elsif v_order.cook_id = v_uid and v_order.status <> 'pending_payment' then
    v_other := v_order.buyer_id;
  else
    raise exception 'ORDER_NOT_FOUND' using errcode = 'P0002';
  end if;

  return jsonb_build_object(
    'phone', (select '+' || ltrim(u.phone, '+') from auth.users u where u.id = v_other),
    'name', (select p.full_name from public.profiles p where p.id = v_other),
    'pickup_address', v_address);
end;
$$;

-- Cook dashboard numbers (Tashkent calendar): today, this week (from Monday), this month, plus balance.
create or replace function public.my_earnings()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_today timestamptz := date_trunc('day', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent';
  v_week timestamptz := date_trunc('week', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent';
  v_month timestamptz := date_trunc('month', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent';
begin
  if v_uid is null or not exists (select 1 from public.cooks where id = v_uid) then
    raise exception 'NOT_A_COOK' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'today', (select private.earnings_period(v_uid, v_today)),
    'week',  (select private.earnings_period(v_uid, v_week)),
    'month', (select private.earnings_period(v_uid, v_month)),
    'balance', (select coalesce(sum(amount), 0) from public.ledger_entries where cook_id = v_uid),
    'commission_bps', (select commission_bps from public.platform_settings where id)
  );
end;
$$;

create or replace function private.earnings_period(p_cook uuid, p_from timestamptz)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'orders', count(*),
    'sales', coalesce(sum(o.total), 0),
    'commission', coalesce(sum(o.commission_amount), 0),
    'earnings', coalesce(sum(o.cook_earnings), 0),
    'cash', coalesce(sum(o.total) filter (where o.payment_method = 'cash'), 0)
  )
  from public.orders o
  where o.cook_id = p_cook and o.status = 'delivered' and o.delivered_at >= p_from;
$$;

-- ───────────────────────── grants ─────────────────────────

revoke all on function private.check_cart(jsonb) from public;
revoke all on function private.cart_rows(jsonb) from public;
revoke all on function private.within_delivery_radius(uuid, extensions.geography) from public;
revoke all on function private.earnings_period(uuid, timestamptz) from public;

revoke execute on function public.quote_order(jsonb, public.fulfillment, uuid) from public, anon;
revoke execute on function public.place_order(jsonb, public.fulfillment, uuid, timestamptz, text, public.pay_method, uuid) from public, anon;
revoke execute on function public.transition_order(uuid, public.order_status, text) from public, anon;
revoke execute on function public.get_order_contact(uuid) from public, anon;
revoke execute on function public.my_earnings() from public, anon;

grant execute on function public.quote_order(jsonb, public.fulfillment, uuid) to authenticated;
grant execute on function public.place_order(jsonb, public.fulfillment, uuid, timestamptz, text, public.pay_method, uuid) to authenticated;
grant execute on function public.transition_order(uuid, public.order_status, text) to authenticated;
grant execute on function public.get_order_contact(uuid) to authenticated;
grant execute on function public.my_earnings() to authenticated;
