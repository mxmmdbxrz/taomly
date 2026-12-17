-- prepare_account_deletion(): the database half of "delete my account".
begin;
\ir _helpers.psql
select plan(11);

select tests.create_user('buyer');
select tests.create_user('cook');
select tests.create_user('cook_with_balance');
select tests.make_cook('cook');
select tests.make_cook('cook_with_balance');

-- only the server may call it
select tests.login('buyer');
select throws_ok($$ select prepare_account_deletion(tests.id('buyer')) $$, '42501', null,
  'apps cannot call prepare_account_deletion directly');
reset role;

-- active order blocks deletion
create temp table o as select tests.make_order('buyer', 'cook', 'cooking', 'cash', 'delivery') as active;
select is(prepare_account_deletion(tests.id('buyer')), 'active_orders', 'buyer with an active order must wait');
select is(prepare_account_deletion(tests.id('cook')), 'active_orders', 'cook with an active order must wait');

-- once finished, personal data is wiped and the order kept
update orders set status = 'delivered' where id = (select active from o);
insert into messages (order_id, sender_id, body) select active, tests.id('buyer'), 'Eshik oldidaman' from o;
insert into reviews (order_id, buyer_id, cook_id, rating) select active, tests.id('buyer'), tests.id('cook'), 4 from o;

select is(prepare_account_deletion(tests.id('buyer')), 'ok', 'buyer with only finished orders can be deleted');
select is((select delivery_address from orders where id = (select active from o)), null,
  'the delivery address is wiped from kept orders');
select is((select count(*)::int from messages where sender_id = tests.id('buyer')), 0, 'the buyer''s messages are deleted');
select is((select count(*)::int from reviews where buyer_id = tests.id('buyer')), 0, 'the buyer''s reviews are deleted');

-- deleting the auth user cascades personal rows but keeps the order (anonymized)
delete from auth.users where id = tests.id('buyer');
select is((select count(*)::int from profiles where id = tests.id('buyer')), 0, 'profile is gone with the auth user');
select is((select buyer_id from orders where id = (select active from o)), null, 'the order is kept without the buyer');

-- a cook who is still owed (or owes) money is queued instead
insert into ledger_entries (cook_id, type, amount) values (tests.id('cook_with_balance'), 'order_earning', 36000);
select is(prepare_account_deletion(tests.id('cook_with_balance')), 'queued', 'cook with a balance is queued');
select is((select status::text from cooks where id = tests.id('cook_with_balance')), 'suspended',
  'a queued cook disappears from the app');

select * from finish();
rollback;
