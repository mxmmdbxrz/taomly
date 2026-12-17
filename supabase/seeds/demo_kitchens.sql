-- DEMO kitchens for development: 7 home cooks around Samarkand with dishes on sale.
-- Safe to run many times: re-running moves them to the places below, restores their
-- demo ratings (unless real reviews exist) and puts FRESH batches on sale
-- (today + next Friday), closing the previous demo batches.
-- Photos: supabase/seeds/demo_photos.sql (run after this file).
--   Local:              runs automatically on `npm run db:reset`
--   Hosted dev project: npm run demo:refresh
-- NEVER run on production. These accounts have no login code.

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
  ('00000000-0000-4000-8000-000000000201', '998990000201'),
  ('00000000-0000-4000-8000-000000000202', '998990000202'),
  ('00000000-0000-4000-8000-000000000203', '998990000203'),
  ('00000000-0000-4000-8000-000000000204', '998990000204'),
  ('00000000-0000-4000-8000-000000000205', '998990000205'),
  ('00000000-0000-4000-8000-000000000206', '998990000206'),
  ('00000000-0000-4000-8000-000000000207', '998990000207')
) as u(id, phone)
on conflict (id) do nothing;

update public.profiles p set full_name = n.full_name
from (values
  ('00000000-0000-4000-8000-000000000201', 'Gulnora Karimova'),
  ('00000000-0000-4000-8000-000000000202', 'Dilfuza Rahimova'),
  ('00000000-0000-4000-8000-000000000203', 'Rustam Aliyev'),
  ('00000000-0000-4000-8000-000000000204', 'Nodira Tursunova'),
  ('00000000-0000-4000-8000-000000000205', 'Zuhra Xolmatova'),
  ('00000000-0000-4000-8000-000000000206', 'Shoira Ismoilova'),
  ('00000000-0000-4000-8000-000000000207', 'Bahodir Nazarov')
) as n(id, full_name)
where p.id = n.id::uuid and p.full_name is null;

-- public_* = exact point shifted ~200-300 m (what buyers see on the map)
insert into public.cooks (id, display_name, bio, district_id, public_lat, public_lng, status, is_verified,
                          offers_pickup, offers_delivery, delivery_fee, delivery_radius_m,
                          rating_avg, rating_count, completed_orders, approved_at)
select c.id::uuid, c.display_name, c.bio, d.id, c.plat, c.plng, 'approved', c.verified,
       c.pickup, c.delivery, c.fee, c.radius, c.rating, c.rcount, c.done, now() - interval '30 days'
from (values
  ('00000000-0000-4000-8000-000000000201', 'Gulnora opaning somsalari', 'Tandirda yopilgan somsa, har kuni ertalab issiq.',
     'samarqand-shahri', 39.6640, 66.9856, true,  true, true,  8000,  3000, 4.8, 64, 150),
  ('00000000-0000-4000-8000-000000000202', 'Dilfuza oshxonasi', 'Lag‘mon va chuchvara. Hamma narsa qo‘lda tayyorlanadi.',
     'samarqand-shahri', 39.6492, 66.9603, false, true, false, 0,     3000, 4.6, 23, 41),
  ('00000000-0000-4000-8000-000000000203', 'Rustam aka — juma oshi', 'Har juma qozonda Samarqand oshi. Oldindan buyurtma bering.',
     'samarqand-shahri', 39.6560, 66.9771, true,  true, true,  12000, 5000, 4.9, 112, 320),
  ('00000000-0000-4000-8000-000000000204', 'Nodira shirinliklari', 'Napoleon, chak-chak va uy pishiriqlari.',
     'samarqand-shahri', 39.6702, 66.9398, false, true, true,  15000, 6000, 4.7, 35, 70),
  ('00000000-0000-4000-8000-000000000205', 'Zuhra opaning sho‘rvasi', 'Mol go‘shtidan sho‘rva va dimlama.',
     'samarqand-tumani', 39.6252, 67.0203, false, true, false, 0,     3000, 4.5, 12, 19),
  ('00000000-0000-4000-8000-000000000206', 'Shoira opa manti', 'Qovoqli va go‘shtli manti, chuchvara.',
     'samarqand-shahri', 39.6622, 66.9198, false, true, true,  10000, 4000, 4.8, 41, 96),
  ('00000000-0000-4000-8000-000000000207', 'Bahodir aka kaboblari', 'Dam olish kunlari uyda tayyorlangan kabob.',
     'samarqand-shahri', 39.6801, 66.9603, false, true, true,  15000, 5000, 4.4, 9, 15)
) as c(id, display_name, bio, district, plat, plng, verified, pickup, delivery, fee, radius, rating, rcount, done)
join public.districts d on d.slug = c.district
-- Re-running moves the demo kitchen to the place above and puts the demo rating back,
-- unless the kitchen has real reviews by now.
on conflict (id) do update
  set bio = excluded.bio,
      district_id = excluded.district_id,
      public_lat = excluded.public_lat,
      public_lng = excluded.public_lng,
      rating_avg = case when exists (select 1 from public.reviews r where r.cook_id = excluded.id)
                        then public.cooks.rating_avg else excluded.rating_avg end,
      rating_count = case when exists (select 1 from public.reviews r where r.cook_id = excluded.id)
                          then public.cooks.rating_count else excluded.rating_count end;

