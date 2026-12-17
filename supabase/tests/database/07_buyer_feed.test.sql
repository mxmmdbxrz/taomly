-- Phase 3: nearby_feed (home list) and nearby_cooks (map).
begin;
\ir _helpers.psql
select plan(21);

select tests.create_user('near');
select tests.create_user('far');
select tests.create_user('pend');
select tests.create_user('vac');
select tests.create_user('buyer');

create temp table d as
select tests.make_cook('near')            as near_dish,
       tests.make_cook('far')             as far_dish,
       tests.make_cook('pend', 'pending') as pend_dish,
       tests.make_cook('vac')             as vac_dish;
grant select on d to anon, authenticated;

update cooks set public_lat = 41.60 where id = tests.id('far');          -- ~33 km north
update cooks set is_on_vacation = true where id = tests.id('vac');

-- A hidden dish of the near cook, with an open batch: must never show.
insert into dishes (id, cook_id, category_id, name, allergens, price, is_hidden)
values ('30000000-0000-4000-8000-000000000001', tests.id('near'), (select min(id) from categories), 'Hidden', '{}', 40000, true);

-- Batches (inserted by the "server", so the app-level trigger checks are skipped).
create temp table b (name text primary key, id uuid);
grant select on b to anon, authenticated;
with ins as (
  insert into batches (dish_id, cook_id, price, portions_total, portions_left, ready_at, order_deadline, offers_pickup, offers_delivery)
  select x.dish, x.cook, 40000, 10, x.left_, now() + interval '3 hours', now() + x.deadline, true, true
  from (values
    ('good',    (select near_dish from d), tests.id('near'), 5, interval '2 hours'),
    ('soldout', (select near_dish from d), tests.id('near'), 0, interval '2 hours'),
    ('late',    (select near_dish from d), tests.id('near'), 5, interval '-1 hour'),
    ('hidden',  '30000000-0000-4000-8000-000000000001'::uuid, tests.id('near'), 5, interval '2 hours'),
    ('far',     (select far_dish from d),  tests.id('far'),  5, interval '2 hours'),
    ('pend',    (select pend_dish from d), tests.id('pend'), 5, interval '2 hours'),
    ('vac',     (select vac_dish from d),  tests.id('vac'),  5, interval '2 hours')
  ) as x(name, dish, cook, left_, deadline)
  returning id, portions_left, order_deadline, dish_id, cook_id
)
select 1;
insert into b
select case
         when bt.cook_id = tests.id('far') then 'far'
         when bt.cook_id = tests.id('pend') then 'pend'
         when bt.cook_id = tests.id('vac') then 'vac'
         when bt.dish_id = '30000000-0000-4000-8000-000000000001' then 'hidden'
         when bt.portions_left = 0 then 'soldout'
         when bt.order_deadline < now() then 'late'
         else 'good'
       end, bt.id
from batches bt
where bt.cook_id in (tests.id('near'), tests.id('far'), tests.id('pend'), tests.id('vac'));  -- not the demo (seed) batches

-- ── home feed, as a visitor ──
select tests.login_anon();
select is((select array_agg(batch_id) from nearby_feed(41.30, 69.24)), array[(select id from b where name = 'good')],
  'only the open, in-stock, visible batch of an approved nearby cook is shown');
select ok((select distance_m < 50 from nearby_feed(41.30, 69.24)), 'distance is returned in metres');
select is((select count(*)::int from nearby_feed(41.30, 69.24, 40000) where cook_id = tests.id('far')), 1,
  'a far cook appears when the radius is large enough');
select is((select count(*)::int from nearby_feed(41.30, 69.24, 10000) where cook_id = tests.id('far')), 0,
  'a far cook is hidden with the normal radius');

select is((select count(*)::int from nearby_feed(41.30, 69.24, p_category_ids => array[(select max(id) from categories)]::smallint[])), 0,
  'category filter excludes other categories');
select is((select count(*)::int from nearby_feed(41.30, 69.24, p_max_price => 30000)), 0, 'max price filter');
select is((select count(*)::int from nearby_feed(41.30, 69.24, p_max_price => 40000)), 1, 'max price is inclusive');

select is((select count(*)::int from nearby_feed(41.30, 69.24, p_search => 'PLOV')), 1, 'search is case-insensitive');
select is((select count(*)::int from nearby_feed(41.30, 69.24, p_search => 'manti')), 0, 'search excludes non-matches');
select is((select count(*)::int from nearby_feed(41.30, 69.24, p_search => '%')), 0, 'a % typed by the user is not a wildcard');
select is((select count(*)::int from nearby_feed(41.30, 69.24, p_search => 'cook near')), 1, 'search also matches the kitchen name');

select is((select count(*)::int from nearby_feed(41.30, 69.24, p_fulfillment => 'delivery')), 0,
  'no delivery results when the cook does not deliver');
reset role;

update cooks set offers_delivery = true, delivery_radius_m = 3000 where id = tests.id('near');
select tests.login_anon();
select is((select count(*)::int from nearby_feed(41.30, 69.24, p_fulfillment => 'delivery')), 1,
  'delivery results inside the cook''s delivery radius');
select is((select count(*)::int from nearby_feed(41.33, 69.24, p_fulfillment => 'delivery')), 0,
  'no delivery 3.3 km away when the cook delivers 3 km');
select is((select count(*)::int from nearby_feed(41.33, 69.24, p_fulfillment => 'pickup')), 1,
  'pickup is still offered there');
select is((select can_deliver from nearby_feed(41.30, 69.24)), true, 'can_deliver tells the app delivery is possible');
select is((select count(*)::int from nearby_feed(41.30, 69.24, p_min_rating => 4.5)), 0, 'rating filter');
reset role;

-- ── a buyer who blocked the cook ──
insert into blocks (blocker_id, blocked_id) values (tests.id('buyer'), tests.id('near'));
select tests.login('buyer');
select is((select count(*)::int from nearby_feed(41.30, 69.24)), 0, 'blocked kitchens disappear from the feed');
reset role;

-- ── map ──
select tests.login_anon();
select is((select array_agg(cook_id) from nearby_cooks(41.30, 69.24)), array[tests.id('near')],
  'the map shows approved cooks who are not on vacation');
select is((select open_batches from nearby_cooks(41.30, 69.24)), 1, 'the map knows how many dishes are on sale');
select ok((select lat = 41.30 from nearby_cooks(41.30, 69.24)), 'the map gets the public (shifted) point, not the private one');
reset role;

select * from finish();
rollback;
