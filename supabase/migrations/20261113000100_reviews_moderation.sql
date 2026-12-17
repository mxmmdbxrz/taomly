-- Phase 7: reviews (rating, text, photos), profanity filter, reports queue, disputes.

-- ───────────────────────── profanity filter ─────────────────────────

-- Lower-cases (also Cyrillic, whatever the database locale), folds ё -> е, drops
-- . - _ * (so "С.У.К.А" becomes one word) and turns anything else that isn't a
-- letter into a space ("fuck!!" -> "fuck").
create or replace function private.normalize_words(p text)
returns text language sql immutable set search_path = '' as $$
  select regexp_replace(
    regexp_replace(
      replace(
        lower(translate(coalesce(p, ''),
          'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯЎҚҒҲ',
          'абвгдеёжзийклмнопрстуфхцчшщъыьэюяўқғҳ')),
        'ё', 'е'),
      '[.*_-]+', '', 'g'),
    '[^a-zа-яўқғҳ]+', ' ', 'g');
$$;

-- True when any word STARTS WITH a listed root ("бляд" catches "блядь", but the
-- root inside a normal word, like "употребляю", does not count).
create or replace function private.has_profanity(p text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from regexp_split_to_table(private.normalize_words(p), ' ') as tok
    join public.profanity_words w on tok <> '' and starts_with(tok, w.word)
  );
$$;

-- Starter list (roots). Admins can add more in the admin panel.
insert into public.profanity_words (word) values
  -- Russian
  ('хуй'), ('хуе'), ('хуя'), ('хуи'), ('пизд'), ('ебан'), ('ебат'), ('ебал'), ('ебну'), ('заеб'), ('уеб'),
  ('выеб'), ('долбоеб'), ('еблан'), ('бляд'), ('блят'), ('сука'), ('суки'), ('сучк'), ('мудак'), ('мудил'),
  ('пидор'), ('пидар'), ('гандон'), ('шлюх'), ('залуп'),
  -- Uzbek (Latin and Cyrillic)
  ('jalab'), ('qanjiq'), ('dalbayob'), ('dalbayop'), ('sikay'), ('sikdi'), ('sikib'), ('haromzoda'), ('qotoq'),
  ('жалаб'), ('қанжиқ'), ('далбаёб'), ('далбаеб'),
  -- English
  ('fuck'), ('shit'), ('bitch'), ('cunt'), ('asshole'), ('motherf'), ('bastard'), ('whore'), ('slut'),
  -- Russian swearing typed in Latin letters
  ('blyat'), ('blyad'), ('suka'), ('pizd'), ('nahuy'), ('naxuy'), ('pidor'), ('pidar'), ('gandon')
on conflict (word) do nothing;

-- Public texts written by cooks are checked too.
create or replace function private.dishes_check_words()
returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null
     and (private.has_profanity(new.name) or private.has_profanity(new.description) or private.has_profanity(new.ingredients)) then
    raise exception 'PROFANITY' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger dishes_check_words
  before insert or update of name, description, ingredients on public.dishes
  for each row execute function private.dishes_check_words();

-- ───────────────────────── reviews ─────────────────────────

-- "Dilnoza Rahimova" -> "Dilnoza R."
create or replace function private.short_name(p text)
returns text language sql immutable set search_path = '' as $$
  select case
    when coalesce(trim(p), '') = '' then ''
    when position(' ' in trim(p)) = 0 then trim(p)
    else split_part(trim(p), ' ', 1) || ' ' || left(trim(split_part(trim(p), ' ', 2)), 1) || '.'
  end;
$$;

create or replace function private.reviews_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders;
begin
  select * into v_order from public.orders where id = new.order_id;
  if not found then
    raise exception 'ORDER_NOT_FOUND' using errcode = 'P0002';
  end if;
  new.cook_id := v_order.cook_id;               -- always the order's cook, whatever the app sent
  new.comment := nullif(trim(new.comment), '');
  new.reviewer_name := private.short_name((select full_name from public.profiles where id = new.buyer_id));
  new.is_hidden := false;

  -- Checks for real users (seeds and admins may insert anything).
  if auth.uid() is not null then
    if coalesce(v_order.delivered_at, v_order.updated_at) < now() - interval '14 days' then
      raise exception 'REVIEW_WINDOW_CLOSED' using errcode = 'P0001';
    end if;
    if private.has_profanity(new.comment) then
      raise exception 'PROFANITY' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger reviews_before_insert
  before insert on public.reviews
  for each row execute function private.reviews_before_insert();

-- The cook's rating = average of their visible reviews.
create or replace function private.refresh_cook_rating(p_cook uuid)
returns void language sql security definer set search_path = '' as $$
  update public.cooks c
     set rating_avg = coalesce(s.avg, 0), rating_count = s.n
    from (select round(avg(rating)::numeric, 1) as avg, count(*)::int as n
            from public.reviews where cook_id = p_cook and not is_hidden) s
   where c.id = p_cook;
