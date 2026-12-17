-- LOCAL test data only (runs on `npm run db:reset`). Never run on production.
-- Reference data (districts, categories, settings) is in the migrations.
-- The 7 demo kitchens are in seeds/demo_kitchens.sql (also loaded on db reset).
--
-- Accounts (log in with the fixed codes from config.toml [auth.sms.test_otp]):
--   +998 99 000 01 01  reviewer buyer   (code 123456 locally)
--   +998 99 000 01 02  reviewer cook    (code 123456 locally), approved, has dishes

-- GoTrue can't read NULL in its token columns, so those are '' on purpose.
insert into auth.users (
  instance_id, id, aud, role, phone, phone_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  phone_change, phone_change_token, email_change_token_current, reauthentication_token
)
select
  '00000000-0000-0000-0000-000000000000', u.id::uuid, 'authenticated', 'authenticated', u.phone, now(),
  '{"provider":"phone","providers":["phone"]}', '{"locale":"uz"}', now(), now(),
  '', '', '', '', '', '', '', ''
from (values
  ('00000000-0000-4000-8000-000000000101', '998990000101'),
  ('00000000-0000-4000-8000-000000000102', '998990000102')
) as u(id, phone);

-- Phone identities, so Supabase Auth treats these like real phone signups.
insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.phone, 'phone',
       jsonb_build_object('sub', u.id::text, 'phone', u.phone), now(), now(), now()
from auth.users u
where u.id in ('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000102');

update public.profiles set full_name = 'Test Xaridor' where id = '00000000-0000-4000-8000-000000000101';
update public.profiles set full_name = 'Malika Yusupova' where id = '00000000-0000-4000-8000-000000000102';

insert into public.addresses (user_id, label, address_line, apartment, entrance, floor, landmark, lat, lng, is_default)
values ('00000000-0000-4000-8000-000000000101', 'home', 'Dagbitskaya ko‘chasi, 12-uy', '34', '2', '4',
        'Korzinka do‘koni yonida', 39.6602, 66.9471, true);

-- Reviewer cook: approved, so store reviewers can see the cook side.
insert into public.cooks (id, display_name, bio, district_id, public_lat, public_lng, status, is_verified,
                          offers_pickup, offers_delivery, delivery_fee, delivery_radius_m,
                          rating_avg, rating_count, completed_orders, approved_at)
select '00000000-0000-4000-8000-000000000102', 'Malika opa oshxonasi',
       'Samarqandda 20 yildan beri oilaviy osh va manti tayyorlayman.', d.id, 39.6553, 66.9662, 'approved', true,
       true, true, 10000, 4000, 4.9, 87, 210, now() - interval '30 days'
from public.districts d where d.slug = 'samarqand-shahri';

insert into public.cook_private (cook_id, address_line, apartment, landmark, lat, lng)
values ('00000000-0000-4000-8000-000000000102', 'Mirzo Ulug‘bek ko‘chasi, 21-uy', '15', 'Siyob bozori orqasida', 39.6575, 66.9640);

insert into public.dishes (id, cook_id, category_id, name, description, ingredients, allergens, portion_label, price)
select d.id::uuid, '00000000-0000-4000-8000-000000000102', c.id, d.name, d.descr, d.ingr, d.allergens::public.allergen[], d.portion, d.price
from (values
  ('10000000-0000-4000-8000-000000000001', 'plov', 'Samarqand oshi',
     'Qozonda, mol go‘shti va sariq sabzi bilan. Bedana tuxumi qo‘shiladi.',
     'guruch, mol go‘shti, sabzi, piyoz, no‘xat, bedana tuxumi, zira', '{eggs}', '400 g', 45000),
  ('10000000-0000-4000-8000-000000000002', 'manti', 'Go‘shtli manti',
     'Bug‘da pishirilgan, qo‘y go‘shti va piyoz.', 'un, qo‘y go‘shti, piyoz, dumba', '{gluten}', '5 dona', 35000)
) as d(id, category, name, descr, ingr, allergens, portion, price)
join public.categories c on c.slug = d.category;

insert into public.batches (dish_id, cook_id, price, portions_total, portions_left, ready_at, order_deadline,
                            offers_pickup, offers_delivery)
select d.id, d.cook_id, d.price, 20, 14, now() + interval '2 hours', now() + interval '8 hours', true, true
from public.dishes d where d.cook_id = '00000000-0000-4000-8000-000000000102';
