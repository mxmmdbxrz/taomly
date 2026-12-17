-- register_sms_send(): per-phone SMS limits.
begin;
\ir _helpers.psql
select plan(6);

select tests.create_user('someone');

select ok(
  (select bool_and(register_sms_send('hash-a', 5, 10)) from generate_series(1, 5)),
  'the first 5 SMS in an hour are allowed');
select is(register_sms_send('hash-a', 5, 10), false, 'the 6th SMS in the same hour is refused');
select is(register_sms_send('hash-b', 5, 10), true, 'another phone has its own limit');

-- daily limit: pretend earlier sends happened 2 hours ago
update sms_send_log set created_at = now() - interval '2 hours' where phone_hash = 'hash-a';
select ok(
  (select bool_and(register_sms_send('hash-a', 5, 10)) from generate_series(1, 5)),
  'after an hour, sending is allowed again (up to the daily cap)');
select is(register_sms_send('hash-a', 5, 10), false, 'the daily cap of 10 is enforced');

select tests.login('someone');
select throws_ok($$ select register_sms_send('x') $$, '42501', null, 'apps cannot call the SMS quota function');
reset role;

select * from finish();
rollback;
