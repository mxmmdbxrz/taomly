-- DEMO photos for the demo kitchens (development only; credits in seeds/demo-photos/CREDITS.md).
-- The image files are in supabase/seeds/demo-photos/<bucket>/<path>; upload them once with
--   npm run demo:photos
-- This file only links them to dishes/kitchens. Safe to run many times; skips rows that are
-- already there and dishes/kitchens that don't exist (e.g. the reviewer kitchen on hosted dev).

insert into public.dish_photos (dish_id, storage_path, sort_order)
select p.dish::uuid, p.cook || '/' || p.dish || '/1.jpg', 0
from (values
  ('00000000-0000-4000-8000-000000000102', '10000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000102', '10000000-0000-4000-8000-000000000002'),
  ('00000000-0000-4000-8000-000000000201', '10000000-0000-4000-8000-000000000003'),
  ('00000000-0000-4000-8000-000000000201', '10000000-0000-4000-8000-000000000004'),
  ('00000000-0000-4000-8000-000000000202', '10000000-0000-4000-8000-000000000005'),
  ('00000000-0000-4000-8000-000000000202', '10000000-0000-4000-8000-000000000006'),
  ('00000000-0000-4000-8000-000000000203', '10000000-0000-4000-8000-000000000007'),
  ('00000000-0000-4000-8000-000000000204', '10000000-0000-4000-8000-000000000008'),
  ('00000000-0000-4000-8000-000000000204', '10000000-0000-4000-8000-000000000009'),
  ('00000000-0000-4000-8000-000000000205', '10000000-0000-4000-8000-000000000010'),
  ('00000000-0000-4000-8000-000000000206', '10000000-0000-4000-8000-000000000011'),
  ('00000000-0000-4000-8000-000000000207', '10000000-0000-4000-8000-000000000012')
) as p(cook, dish)
where exists (select 1 from public.dishes d where d.id = p.dish::uuid)
  and not exists (select 1 from public.dish_photos x where x.dish_id = p.dish::uuid);

insert into public.cook_photos (cook_id, storage_path, sort_order)
select c.id, c.id::text || '/1.jpg', 0
from public.cooks c
where c.id::text in (
  '00000000-0000-4000-8000-000000000201', '00000000-0000-4000-8000-000000000202',
  '00000000-0000-4000-8000-000000000203', '00000000-0000-4000-8000-000000000204',
  '00000000-0000-4000-8000-000000000205', '00000000-0000-4000-8000-000000000206',
  '00000000-0000-4000-8000-000000000207')
  and not exists (select 1 from public.cook_photos x where x.cook_id = c.id);
