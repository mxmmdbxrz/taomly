-- Phase 5: chat notifications, read receipts, unread counts, push tokens, the send queue.
begin;
\ir _helpers.psql
select plan(14);

select tests.create_user('buyer');
select tests.create_user('cook');
select tests.create_user('other');
select tests.make_cook('cook');

create temp table v (k text primary key, id uuid);
grant select on v to authenticated;
insert into v values ('o', tests.make_order('buyer', 'cook', 'accepted'));

-- ── a message notifies the other side ──
select tests.login('buyer');
insert into messages (order_id, sender_id, body)
select id, tests.id('buyer'), 'Salom! Soat 13:00 da kelaman. ' || repeat('x', 200) from v where k = 'o';
reset role;
select is((select count(*)::int from notification_outbox where user_id = tests.id('cook') and kind = 'chat_message'), 1,
  'a buyer''s message queues a notification for the cook');
select is((select count(*)::int from notification_outbox where user_id = tests.id('buyer') and kind = 'chat_message'), 0,
  'the sender is not notified about their own message');
select is((select length(payload ->> 'preview') from notification_outbox where kind = 'chat_message'), 100,
  'the notification only carries a short preview');

-- ── unread + read receipts ──
select tests.login('cook');
insert into messages (order_id, sender_id, body) select id, tests.id('cook'), 'Xo‘p, kutaman' from v where k = 'o';
select is((select unread from my_unread_counts() where order_id = (select id from v where k = 'o')), 1,
  'the cook has one unread message (their own reply does not count)');
select is(mark_messages_read((select id from v where k = 'o')), 1, 'opening the chat marks the buyer''s message read');
select is((select count(*)::int from my_unread_counts()), 0, 'nothing unread afterwards');
reset role;
select is((select count(*)::int from messages where sender_id = tests.id('cook') and read_at is null), 1,
  'the cook''s own message stays unread until the buyer opens the chat');

select tests.login('other');
select throws_ok($$ select mark_messages_read((select id from v where k = 'o')) $$, 'P0002', 'ORDER_NOT_FOUND',
  'outsiders cannot touch read receipts');
reset role;

-- ── push tokens follow the person signed in on the phone ──
select tests.login('buyer');
select register_push_token('ExponentPushToken[abcdefghij123]', 'android');
reset role;
select tests.login('cook');
select register_push_token('ExponentPushToken[abcdefghij123]', 'android');
reset role;
select is((select user_id from push_tokens where expo_token = 'ExponentPushToken[abcdefghij123]'), tests.id('cook'),
  'the same phone signing in as someone else moves the token to them');
select is((select count(*)::int from push_tokens), 1, 'no duplicate token rows');

select tests.login('buyer');
select throws_ok($$ select register_push_token('not-a-token', 'android') $$, 'P0001', 'BAD_REQUEST', 'junk tokens are refused');
select throws_ok($$ select claim_push_batch(10) $$, '42501', null, 'apps cannot read the notification queue');
reset role;

-- ── the sender claims a batch exactly once ──
select is((select count(*)::int from claim_push_batch(100)), (select count(*)::int from notification_outbox),
  'the sender claims everything waiting');
select is((select count(*)::int from claim_push_batch(100)), 0, 'a second run right away claims nothing (no double sending)');

select * from finish();
rollback;
