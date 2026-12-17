-- Phase 7: admin website helpers.
begin;
\ir _helpers.psql
select plan(7);

select tests.create_user('admin');
select tests.create_user('cook');
select tests.create_user('buyer');
select tests.make_admin('admin');
select tests.make_cook('cook');
select tests.make_order('buyer', 'cook', 'delivered');
update orders set placed_at = now();

select tests.login('buyer');
select throws_ok($$ select admin_stats() $$, '42501', 'FORBIDDEN', 'only admins see the dashboard numbers');
select throws_ok($$ select admin_set_banned(tests.id('cook'), true) $$, '42501', 'FORBIDDEN', 'only admins can ban');
reset role;

select tests.login('admin');
select is((admin_stats() ->> 'delivered_week')::int, 1, 'delivered orders this week are counted');
select is((admin_stats() ->> 'commission_week')::int, 4000, 'platform commission this week is summed');
select throws_ok($$ select admin_set_banned(tests.id('admin'), true) $$, 'P0001', 'BAD_REQUEST', 'an admin cannot ban themselves');
select admin_set_banned(tests.id('buyer'), true, 'spam');
select admin_set_banned(tests.id('buyer'), false);
reset role;
select is((select is_banned from profiles where id = tests.id('buyer')), false, 'unban works');
select is((select banned_reason from profiles where id = tests.id('buyer')), null, 'the reason is cleared on unban');

select * from finish();
rollback;
