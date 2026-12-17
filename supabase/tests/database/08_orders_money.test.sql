-- Phase 4: quote_order, place_order (money + overselling), transition_order, expiry, contact, earnings.
begin;
\ir _helpers.psql
select plan(41);

select tests.create_user('buyer');
select tests.create_user('buyer2');
select tests.create_user('cook');
select tests.create_user('cook2');

create temp table v (k text primary key, id uuid);
grant all on v to authenticated;

-- Cook 1: pickup + delivery up to 3 km for 10 000. Exact home: 41.301, 69.241 (make_cook).
insert into v values ('dish1', tests.make_cook('cook')), ('dish2', tests.make_cook('cook2'));
update cooks set offers_delivery = true, delivery_radius_m = 3000, delivery_fee = 10000 where id = tests.id('cook');

-- A price that makes the 10% commission end in .5 (rounding check): 45 005 -> 4 500.5 -> 4 501.
insert into batches (dish_id, cook_id, price, portions_total, portions_left, ready_at, order_deadline, offers_pickup, offers_delivery)
values ((select id from v where k = 'dish1'), tests.id('cook'), 45005, 5, 5, now() + interval '1 hour', now() + interval '3 hours', true, true),
       ((select id from v where k = 'dish2'), tests.id('cook2'), 30000, 5, 5, now() + interval '1 hour', now() + interval '3 hours', true, false);
insert into v select 'b1', id from batches where cook_id = tests.id('cook');
insert into v select 'b2', id from batches where cook_id = tests.id('cook2');

insert into addresses (id, user_id, label, address_line, lat, lng)
values ('40000000-0000-4000-8000-000000000001', tests.id('buyer'), 'home', 'Near street 1', 41.302, 69.242),   -- ~150 m
       ('40000000-0000-4000-8000-000000000002', tests.id('buyer'), 'work', 'Far street 9',  41.350, 69.240);   -- ~5.4 km

-- A valid 30-minute slot: on the hour, after the food is ready (now + 1 h).
create temp table s as select date_trunc('hour', now() + interval '2 hours') as slot;
grant select on s to authenticated;

create function pg_temp.cart(p_batch text, p_qty int) returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('batch_id', (select id from v where k = p_batch), 'qty', p_qty));
$$;

-- ── who may order ──
select tests.login_anon();
select throws_ok($$ select place_order(pg_temp.cart('b1', 1), 'pickup', null, (select slot from s), null, 'cash', gen_random_uuid()) $$,
  '42501', null, 'visitors cannot place orders');
reset role;

-- ── quote ──
select tests.login('buyer');
select is((quote_order(pg_temp.cart('b1', 2)) ->> 'subtotal')::int, 90010, 'quote: subtotal is price x quantity');
select is((quote_order(pg_temp.cart('b1', 2), 'delivery', '40000000-0000-4000-8000-000000000001') ->> 'total')::int, 100010,
  'quote: delivery adds the cook''s fee');
select is((quote_order(pg_temp.cart('b1', 1), 'pickup', '40000000-0000-4000-8000-000000000001') ->> 'can_deliver')::boolean, true,
  'quote: delivery possible 150 m away');
select is((quote_order(pg_temp.cart('b1', 1), 'pickup', '40000000-0000-4000-8000-000000000002') ->> 'can_deliver')::boolean, false,
  'quote: no delivery 5 km away (radius 3 km)');

-- ── placing ──
insert into v select 'o1', (place_order(pg_temp.cart('b1', 1), 'pickup', null, (select slot from s), ' Eshik kodi 12 ', 'cash',
  '11111111-1111-4111-8111-111111111111')).id;
reset role;

select is((select status::text from orders where id = (select id from v where k = 'o1')), 'placed', 'a cash order starts as placed');
select is((select subtotal from orders where id = (select id from v where k = 'o1')), 45005, 'subtotal comes from the database price');
select is((select commission_amount from orders where id = (select id from v where k = 'o1')), 4501,
  '10% commission rounds half up (4 500.5 -> 4 501)');
select is((select cook_earnings from orders where id = (select id from v where k = 'o1')), 40504, 'cook earnings = subtotal - commission');
select is((select buyer_note from orders where id = (select id from v where k = 'o1')), 'Eshik kodi 12', 'the note is trimmed');
select is((select portions_left from batches where id = (select id from v where k = 'b1')), 4, 'ordering takes the portions');
select is((select dish_name || ':' || quantity from order_items where order_id = (select id from v where k = 'o1')),
  'Plov of cook:1', 'order items keep a snapshot of the dish name');

select tests.login('buyer');
select is((place_order(pg_temp.cart('b1', 1), 'pickup', null, (select slot from s), null, 'cash',
  '11111111-1111-4111-8111-111111111111')).id, (select id from v where k = 'o1'),
  'the same idempotency key returns the same order (double tap)');
select is((select portions_left from batches where id = (select id from v where k = 'b1')), 4, '... and takes no extra portions');

select throws_ok($$ select place_order(pg_temp.cart('b1', 5), 'pickup', null, (select slot from s), null, 'cash', gen_random_uuid()) $$,
  'P0001', 'SOLD_OUT', 'cannot order more portions than are left');
select is((select portions_left from batches where id = (select id from v where k = 'b1')), 4, 'a failed order takes nothing');
select throws_ok(
  $$ select place_order(pg_temp.cart('b1', 1) || pg_temp.cart('b2', 1), 'pickup', null, (select slot from s), null, 'cash', gen_random_uuid()) $$,
  'P0001', 'MULTIPLE_COOKS', 'one cook per order');
