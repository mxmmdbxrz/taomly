-- Phase 7: reviews, profanity filter, reports (auto-hide, admin actions), disputes.
begin;
\ir _helpers.psql
select plan(37);

select tests.create_user('buyer');
select tests.create_user('cook');
select tests.create_user('r1');
select tests.create_user('r2');
select tests.create_user('admin');
select tests.create_user('outsider');
select tests.make_admin('admin');
update profiles set full_name = 'Dilnoza Rahimova' where id = tests.id('buyer');

create temp table v (k text primary key, id uuid);
grant select on v to anon, authenticated;
insert into v values ('dish', tests.make_cook('cook'));
insert into v values ('o', tests.make_order('buyer', 'cook', 'delivered'));
insert into v values ('old', tests.make_order('buyer', 'cook', 'delivered'));
insert into v values ('placed', tests.make_order('buyer', 'cook', 'placed'));
update orders set delivered_at = now() - interval '20 days' where id = (select id from v where k = 'old');

-- ── profanity filter ──
select is(private.has_profanity('Juda mazali, rahmat!'), false, 'normal Uzbek text passes');
select is(private.has_profanity('Употребляю только свежее'), false, 'a rude root INSIDE a normal word does not count');
select is(private.has_profanity('ну ты С.У.К.А'), true, 'dots between letters do not hide a rude word');
select is(private.has_profanity('FUCK this'), true, 'upper case is caught');
select is(private.has_profanity('БЛЯДЬ'), true, 'Cyrillic upper case is caught');
select is(private.has_profanity(null), false, 'empty text is fine');

-- ── writing a review ──
select tests.login('buyer');
select throws_ok(
  $$ insert into reviews (order_id, buyer_id, cook_id, rating, comment)
     select id, tests.id('buyer'), tests.id('cook'), 1, 'pizdec' from v where k = 'o' $$,
  'P0001', 'PROFANITY', 'rude words in a review are refused');
select throws_ok(
  $$ insert into reviews (order_id, buyer_id, cook_id, rating) select id, tests.id('buyer'), tests.id('cook'), 5 from v where k = 'old' $$,
  'P0001', 'REVIEW_WINDOW_CLOSED', 'reviews close 14 days after delivery');
select throws_ok(
  $$ insert into reviews (order_id, buyer_id, cook_id, rating) select id, tests.id('buyer'), tests.id('cook'), 5 from v where k = 'placed' $$,
  '42501', null, 'an order that is not delivered cannot be reviewed');
select lives_ok(
  $$ insert into reviews (order_id, buyer_id, cook_id, rating, comment)
     select id, tests.id('buyer'), tests.id('cook'), 4, '  Osh juda mazali edi!  ' from v where k = 'o' $$,
  'the buyer reviews a delivered order');
select throws_ok(
  $$ insert into reviews (order_id, buyer_id, cook_id, rating) select id, tests.id('buyer'), tests.id('cook'), 5 from v where k = 'o' $$,
  '23505', null, 'one review per order');
reset role;
insert into v select 'review', id from reviews where order_id = (select id from v where k = 'o');

select is((select reviewer_name from reviews where id = (select id from v where k = 'review')), 'Dilnoza R.',
  'the public name is shortened to first name + initial');
select is((select comment from reviews where id = (select id from v where k = 'review')), 'Osh juda mazali edi!',
  'the comment is trimmed');
select is((select rating_avg::text || '/' || rating_count from cooks where id = tests.id('cook')), '4.0/1',
  'the cook''s rating is recalculated');
select is((select count(*)::int from notification_outbox where user_id = tests.id('cook') and kind = 'new_review'), 1,
  'the cook is notified about the new review');

-- ── review photos ──
select tests.login('buyer');
select lives_ok(
  $$ insert into review_photos (review_id, storage_path)
     select id, tests.id('buyer') || '/' || id || '/' || n || '.jpg' from v, generate_series(1, 3) n where k = 'review' $$,
  'up to 3 photos');
select throws_ok(
  $$ insert into review_photos (review_id, storage_path) select id, tests.id('buyer') || '/' || id || '/4.jpg' from v where k = 'review' $$,
  'P0001', 'TOO_MANY_PHOTOS', 'a 4th photo is refused');
reset role;