insert into public.cook_private (cook_id, address_line, apartment, landmark, lat, lng)
values
  ('00000000-0000-4000-8000-000000000201', 'Siyob ko‘chasi, 8-uy',           '3',  'Siyob bozori yaqinida',   39.6625, 66.9834),
  ('00000000-0000-4000-8000-000000000202', 'Universitet xiyoboni, 56',        null, 'SamDU bosh binosi',       39.6474, 66.9586),
  ('00000000-0000-4000-8000-000000000203', 'Registon ko‘chasi, 30',           null, 'Registon maydoni',        39.6541, 66.9752),
  ('00000000-0000-4000-8000-000000000204', 'Gagarin ko‘chasi, 14',            '22', 'Kaftarxona',              39.6718, 66.9421),
  ('00000000-0000-4000-8000-000000000205', 'Bog‘ishamol mavzesi, 5-uy',       null, 'Bog‘ishamol bozori',      39.6270, 67.0181),
  ('00000000-0000-4000-8000-000000000206', 'Sattepo mavzesi, 18-uy',          '40', 'Sattepo bozori',          39.6641, 66.9179),
  ('00000000-0000-4000-8000-000000000207', 'Mikrorayon, 77-uy',               null, 'Makro supermarketi',      39.6786, 66.9626)
on conflict (cook_id) do update
  set address_line = excluded.address_line, apartment = excluded.apartment, landmark = excluded.landmark,
      lat = excluded.lat, lng = excluded.lng;

insert into public.dishes (id, cook_id, category_id, name, description, ingredients, allergens, portion_label, price)
select d.id::uuid, d.cook::uuid, c.id, d.name, d.descr, d.ingr, d.allergens::public.allergen[], d.portion, d.price
from (values
  ('10000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000201', 'somsa',
     'Tandir somsa', 'Tandirda yopilgan, mol go‘shti va dumba bilan.', 'un, mol go‘shti, dumba, piyoz, kunjut', '{gluten,sesame}', '1 dona', 9000),
  ('10000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000201', 'somsa',
     'Qovoqli somsa', 'Kuzgi qovoq bilan, yengil.', 'un, qovoq, piyoz, sariyog‘', '{gluten,dairy}', '1 dona', 7000),
  ('10000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000202', 'lagman',
     'Uyg‘ur lag‘moni', 'Qo‘lda cho‘zilgan xamir, mol go‘shti va sabzavotlar.', 'un, mol go‘shti, bolgar qalampiri, pomidor, sarimsoq', '{gluten}', '450 g', 38000),
  ('10000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000202', 'chuchvara',
     'Qaynatma chuchvara', 'Sho‘rvada, ko‘katlar bilan.', 'un, mol go‘shti, piyoz, ko‘katlar', '{gluten}', '400 g', 30000),
  ('10000000-0000-4000-8000-000000000007', '00000000-0000-4000-8000-000000000203', 'plov',
     'Juma oshi (to‘y oshi)', 'Katta qozonda, qazi va bedana tuxumi bilan.', 'guruch, mol go‘shti, qazi, sabzi, piyoz, no‘xat, mayiz', '{eggs}', '450 g', 50000),
  ('10000000-0000-4000-8000-000000000008', '00000000-0000-4000-8000-000000000204', 'dessert',
     'Napoleon torti', 'Uy usulida, qaymoqli krem bilan.', 'un, sariyog‘, sut, tuxum, shakar', '{gluten,dairy,eggs}', '1 bo‘lak (150 g)', 18000),
  ('10000000-0000-4000-8000-000000000009', '00000000-0000-4000-8000-000000000204', 'dessert',
     'Chak-chak', 'Asal bilan, yong‘oq sepilgan.', 'un, tuxum, asal, shakar, yong‘oq', '{gluten,eggs,nuts}', '300 g', 40000),
  ('10000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000205', 'shorva',
     'Mol go‘shtli sho‘rva', 'Kartoshka, sabzi va no‘xat bilan.', 'mol go‘shti, kartoshka, sabzi, piyoz, no‘xat', '{}', '500 ml', 32000),
  ('10000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000206', 'manti',
     'Qovoqli manti', 'Shirin qovoq va piyoz, qatiq bilan.', 'un, qovoq, piyoz, dumba, qatiq', '{gluten,dairy}', '5 dona', 30000),
  ('10000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000207', 'kabob',
     'Qiyma kabob', 'Mol go‘shtidan, piyoz va non bilan.', 'mol go‘shti, dumba, piyoz, ziravorlar', '{}', '4 six', 48000)
) as d(id, cook, category, name, descr, ingr, allergens, portion, price)
join public.categories c on c.slug = d.category
on conflict (id) do nothing;