select throws_ok(
  $$ select place_order(pg_temp.cart('b1', 1), 'pickup', null, (select slot from s) + interval '15 minutes', null, 'cash', gen_random_uuid()) $$,
  'P0001', 'BAD_SLOT', 'slots start on :00 or :30');
select throws_ok(
  $$ select place_order(pg_temp.cart('b1', 1), 'pickup', null, (select slot from s) + interval '1 day', null, 'cash', gen_random_uuid()) $$,
  'P0001', 'BAD_SLOT', 'slots must be within 4 hours of ready time');
select throws_ok(
  $$ select place_order(pg_temp.cart('b1', 1), 'delivery', '40000000-0000-4000-8000-000000000002', (select slot from s), null, 'cash', gen_random_uuid()) $$,
  'P0001', 'OUTSIDE_DELIVERY_RADIUS', 'delivery is refused outside the cook''s radius');
select throws_ok(
  $$ select place_order(pg_temp.cart('b1', 1), 'pickup', null, (select slot from s), null, 'payme', gen_random_uuid()) $$,
  'P0001', 'PAYMENT_METHOD_UNAVAILABLE', 'online payment is not switched on yet');
select throws_ok(
  $$ select place_order(pg_temp.cart('b2', 1), 'delivery', '40000000-0000-4000-8000-000000000001', (select slot from s), null, 'cash', gen_random_uuid()) $$,
  'P0001', 'DELIVERY_NOT_OFFERED', 'delivery is refused when the batch is pickup-only');

insert into v select 'o2', (place_order(pg_temp.cart('b1', 2), 'delivery', '40000000-0000-4000-8000-000000000001',
  (select slot from s), null, 'cash', gen_random_uuid())).id;
reset role;
select is((select total from orders where id = (select id from v where k = 'o2')), 100010, 'delivery order total includes the fee');
select is((select delivery_address ->> 'line' from orders where id = (select id from v where k = 'o2')), 'Near street 1',
  'the delivery address is copied into the order');

select tests.login('cook');
select throws_ok($$ select place_order(pg_temp.cart('b1', 1), 'pickup', null, (select slot from s), null, 'cash', gen_random_uuid()) $$,
  'P0001', 'CANNOT_ORDER_OWN', 'cooks cannot order their own food');
reset role;

-- ── status changes ──
select tests.login('buyer');
select throws_ok($$ select transition_order((select id from v where k = 'o1'), 'accepted') $$,
  'P0001', 'TRANSITION_NOT_ALLOWED', 'a buyer cannot accept their own order');
reset role;
select tests.login('buyer2');
select throws_ok($$ select transition_order((select id from v where k = 'o1'), 'cancelled') $$,
  'P0002', 'ORDER_NOT_FOUND', 'strangers cannot touch an order (and learn nothing about it)');
reset role;

select tests.login('cook');
select throws_ok($$ select transition_order((select id from v where k = 'o1'), 'rejected', '  ') $$,
  'P0001', 'REASON_REQUIRED', 'rejecting needs a reason');
select is((transition_order((select id from v where k = 'o1'), 'accepted')).status::text, 'accepted', 'the cook accepts');
reset role;
select tests.login('buyer');
select throws_ok($$ select transition_order((select id from v where k = 'o1'), 'cancelled') $$,
  'P0001', 'TRANSITION_NOT_ALLOWED', 'the buyer cannot cancel after the cook accepted');
reset role;
select tests.login('cook');
select transition_order((select id from v where k = 'o1'), 'cooking');
select transition_order((select id from v where k = 'o1'), 'ready');
select throws_ok($$ select transition_order((select id from v where k = 'o1'), 'on_the_way') $$,
  'P0001', 'TRANSITION_NOT_ALLOWED', 'pickup orders skip "on the way"');
select is((transition_order((select id from v where k = 'o1'), 'delivered')).status::text, 'delivered', 'handed over');
select alike((get_order_contact((select id from v where k = 'o1')) ->> 'phone'), '+998%', 'the cook sees the buyer''s phone');
select is((my_earnings() -> 'today' ->> 'earnings')::int, 40504, 'earnings today = cook_earnings of delivered orders');
select is((my_earnings() ->> 'balance')::int, -4501, 'a cash order leaves the cook owing the commission');
reset role;

select is((select count(*)::int from order_events where order_id = (select id from v where k = 'o1')), 5,
  'every step is recorded (placed, accepted, cooking, ready, delivered)');
select is((select completed_orders from cooks where id = tests.id('cook')), 1, 'the kitchen''s completed-orders count goes up');

-- buyer cancels the delivery order before acceptance -> portions come back
select tests.login('buyer');
select is((get_order_contact((select id from v where k = 'o2')) ->> 'phone'), null,
  'the buyer does not get the cook''s phone before the cook accepts');
select transition_order((select id from v where k = 'o2'), 'cancelled');
reset role;
select is((select portions_left from batches where id = (select id from v where k = 'b1')), 4,
  'cancelling gives the portions back (4 again after 2 were taken)');

-- ── the cook ignores an order ──
select tests.login('buyer');
insert into v select 'o3', (place_order(pg_temp.cart('b1', 1), 'pickup', null, (select slot from s), null, 'cash', gen_random_uuid())).id;
select throws_ok($$ select expire_stale_orders() $$, '42501', null, 'apps cannot run the expiry job');
reset role;
update orders set placed_at = now() - interval '1 hour' where id = (select id from v where k = 'o3');
select expire_stale_orders();
select is((select status::text || ':' || cancel_reason from orders where id = (select id from v where k = 'o3')),
  'cancelled:not_accepted_in_time', 'orders not accepted in time are cancelled automatically');

select * from finish();
rollback;
