-- RLS for orders, money tables, chat and reviews.
-- (place_order / transition_order and their money math get their own tests in phase 4.)
begin;
\ir _helpers.psql
select plan(20);

select tests.create_user('buyer');
select tests.create_user('other_buyer');
select tests.create_user('cook');
select tests.make_cook('cook');

create temp table o as
select tests.make_order('buyer', 'cook', 'placed')                        as placed,
       tests.make_order('buyer', 'cook', 'pending_payment', 'payme')      as unpaid,
       tests.make_order('buyer', 'cook', 'delivered')                     as delivered;
grant select on o to authenticated;

insert into order_items (order_id, dish_id, dish_name, unit_price, quantity, line_total)
select o.placed, d.id, d.name, 40000, 1, 40000 from o, dishes d where d.cook_id = tests.id('cook');
insert into ledger_entries (cook_id, type, amount, order_id)
select tests.id('cook'), 'cash_commission', -4000, delivered from o;
insert into payments (order_id, provider, provider_txn_id, amount, state, raw)
select unpaid, 'payme', 'txn-1', 40000, '1', '{}' from o;

-- ── order visibility ──
select tests.login('buyer');
select is((select count(*)::int from orders), 3, 'the buyer sees all their orders');
select is((select count(*)::int from order_items), 1, 'the buyer sees items of their orders');
select throws_ok($$ select * from payments $$ , '42501', null, 'nobody in the app can read raw payment records');
reset role;

select tests.login('cook');
select is((select count(*)::int from orders), 2, 'the cook does not see unpaid online orders');
select is((select count(*)::int from orders where id = (select unpaid from o)), 0,
  'specifically, the pending_payment order is hidden');
select is((select count(*)::int from ledger_entries), 1, 'the cook sees their ledger');
reset role;

select tests.login('other_buyer');
select is((select count(*)::int from orders), 0, 'other users see no orders');
select is((select count(*)::int from order_items), 0, 'other users see no order items');
select is((select count(*)::int from ledger_entries), 0, 'other users see no ledger entries');
reset role;

-- ── nobody writes orders or money directly ──
select tests.login('buyer');
select throws_ok($$ update orders set status = 'delivered' $$, '42501', null,
  'a buyer cannot change order status directly');
select throws_ok($$ update orders set total = 1 $$, '42501', null,
  'a buyer cannot change prices');
select throws_ok(
  $$ insert into ledger_entries (cook_id, type, amount) values (tests.id('cook'), 'adjustment', 1000000) $$,
  '42501', null, 'nobody can write to the ledger from the app');
reset role;
select tests.login('cook');
select throws_ok($$ update orders set status = 'delivered' $$, '42501', null,
  'a cook cannot change order status directly');
reset role;

-- ── chat ──
select tests.login('buyer');
select lives_ok($$ insert into messages (order_id, sender_id, body) select placed, tests.id('buyer'), 'Salom!' from o $$,
  'the buyer can write in their order chat');
select throws_ok($$ insert into messages (order_id, sender_id, body) select placed, tests.id('cook'), 'fake' from o $$,
  '42501', null, 'a user cannot send a message as someone else');
reset role;

select tests.login('other_buyer');
select throws_ok($$ insert into messages (order_id, sender_id, body) select placed, tests.id('other_buyer'), 'hi' from o $$,
  '42501', null, 'outsiders cannot write in an order chat');
select is((select count(*)::int from messages), 0, 'outsiders cannot read an order chat');
reset role;

insert into blocks (blocker_id, blocked_id) values (tests.id('cook'), tests.id('buyer'));
select tests.login('buyer');
select throws_ok($$ insert into messages (order_id, sender_id, body) select placed, tests.id('buyer'), 'hello?' from o $$,
  '42501', null, 'chat is closed when either side has blocked the other');
reset role;

-- ── reviews ──
select tests.login('buyer');
select throws_ok(
  $$ insert into reviews (order_id, buyer_id, cook_id, rating) select placed, tests.id('buyer'), tests.id('cook'), 5 from o $$,
  '42501', null, 'cannot review an order that is not delivered');
select lives_ok(
  $$ insert into reviews (order_id, buyer_id, cook_id, rating, comment) select delivered, tests.id('buyer'), tests.id('cook'), 5, 'Zo''r!' from o $$,
  'can review a delivered order');
reset role;

select * from finish();
rollback;