-- ── reports: three people -> hidden automatically ──
select tests.login('cook');
select throws_ok(
  $$ insert into reports (reporter_id, target_type, target_id, reason) values (tests.id('cook'), 'review', gen_random_uuid(), 'fake') $$,
  'P0002', 'NOT_FOUND', 'reporting something that does not exist fails');
insert into reports (reporter_id, target_type, target_id, reason) select tests.id('cook'), 'review', id, 'fake' from v where k = 'review';
reset role;
select tests.login('r1');
insert into reports (reporter_id, target_type, target_id, reason) select tests.id('r1'), 'review', id, 'fake' from v where k = 'review';
reset role;
select is((select is_hidden from reviews where id = (select id from v where k = 'review')), false, 'two reports: still visible');
select tests.login('r2');
insert into reports (reporter_id, target_type, target_id, reason, details)
select tests.id('r2'), 'review', id, 'fake', '  never ordered  ' from v where k = 'review';
reset role;
select is((select is_hidden from reviews where id = (select id from v where k = 'review')), true, 'third report hides the review');
select is((select rating_count from cooks where id = tests.id('cook')), 0, 'a hidden review leaves the rating');
select tests.login_anon();
select is((select count(*)::int from reviews), 0, 'visitors no longer see it');
reset role;

-- ── admin tools ──
select tests.login('r1');
select throws_ok($$ select * from admin_open_reports() $$, '42501', 'FORBIDDEN', 'only admins see the report queue');
reset role;
select tests.login('admin');
select is((select report_count from admin_open_reports() limit 1), 3, 'the queue shows how many people reported it');
select is((select preview from admin_open_reports() limit 1), 'Osh juda mazali edi!', 'the queue shows what was reported');
select admin_resolve_report((select id from admin_open_reports() limit 1), 'dismiss', 'real order');
reset role;
select is((select is_hidden from reviews where id = (select id from v where k = 'review')), false, 'dismissing brings the review back');
select is((select count(*)::int from reports where status = 'dismissed'), 3, 'all three reports are closed together');

select tests.login('cook');
insert into reports (reporter_id, target_type, target_id, reason) values (tests.id('cook'), 'user', tests.id('buyer'), 'harassment');
reset role;
select tests.login('admin');
select admin_resolve_report((select id from admin_open_reports() limit 1), 'ban', 'rude to cooks');
reset role;
select is((select is_banned from profiles where id = tests.id('buyer')), true, '"ban" blocks the account');
update profiles set is_banned = false where id = tests.id('buyer');

-- ── cooks cannot publish rude dish names ──
select tests.login('cook');
select throws_ok($$ update dishes set name = 'Blyat plov' where id = (select id from v where k = 'dish') $$,
  'P0001', 'PROFANITY', 'rude dish names are refused');
reset role;

-- ── disputes ──
select tests.login('outsider');
select throws_ok($$ select open_dispute((select id from v where k = 'o'), 'Taom sovuq edi') $$,
  'P0002', 'ORDER_NOT_FOUND', 'outsiders cannot open a dispute');
reset role;
select tests.login('buyer');
select throws_ok($$ select open_dispute((select id from v where k = 'o'), 'yo') $$,
  'P0001', 'REASON_REQUIRED', 'a reason is needed');
select lives_ok($$ select open_dispute((select id from v where k = 'o'), 'Taom sovuq edi va kech keldi') $$,
  'the buyer opens a dispute');
select throws_ok($$ select open_dispute((select id from v where k = 'o'), 'Yana bir marta') $$,
  'P0001', 'DISPUTE_EXISTS', 'only one dispute per order');
reset role;
select tests.login('admin');
select admin_resolve_dispute((select id from admin_open_disputes() limit 1), 'resolved_refund', 'Cook returned 40 000 so''m in cash');
select is((select count(*)::int from admin_open_disputes()), 0, 'the resolved dispute leaves the queue');
reset role;

-- ── deleting things that have reviews (the rating trigger must not get in the way) ──
select lives_ok($$ delete from orders where id = (select id from v where k = 'o') $$,
  'an order with a review and a dispute can be deleted');
select is((select rating_count from cooks where id = tests.id('cook')), 0, 'the rating follows the deleted review');
select lives_ok($$ delete from auth.users where id = tests.id('cook') $$, 'a cook account with reviews and reports can be deleted');

select * from finish();
rollback;