$$;

create or replace function private.reviews_after_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    perform private.refresh_cook_rating(old.cook_id);
    return old;
  end if;
  perform private.refresh_cook_rating(new.cook_id);
  if tg_op = 'INSERT' then
    insert into public.notification_outbox (user_id, kind, payload)
    select new.cook_id, 'new_review', jsonb_build_object(
      'order_id', o.id, 'code', o.code, 'cook_id', new.cook_id, 'rating', new.rating,
      'preview', left(coalesce(new.comment, ''), 100))
    from public.orders o where o.id = new.order_id;
  end if;
  return new;
end;
$$;

create trigger reviews_after_change
  after insert or delete or update of rating, is_hidden on public.reviews
  for each row execute function private.reviews_after_change();

-- Up to 3 photos per review, stored under the author's own folder.
create or replace function private.review_photos_before_insert()
returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null then
    if (select count(*) from public.review_photos where review_id = new.review_id) >= 3 then
      raise exception 'TOO_MANY_PHOTOS' using errcode = 'P0001';
    end if;
    if new.storage_path not like auth.uid()::text || '/' || new.review_id::text || '/%' then
      raise exception 'BAD_REQUEST' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

create trigger review_photos_before_insert
  before insert on public.review_photos
  for each row execute function private.review_photos_before_insert();

-- ───────────────────────── reports ─────────────────────────