-- Fresh batches: close the old demo ones, then open new ones relative to "now" in Tashkent.
update public.batches set status = 'closed'
 where status = 'open' and cook_id::text like '00000000-0000-4000-8000-0000000002%';

with today as (
  select (date_trunc('day', now() at time zone 'Asia/Tashkent')) at time zone 'Asia/Tashkent' as t0
),
next_friday as (
  select ((date_trunc('day', now() at time zone 'Asia/Tashkent')
           + make_interval(days => ((5 - extract(isodow from now() at time zone 'Asia/Tashkent')::int + 7) % 7)
                                   + case when extract(isodow from now() at time zone 'Asia/Tashkent') = 5 then 7 else 0 end))
          at time zone 'Asia/Tashkent') as t0
),
plan as (
  -- today: ready "an hour from now" (or later preset), orders until late evening
  select '10000000-0000-4000-8000-000000000003' as dish, 60 as total, 22 as left_,
         greatest(t0 + interval '8 hours', now() + interval '30 minutes') as ready, t0 + interval '22 hours' as deadline from today
  union all select '10000000-0000-4000-8000-000000000004', 40, 40, greatest(t0 + interval '9 hours',  now() + interval '30 minutes'), t0 + interval '22 hours' from today
  union all select '10000000-0000-4000-8000-000000000005', 15, 3,  greatest(t0 + interval '13 hours', now() + interval '1 hour'),     t0 + interval '22 hours' from today
  union all select '10000000-0000-4000-8000-000000000006', 20, 20, greatest(t0 + interval '18 hours', now() + interval '1 hour'),     t0 + interval '22 hours' from today
  union all select '10000000-0000-4000-8000-000000000008', 12, 12, greatest(t0 + interval '11 hours', now() + interval '1 hour'),     t0 + interval '22 hours' from today
  union all select '10000000-0000-4000-8000-000000000010', 10, 10, greatest(t0 + interval '13 hours', now() + interval '1 hour'),     t0 + interval '22 hours' from today
  union all select '10000000-0000-4000-8000-000000000011', 25, 18, greatest(t0 + interval '12 hours', now() + interval '1 hour'),     t0 + interval '22 hours' from today
  -- pre-orders: Friday plov (order by Thursday 20:00), Friday chak-chak, weekend kebab
  union all select '10000000-0000-4000-8000-000000000007', 40, 31, t0 + interval '12 hours', t0 - interval '4 hours' from next_friday
  union all select '10000000-0000-4000-8000-000000000009', 8, 8,   t0 + interval '15 hours', t0 - interval '4 hours' from next_friday
  union all select '10000000-0000-4000-8000-000000000012', 20, 20, t0 + interval '1 day 14 hours', t0 + interval '1 day 10 hours' from next_friday
)
insert into public.batches (dish_id, cook_id, price, portions_total, portions_left, ready_at, order_deadline,
                            offers_pickup, offers_delivery)
select p.dish::uuid, d.cook_id, d.price, p.total, p.left_, p.ready,
       -- after 22:00 "today" is over: give late testers a deadline in the night instead of none
       greatest(p.deadline, now() + interval '2 hours'),
       c.offers_pickup, c.offers_delivery
from plan p
join public.dishes d on d.id = p.dish::uuid
join public.cooks c on c.id = d.cook_id;
