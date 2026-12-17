-- Phase 3: what buyers see. Both functions run with the CALLER's rights
-- (no security definer), so the normal RLS rules for visitors still apply on
-- top of the filters below.

-- Dishes on sale near a point, nearest first.
create or replace function public.nearby_feed(
  p_lat          double precision,
  p_lng          double precision,
  p_radius_m     int default 10000,
  p_category_ids smallint[] default null,
  p_max_price    int default null,
  p_min_rating   numeric default null,
  p_fulfillment  public.fulfillment default null,
  p_search       text default null,
  p_limit        int default 30,
  p_offset       int default 0
) returns table (
  batch_id          uuid,
  dish_id           uuid,
  cook_id           uuid,
  dish_name         text,
  category_id       smallint,
  price             int,
  portion_label     text,
  photo_path        text,
  allergens         public.allergen[],
  ready_at          timestamptz,
  order_deadline    timestamptz,
  portions_left     int,
  portions_total    int,
  offers_pickup     boolean,
  offers_delivery   boolean,
  can_deliver       boolean,
  delivery_fee      int,
  cook_name         text,
  cook_rating       numeric,
  cook_rating_count int,
  cook_verified     boolean,
  distance_m        int
)
language sql stable set search_path = '' as $$
  with me as (
    select extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography as point
  ),
  q as (
    -- user text is used inside ILIKE: escape its wildcard characters
    select '%' || replace(replace(replace(nullif(trim(p_search), ''), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pattern
  )
  select
    b.id, d.id, c.id,
    d.name, d.category_id, b.price, d.portion_label,
    (select ph.storage_path from public.dish_photos ph where ph.dish_id = d.id order by ph.sort_order limit 1),
    d.allergens,
    b.ready_at, b.order_deadline, b.portions_left, b.portions_total,
    b.offers_pickup, b.offers_delivery,
    (b.offers_delivery and c.offers_delivery and dist.m <= c.delivery_radius_m),
    c.delivery_fee,
    c.display_name, c.rating_avg, c.rating_count, c.is_verified,
    dist.m
  from public.batches b
  join public.dishes d on d.id = b.dish_id
  join public.cooks c on c.id = b.cook_id
  cross join me
  cross join q
  cross join lateral (select extensions.st_distance(c.public_location, me.point)::int as m) dist
  where b.status = 'open'
    and b.order_deadline > now()
    and b.portions_left > 0
    and not d.is_hidden
    and not d.is_archived
    and c.status = 'approved'
    and not c.is_on_vacation
    and extensions.st_dwithin(c.public_location, me.point, least(greatest(p_radius_m, 500), 50000))
    and (p_category_ids is null or d.category_id = any (p_category_ids))
    and (p_max_price is null or b.price <= p_max_price)
    and (p_min_rating is null or c.rating_avg >= p_min_rating)
    and (p_fulfillment is null
         or (p_fulfillment = 'pickup' and b.offers_pickup)
         or (p_fulfillment = 'delivery' and b.offers_delivery and c.offers_delivery and dist.m <= c.delivery_radius_m))
    and (q.pattern is null or d.name ilike q.pattern or c.display_name ilike q.pattern)
    and not exists (
      select 1 from public.blocks bl where bl.blocker_id = (select auth.uid()) and bl.blocked_id = c.id
    )
  order by dist.m, b.ready_at
  limit least(greatest(p_limit, 1), 50)
  offset greatest(p_offset, 0);
$$;

-- Kitchens near a point for the map (public, slightly shifted locations only).
create or replace function public.nearby_cooks(
  p_lat      double precision,
  p_lng      double precision,
  p_radius_m int default 15000
) returns table (
  cook_id       uuid,
  display_name  text,
  photo_path    text,
  lat           double precision,
  lng           double precision,
  rating        numeric,
  rating_count  int,
  is_verified   boolean,
  open_batches  int,
  distance_m    int
)
language sql stable set search_path = '' as $$
  with me as (
    select extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography as point
  )
  select
    c.id,
    c.display_name,
    coalesce(c.photo_path,
             (select p.storage_path from public.cook_photos p where p.cook_id = c.id order by p.sort_order limit 1)),
    c.public_lat,
    c.public_lng,
    c.rating_avg,
    c.rating_count,
    c.is_verified,
    (select count(*)::int
       from public.batches b
       join public.dishes d on d.id = b.dish_id
      where b.cook_id = c.id and b.status = 'open' and b.order_deadline > now()
        and b.portions_left > 0 and not d.is_hidden and not d.is_archived),
    extensions.st_distance(c.public_location, me.point)::int
  from public.cooks c
  cross join me
  where c.status = 'approved'
    and not c.is_on_vacation
    and extensions.st_dwithin(c.public_location, me.point, least(greatest(p_radius_m, 500), 50000))
    and not exists (
      select 1 from public.blocks bl where bl.blocker_id = (select auth.uid()) and bl.blocked_id = c.id
    )
  order by 10
  limit 200;
$$;

grant execute on function public.nearby_feed(double precision, double precision, int, smallint[], int, numeric,
  public.fulfillment, text, int, int) to anon, authenticated;
grant execute on function public.nearby_cooks(double precision, double precision, int) to anon, authenticated;
