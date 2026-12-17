-- RLS and column rules for profiles, addresses, push tokens and blocks.
begin;
\ir _helpers.psql
select plan(20);

select tests.create_user('alice', '998901110001');
select tests.create_user('bob',   '998901110002');
select tests.create_user('admin', '998901110003');
select tests.make_admin('admin');

-- signup trigger
select is((select count(*)::int from profiles where id in (tests.id('alice'), tests.id('bob'))), 2,
  'signup trigger creates a profile for each auth user');
select is((select locale::text from profiles where id = tests.id('alice')), 'uz',
  'default locale is Uzbek');

-- ── profiles ──
select tests.login('alice');
select is((select count(*)::int from profiles), 1, 'a user sees only their own profile');
select lives_ok($$ update profiles set full_name = 'Alisa' where id = tests.id('alice') $$,
  'a user can change their own name');
select throws_ok($$ update profiles set is_banned = true where id = tests.id('alice') $$, '42501', null,
  'a user cannot un-ban or ban themselves (column not granted)');
select throws_ok($$ insert into profiles (id) values (gen_random_uuid()) $$, '42501', null,
  'clients cannot insert profiles');
update profiles set full_name = 'hacked' where id = tests.id('bob');   -- silently affects 0 rows
reset role;
select is((select full_name from profiles where id = tests.id('bob')), null,
  'a user cannot change someone else''s profile');

select tests.login('admin');
select is((select count(*)::int from profiles where id in (tests.id('alice'), tests.id('bob'))), 2,
  'admins can read all profiles');
reset role;

select tests.login_anon();
select is((select count(*)::int from profiles), 0, 'visitors see no profiles');
reset role;

-- ── addresses ──
select tests.login('alice');
insert into addresses (user_id, label, address_line, lat, lng)
values (tests.id('alice'), 'Uy', 'Chilonzor 9-kvartal, 12-uy', 41.2869, 69.2028);
select is((select is_default from addresses where user_id = tests.id('alice')), true,
  'the first address becomes the default');
insert into addresses (user_id, label, address_line, lat, lng, is_default)
values (tests.id('alice'), 'Ish', 'Amir Temur ko''chasi, 1', 41.311, 69.279, true);
select is((select count(*)::int from addresses where user_id = tests.id('alice') and is_default), 1,
  'making a new default un-defaults the old one');
select is((select label from addresses where user_id = tests.id('alice') and is_default), 'Ish',
  'the newest default wins');
select ok((select bool_and(location is not null) from addresses), 'geography is generated from lat/lng');
select throws_ok(
  $$ insert into addresses (user_id, label, address_line, lat, lng)
     values (tests.id('bob'), 'x', 'Somewhere 1', 41.3, 69.2) $$,
  '42501', null, 'a user cannot create an address for someone else');
reset role;

select tests.login('bob');
select is((select count(*)::int from addresses), 0, 'a user cannot see other users'' addresses');
delete from addresses where user_id = tests.id('alice');
reset role;
select is((select count(*)::int from addresses where user_id = tests.id('alice')), 2,
  'a user cannot delete other users'' addresses');

-- ── push tokens ──
select tests.login('alice');
insert into push_tokens (user_id, expo_token, platform) values (tests.id('alice'), 'ExponentPushToken[alice]', 'android');
reset role;
select tests.login('bob');
select is((select count(*)::int from push_tokens), 0, 'push tokens are private');
reset role;

-- ── blocks ──
select tests.login('alice');
insert into blocks (blocker_id, blocked_id) values (tests.id('alice'), tests.id('bob'));
select is((select count(*)::int from blocks), 1, 'the blocker sees their block');
select throws_ok($$ insert into blocks (blocker_id, blocked_id) values (tests.id('bob'), tests.id('alice')) $$,
  '42501', null, 'a user cannot create a block in someone else''s name');
reset role;
select tests.login('bob');
select is((select count(*)::int from blocks), 0, 'the blocked user cannot see who blocked them');
reset role;

select * from finish();
rollback;