-- Who wrote / owns the reported thing (null if it doesn't exist).
create or replace function private.report_target_owner(p_type public.report_target, p_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select case p_type
    when 'review'  then (select buyer_id from public.reviews where id = p_id)
    when 'message' then (select sender_id from public.messages where id = p_id)
    when 'dish'    then (select cook_id from public.dishes where id = p_id)
    when 'user'    then (select id from public.profiles where id = p_id)
  end;
$$;

-- Validates a new report, and hides a review/message/dish automatically once
-- 3 different people have reported it (an admin can bring it back).
create or replace function private.reports_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_owner uuid := private.report_target_owner(new.target_type, new.target_id);
begin
  if v_owner is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_owner = new.reporter_id then
    raise exception 'BAD_REQUEST' using errcode = 'P0001';
  end if;
  new.details := nullif(trim(new.details), '');
  return new;
end;
$$;

create trigger reports_before_insert
  before insert on public.reports
  for each row execute function private.reports_before_insert();

create or replace function private.set_content_hidden(p_type public.report_target, p_id uuid, p_hidden boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  case p_type
    when 'review'  then update public.reviews  set is_hidden = p_hidden where id = p_id;
    when 'message' then update public.messages set is_hidden = p_hidden where id = p_id;
    when 'dish'    then update public.dishes   set is_hidden = p_hidden where id = p_id;
    else null;
  end case;
end;
$$;

create or replace function private.reports_after_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.target_type <> 'user'
     and (select count(*) from public.reports
           where target_type = new.target_type and target_id = new.target_id and status = 'open') >= 3 then
    perform private.set_content_hidden(new.target_type, new.target_id, true);
  end if;
  return new;
end;
$$;

create trigger reports_after_insert
  after insert on public.reports
  for each row execute function private.reports_after_insert();

-- ───────────────────────── disputes ─────────────────────────

-- "Something went wrong with my order": the buyer or the cook asks an admin to look.
create or replace function public.open_dispute(p_order uuid, p_reason text)
returns public.disputes language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders;
  v_row public.disputes;
  v_reason text := trim(coalesce(p_reason, ''));
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  select * into v_order from public.orders where id = p_order;
  if not found or auth.uid() not in (v_order.buyer_id, v_order.cook_id) then
    raise exception 'ORDER_NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_order.status = 'pending_payment' or v_order.created_at < now() - interval '30 days' then
    raise exception 'DISPUTE_NOT_ALLOWED' using errcode = 'P0001';
  end if;
  if char_length(v_reason) < 5 then
    raise exception 'REASON_REQUIRED' using errcode = 'P0001';
  end if;
  insert into public.disputes (order_id, opened_by, reason)
  values (p_order, auth.uid(), left(v_reason, 1000))
  on conflict (order_id) do nothing
  returning * into v_row;
  if v_row.id is null then
    raise exception 'DISPUTE_EXISTS' using errcode = 'P0001';
  end if;
  return v_row;
end;
$$;

-- ───────────────────────── admin tools ─────────────────────────

-- Open reports with a preview of what was reported. Oldest first.
create or replace function public.admin_open_reports()
returns table (
  id uuid, target_type public.report_target, target_id uuid, reason public.report_reason, details text,
  created_at timestamptz, report_count int, preview text, owner_id uuid, owner_name text, is_hidden boolean
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return query
  select r.id, r.target_type, r.target_id, r.reason, r.details, r.created_at,
    (select count(*)::int from public.reports x
      where x.target_type = r.target_type and x.target_id = r.target_id and x.status = 'open'),
    case r.target_type
      when 'review'  then (select coalesce(v.comment, '★' || v.rating) from public.reviews v where v.id = r.target_id)
      when 'message' then (select m.body from public.messages m where m.id = r.target_id)
      when 'dish'    then (select d.name || coalesce(' — ' || d.description, '') from public.dishes d where d.id = r.target_id)
      when 'user'    then (select p.full_name from public.profiles p where p.id = r.target_id)
    end,
    private.report_target_owner(r.target_type, r.target_id),
    (select p.full_name from public.profiles p where p.id = private.report_target_owner(r.target_type, r.target_id)),
    case r.target_type
      when 'review'  then (select v.is_hidden from public.reviews v where v.id = r.target_id)
      when 'message' then (select m.is_hidden from public.messages m where m.id = r.target_id)
      when 'dish'    then (select d.is_hidden from public.dishes d where d.id = r.target_id)
      when 'user'    then (select p.is_banned from public.profiles p where p.id = r.target_id)
    end
  from public.reports r
  where r.status = 'open'
  order by r.created_at
  limit 200;
end;
$$;

-- p_action: 'dismiss' (nothing wrong; shows hidden content again), 'hide' (hide the
-- content), 'ban' (hide it and ban its author). Closes every open report on the same thing.
create or replace function public.admin_resolve_report(p_report uuid, p_action text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_rep public.reports;
  v_owner uuid;
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  select * into v_rep from public.reports where id = p_report;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if p_action not in ('dismiss', 'hide', 'ban') then
    raise exception 'BAD_REQUEST' using errcode = 'P0001';
  end if;
  v_owner := private.report_target_owner(v_rep.target_type, v_rep.target_id);

  if p_action = 'dismiss' then
    perform private.set_content_hidden(v_rep.target_type, v_rep.target_id, false);
  else
    perform private.set_content_hidden(v_rep.target_type, v_rep.target_id, true);
  end if;
  if p_action = 'ban' and v_owner is not null then
    update public.profiles
       set is_banned = true, banned_reason = coalesce(nullif(trim(p_note), ''), 'Reported: ' || v_rep.reason::text)
     where id = v_owner;
  end if;

  update public.reports
     set status = (case when p_action = 'dismiss' then 'dismissed' else 'actioned' end)::public.report_status,
         action_taken = p_action || coalesce(': ' || nullif(trim(p_note), ''), ''),
         resolved_by = auth.uid(), resolved_at = now()
   where target_type = v_rep.target_type and target_id = v_rep.target_id and status = 'open';
end;
$$;

create or replace function public.admin_open_disputes()
returns table (
  id uuid, order_id uuid, order_code text, order_total int, order_status public.order_status,
  payment_method public.pay_method, opened_by_name text, opened_by_cook boolean, buyer_name text,
  cook_name text, reason text, created_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  return query
  select d.id, o.id, o.code, o.total, o.status, o.payment_method,
    (select p.full_name from public.profiles p where p.id = d.opened_by),
    d.opened_by = o.cook_id,
    (select p.full_name from public.profiles p where p.id = o.buyer_id),
    (select c.display_name from public.cooks c where c.id = o.cook_id),
    d.reason, d.created_at
  from public.disputes d
  join public.orders o on o.id = d.order_id
  where d.status = 'open'
  order by d.created_at;
end;
$$;

create or replace function public.admin_resolve_dispute(p_dispute uuid, p_status public.dispute_status, p_resolution text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_status = 'open' or char_length(trim(coalesce(p_resolution, ''))) < 3 then
    raise exception 'REASON_REQUIRED' using errcode = 'P0001';
  end if;
  update public.disputes
     set status = p_status, resolution = left(trim(p_resolution), 1000), resolved_by = auth.uid(), resolved_at = now()
   where id = p_dispute and status = 'open';
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
end;
$$;

-- Hide or show one review without a report (e.g. spotted in the admin panel).
create or replace function public.admin_set_review_hidden(p_review uuid, p_hidden boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  update public.reviews set is_hidden = p_hidden where id = p_review;
end;
$$;

-- Only signed-in users (the functions check admin / participant themselves).
revoke execute on function public.open_dispute(uuid, text) from public, anon;
revoke execute on function public.admin_open_reports() from public, anon;
revoke execute on function public.admin_resolve_report(uuid, text, text) from public, anon;
revoke execute on function public.admin_open_disputes() from public, anon;
revoke execute on function public.admin_resolve_dispute(uuid, public.dispute_status, text) from public, anon;
revoke execute on function public.admin_set_review_hidden(uuid, boolean) from public, anon;
grant execute on function public.open_dispute(uuid, text), public.admin_open_reports(),
  public.admin_resolve_report(uuid, text, text), public.admin_open_disputes(),
  public.admin_resolve_dispute(uuid, public.dispute_status, text), public.admin_set_review_hidden(uuid, boolean)
  to authenticated;
