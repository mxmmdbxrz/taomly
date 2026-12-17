-- RLS for cooks, their private data, dishes and batches.
begin;
\ir _helpers.psql
select plan(18);

select tests.create_user('approved');
select tests.create_user('pending');
select tests.create_user('banned');
select tests.create_user('buyer');
select tests.create_user('admin');
select tests.make_admin('admin');
select tests.make_cook('approved', 'approved');
select tests.make_cook('pending', 'pending');
select tests.make_cook('banned', 'approved');
update profiles set is_banned = true where id = tests.id('banned');

-- Only look at this test's cooks: the database may also hold demo (seed) kitchens.
create temp table mine as select unnest(array[tests.id('approved'), tests.id('pending'), tests.id('banned')]) as id;
grant select on mine to anon, authenticated;

-- ── who sees which cooks ──
select tests.login_anon();
select is((select array_agg(id) from cooks where id in (select id from mine)), array[tests.id('approved')],
  'visitors see only approved, not-banned cooks');
select is((select count(*)::int from dishes where cook_id in (select id from mine)), 1, 'visitors see only dishes of public cooks');
select is((select count(*)::int from cook_private), 0, 'visitors never see private cook addresses');
reset role;

select tests.login('buyer');
select is((select count(*)::int from cooks where id in (select id from mine)), 1, 'buyers see only public cooks');
select is((select count(*)::int from cook_private), 0, 'buyers never see private cook addresses');
reset role;

select tests.login('pending');
select is((select count(*)::int from cooks where id = tests.id('pending')), 1,
  'a pending cook sees their own profile');
select is((select count(*)::int from cook_private), 1, 'a cook sees only their own private address');
select is((select count(*)::int from dishes where cook_id = tests.id('pending')), 1,
  'a pending cook sees their own dishes');

-- ── what a cook may change ──
select throws_ok($$ update cooks set status = 'approved' where id = tests.id('pending') $$, '42501', null,
  'a cook cannot approve themselves');
select throws_ok($$ update cooks set rating_avg = 5 where id = tests.id('pending') $$, '42501', null,
  'a cook cannot change their rating');
select lives_ok($$ update cooks set bio = 'Yangi bio' where id = tests.id('pending') $$,
  'a cook can edit their bio');
select throws_ok(
  $$ insert into dishes (cook_id, category_id, name, allergens, price)
     values (tests.id('approved'), 1, 'Fake', '{}', 10000) $$,
  '42501', null, 'a cook cannot create dishes for another cook');
select throws_ok($$ update dishes set is_hidden = false where cook_id = tests.id('pending') $$, '42501', null,
  'a cook cannot un-hide a moderated dish');
select throws_ok(
  $$ insert into batches (dish_id, cook_id, price, portions_total, portions_left, ready_at, order_deadline, offers_pickup, offers_delivery)
     select id, cook_id, 40000, 10, 10, now() + interval '2 hours', now() + interval '1 hour', true, false
     from dishes where cook_id = tests.id('pending') $$,
  '42501', null, 'a pending cook cannot publish batches');
reset role;

select tests.login('approved');
select lives_ok(
  $$ insert into batches (dish_id, cook_id, price, portions_total, portions_left, ready_at, order_deadline, offers_pickup, offers_delivery)
     select id, cook_id, 40000, 10, 10, now() + interval '2 hours', now() + interval '1 hour', true, false
     from dishes where cook_id = tests.id('approved') $$,
  'an approved cook can publish a batch');
reset role;

select throws_ok(
  $$ update batches set portions_left = -1 where cook_id = tests.id('approved') $$,
  '23514', null, 'the database refuses negative portions even for the superuser');

-- hidden dishes disappear for the public
update dishes set is_hidden = true where cook_id = tests.id('approved');
select tests.login_anon();
select is((select count(*)::int from dishes where cook_id in (select id from mine)), 0, 'hidden dishes are not public');
reset role;

-- ── ID documents ──
insert into cook_documents (cook_id, kind, storage_path) values (tests.id('pending'), 'passport', 'x/passport.jpg');
select tests.login('admin');
select is((select count(*)::int from cook_documents), 1, 'admins can read ID documents');
reset role;

select * from finish();
rollback;
