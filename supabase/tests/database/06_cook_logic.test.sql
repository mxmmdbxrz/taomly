-- Phase 2: cook applications, admin review, batch rules, weekly schedule.
begin;
\ir _helpers.psql
select plan(30);

select tests.create_user('admin');
select tests.make_admin('admin');
select tests.create_user('alisher');     -- will apply to be a cook
select tests.create_user('outsider');    -- applies from outside Samarkand
select tests.create_user('anywhere');    -- applies from far away while the limit is off
select tests.create_user('buyer');

-- The launch area (Samarkand) only counts once the admin switches it on.
update platform_settings set enforce_service_area = true;

-- ── applying ──
select tests.login_anon();
select throws_ok(
  $$ select submit_cook_application('X', null, (select min(id) from districts), 'Street 1', null, null, 39.65, 66.97, true, false, 0) $$,
  '42501', null, 'visitors cannot apply');
reset role;

select tests.login('alisher');
select is(
  (select status::text from submit_cook_application('Alisher oshxonasi', 'Uy taomlari', (select min(id) from districts),
     'Registon ko‘chasi, 21-uy', '15', 'Bozor orqasida', 39.6512, 66.9690, true, true, 10000)),
  'pending', 'a user inside Samarkand can apply; the application starts as pending');
select throws_ok(
  $$ select submit_cook_application('Again', null, (select min(id) from districts), 'Street 1', null, null, 39.65, 66.97, true, false, 0) $$,
  'P0001', 'ALREADY_APPLIED', 'cannot apply twice while pending');
select throws_ok($$ select publish_my_schedule() $$, '42501', null, 'a pending cook cannot publish batches');
select is(am_i_admin(), false, 'a cook is not an admin');
reset role;

select ok(
  (select extensions.st_distance(c.public_location, p.location) between 140 and 360
     from cooks c join cook_private p on p.cook_id = c.id where c.id = tests.id('alisher')),
  'the public map point is 150-350 m away from the real address');
select is((select delivery_fee from cooks where id = tests.id('alisher')), 10000, 'delivery fee is saved');
select is((select payload ->> 'name' from notification_outbox where user_id = tests.id('admin') and kind = 'cook_applied'),
  'Alisher oshxonasi', 'admins are alerted about a new application');

select tests.login('outsider');
select throws_ok(
  $$ select submit_cook_application('Toshkent', null, (select min(id) from districts), 'Amir Temur 1', null, null, 41.3111, 69.2797, true, false, 0) $$,
  'P0001', 'OUTSIDE_SERVICE_AREA', 'with the limit on, addresses outside Samarkand are refused');
reset role;

update platform_settings set enforce_service_area = false;
select tests.login('anywhere');
select lives_ok(
  $$ select submit_cook_application('Nukus', null, (select min(id) from districts), 'Street 2', null, null, 42.4600, 59.6100, true, false, 0) $$,
  'with the limit off (the default for now), any place is accepted');
reset role;
update platform_settings set enforce_service_area = true;

-- ── admin review ──
select tests.login('buyer');
select throws_ok($$ select admin_review_cook(tests.id('alisher'), true) $$, '42501', null,
  'non-admins cannot approve cooks');
select throws_ok($$ select admin_get_phone(tests.id('alisher')) $$, '42501', null,
  'non-admins cannot read phone numbers');
reset role;

select tests.login('admin');
select is(am_i_admin(), true, 'admins are recognised');
select throws_ok($$ select admin_review_cook(tests.id('alisher'), false, '  ') $$, 'P0001', 'REASON_REQUIRED',
  'rejecting needs a reason');
select lives_ok($$ select admin_review_cook(tests.id('alisher'), false, 'ID photo is blurry') $$,
  'an admin can reject with a reason');
select alike(admin_get_phone(tests.id('alisher')), '+998%', 'admins can see a cook''s phone');
reset role;
select is((select rejection_reason from cooks where id = tests.id('alisher')), 'ID photo is blurry',
  'the reason is stored for the cook to read');
select is((select count(*)::int from notification_outbox where user_id = tests.id('alisher') and kind = 'cook_reviewed'),
  1, 'a notification is queued for the cook');

select tests.login('alisher');
select is(
  (select status::text from submit_cook_application('Alisher oshxonasi', null, (select min(id) from districts),
     'Registon ko‘chasi, 21-uy', null, null, 39.6512, 66.9690, true, false, 0)),
  'pending', 'a rejected cook can fix things and apply again');
reset role;
select is((select count(*)::int from notification_outbox where user_id = tests.id('admin') and kind = 'cook_applied'
             and payload ->> 'cook_id' = tests.id('alisher')::text), 2,
  'applying again alerts the admins again');

select tests.login('admin');
select admin_review_cook(tests.id('alisher'), true);
reset role;
select is((select status::text from cooks where id = tests.id('alisher')), 'approved', 'an admin can approve');

-- ── batches ──
insert into dishes (id, cook_id, category_id, name, allergens, price)
values ('20000000-0000-4000-8000-000000000001', tests.id('alisher'), 1, 'Osh', '{}', 45000),
       ('20000000-0000-4000-8000-000000000002', tests.id('alisher'), 1, 'Old dish', '{}', 30000);
update dishes set is_archived = true where id = '20000000-0000-4000-8000-000000000002';

select tests.login('alisher');
insert into batches (dish_id, cook_id, price, portions_total, portions_left, ready_at, order_deadline,
                     offers_pickup, offers_delivery)
values ('20000000-0000-4000-8000-000000000001', tests.id('alisher'), 45000, 10, 1,
        now() + interval '3 hours', now() + interval '2 hours', true, true);
select is((select portions_left from batches where cook_id = tests.id('alisher')), 10,
  'a new batch always starts with all portions left (the app cannot fake it)');
select is((select offers_delivery from batches where cook_id = tests.id('alisher')), false,
  'a batch cannot offer delivery when the cook does not deliver');
select throws_ok(
  $$ insert into batches (dish_id, cook_id, price, portions_total, portions_left, ready_at, order_deadline, offers_pickup, offers_delivery)
     values ('20000000-0000-4000-8000-000000000001', tests.id('alisher'), 45000, 5, 5,
             now() + interval '1 hour', now() - interval '1 minute', true, false) $$,
  'P0001', 'DEADLINE_IN_PAST', 'a batch cannot open with a deadline in the past');
select throws_ok(
  $$ insert into batches (dish_id, cook_id, price, portions_total, portions_left, ready_at, order_deadline, offers_pickup, offers_delivery)
     values ('20000000-0000-4000-8000-000000000002', tests.id('alisher'), 30000, 5, 5,
             now() + interval '3 hours', now() + interval '2 hours', true, false) $$,
  'P0001', 'DISH_NOT_AVAILABLE', 'archived dishes cannot be sold');
reset role;

update batches set portions_left = 4 where cook_id = tests.id('alisher');   -- pretend 6 were ordered
select tests.login('alisher');
update batches set portions_total = 8 where cook_id = tests.id('alisher');
select is((select portions_left from batches where cook_id = tests.id('alisher')), 2,
  'lowering the total by 2 lowers "left" by 2');
select throws_ok($$ update batches set portions_total = 5 where cook_id = tests.id('alisher') $$,
  'P0001', 'PORTIONS_ALREADY_SOLD', 'the total cannot go below what was already ordered');
reset role;

-- ── weekly schedule ──
insert into schedule_entries (cook_id, dish_id, weekday, ready_time, cutoff_hours, portions)
select tests.id('alisher'), '20000000-0000-4000-8000-000000000001',
       extract(isodow from (now() at time zone 'Asia/Tashkent') + interval '3 hours')::smallint,
       ((now() at time zone 'Asia/Tashkent') + interval '3 hours')::time(0), 1, 30;

select tests.login('alisher');
select is(publish_my_schedule(), 1, 'publishing the week creates the batch from the schedule');
select is(publish_my_schedule(), 0, 'publishing again creates nothing new');
select throws_ok($$ select generate_scheduled_batches(7) $$, '42501', null,
  'the nightly job function is not callable from the app');
reset role;

select * from finish();
rollback;
