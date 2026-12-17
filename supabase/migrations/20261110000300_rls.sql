-- Row-level security for every table.
--
-- How to read this file:
--   * "enable row level security" with NO policy = nobody except the service role
--     (edge functions) can read or write that table.
--   * Policies say which ROWS a role can see/change.
--   * Column grants (revoke/grant update (...)) say which COLUMNS a role can change,
--     e.g. a cook may edit their bio but never their own "status".
--   * We write (select auth.uid()) instead of auth.uid() so Postgres evaluates it
--     once per query instead of once per row.

-- ───────────────────────── helper functions ─────────────────────────
-- security definer = runs with the owner's rights, so it can look at rows the
-- caller can't see. search_path = '' forces fully-qualified names (prevents
-- search-path hijacking). They only return true/false, never data.

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
$$;

-- Approved cook whose account is not banned or being deleted.
create or replace function private.cook_is_public(p_cook uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.cooks c
    join public.profiles p on p.id = c.id
    where c.id = p_cook
      and c.status = 'approved'
      and not p.is_banned
      and p.deletion_requested_at is null
  );
$$;

-- The current user is the buyer, or the cook of an order that is visible to cooks
-- (a cook never sees an online order before it is paid).
create or replace function private.is_order_participant(p_order uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.orders o
    where o.id = p_order
      and (o.buyer_id = (select auth.uid())
           or (o.cook_id = (select auth.uid()) and o.status <> 'pending_payment'))
  );
$$;

-- The current user and p_user are the two sides of at least one order.
create or replace function private.shares_order_with(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.orders o
    where (o.buyer_id = (select auth.uid()) and o.cook_id = p_user)
       or (o.cook_id = (select auth.uid()) and o.buyer_id = p_user and o.status <> 'pending_payment')
  );
$$;

-- Either side of the order has blocked the other.
create or replace function private.order_has_block(p_order uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.orders o
    join public.blocks b
      on (b.blocker_id = o.buyer_id and b.blocked_id = o.cook_id)
      or (b.blocker_id = o.cook_id and b.blocked_id = o.buyer_id)
    where o.id = p_order
  );
$$;

-- Chat stays open while the order is active and for 3 days after it ends.
create or replace function private.chat_is_open(p_order uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.orders o
    where o.id = p_order
      and o.status not in ('pending_payment', 'expired')
      and (o.status not in ('delivered', 'rejected', 'cancelled')
           or coalesce(o.closed_at, o.updated_at) > now() - interval '3 days')
  );
$$;

revoke all on all functions in schema private from public;
grant execute on function
  private.is_admin(),
  private.cook_is_public(uuid),
  private.is_order_participant(uuid),
  private.shares_order_with(uuid),
  private.order_has_block(uuid),
  private.chat_is_open(uuid)
to anon, authenticated, service_role;

-- ───────────────────────── base table privileges ─────────────────────────
-- Explicit, so we don't depend on Supabase's default grants. Everything below
-- then NARROWS these with revokes and RLS policies.
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- ───────────────────────── enable RLS everywhere ─────────────────────────

alter table public.platform_settings   enable row level security;
alter table public.service_areas       enable row level security;
alter table public.districts           enable row level security;
alter table public.categories          enable row level security;
alter table public.admins              enable row level security;
alter table public.profiles            enable row level security;
alter table public.addresses           enable row level security;
alter table public.push_tokens         enable row level security;
alter table public.blocks              enable row level security;
alter table public.cooks               enable row level security;
alter table public.cook_private        enable row level security;
alter table public.cook_photos         enable row level security;
alter table public.cook_documents      enable row level security;
alter table public.dishes              enable row level security;
alter table public.dish_photos         enable row level security;
alter table public.schedule_entries    enable row level security;
alter table public.batches             enable row level security;
alter table public.orders              enable row level security;
alter table public.order_items         enable row level security;
alter table public.order_events        enable row level security;
alter table public.payments            enable row level security;  -- no policies: server only
alter table public.refunds             enable row level security;
alter table public.payouts             enable row level security;
alter table public.ledger_entries      enable row level security;
alter table public.messages            enable row level security;
alter table public.reviews             enable row level security;
alter table public.review_photos       enable row level security;
alter table public.favorite_cooks      enable row level security;
alter table public.favorite_dishes     enable row level security;
alter table public.profanity_words     enable row level security;
alter table public.reports             enable row level security;
alter table public.disputes            enable row level security;
alter table public.notification_outbox enable row level security;  -- no policies: server only

-- ───────────────────────── reference data ─────────────────────────

create policy "settings: anyone reads" on public.platform_settings
  for select to anon, authenticated using (true);
create policy "settings: admin updates" on public.platform_settings
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "service_areas: anyone reads" on public.service_areas
  for select to anon, authenticated using (true);
create policy "service_areas: admin writes" on public.service_areas
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "districts: anyone reads" on public.districts
  for select to anon, authenticated using (true);
create policy "districts: admin writes" on public.districts
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "categories: anyone reads" on public.categories
  for select to anon, authenticated using (true);
create policy "categories: admin writes" on public.categories
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "admins: admin reads" on public.admins
  for select to authenticated using ((select private.is_admin()));

-- ───────────────────────── users ─────────────────────────

create policy "profiles: self, order counterpart, admin read" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()) or private.shares_order_with(id));
create policy "profiles: self updates" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- profiles are created by the signup trigger, never by clients
revoke insert, delete on public.profiles from anon, authenticated;
revoke update on public.profiles from anon, authenticated;
grant update (full_name, avatar_path, locale) on public.profiles to authenticated;

create policy "addresses: owner or admin reads" on public.addresses
  for select to authenticated using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "addresses: owner inserts" on public.addresses
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "addresses: owner updates" on public.addresses
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "addresses: owner deletes" on public.addresses
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "push_tokens: owner" on public.push_tokens
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "blocks: blocker reads" on public.blocks
  for select to authenticated using (blocker_id = (select auth.uid()));
create policy "blocks: blocker inserts" on public.blocks
  for insert to authenticated with check (blocker_id = (select auth.uid()));
create policy "blocks: blocker deletes" on public.blocks
  for delete to authenticated using (blocker_id = (select auth.uid()));

-- ───────────────────────── cooks ─────────────────────────

create policy "cooks: public if approved; self; admin" on public.cooks
  for select to anon, authenticated
  using (private.cook_is_public(id) or id = (select auth.uid()) or (select private.is_admin()));
create policy "cooks: self updates" on public.cooks
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
-- created by submit_cook_application() (phase 2); status/rating/verified are never client-editable
revoke insert, delete on public.cooks from anon, authenticated;
revoke update on public.cooks from anon, authenticated;
grant update (display_name, bio, photo_path, is_on_vacation, offers_pickup,
              offers_delivery, delivery_fee, delivery_radius_m) on public.cooks to authenticated;

create policy "cook_private: self or admin reads" on public.cook_private
  for select to authenticated using (cook_id = (select auth.uid()) or (select private.is_admin()));
revoke insert, update, delete on public.cook_private from anon, authenticated;  -- via RPC only

create policy "cook_photos: public if cook public; self; admin" on public.cook_photos
  for select to anon, authenticated
  using (private.cook_is_public(cook_id) or cook_id = (select auth.uid()) or (select private.is_admin()));
create policy "cook_photos: self inserts" on public.cook_photos
  for insert to authenticated with check (cook_id = (select auth.uid()));
create policy "cook_photos: self deletes" on public.cook_photos
  for delete to authenticated using (cook_id = (select auth.uid()));
revoke update on public.cook_photos from anon, authenticated;

create policy "cook_documents: self or admin reads" on public.cook_documents
  for select to authenticated using (cook_id = (select auth.uid()) or (select private.is_admin()));
create policy "cook_documents: self inserts" on public.cook_documents
  for insert to authenticated with check (cook_id = (select auth.uid()));
revoke update, delete on public.cook_documents from anon, authenticated;

-- ───────────────────────── dishes, schedule, batches ─────────────────────────

create policy "dishes: public if visible; self; admin" on public.dishes
  for select to anon, authenticated
  using ((not is_hidden and private.cook_is_public(cook_id))
         or cook_id = (select auth.uid()) or (select private.is_admin()));
create policy "dishes: cook inserts own" on public.dishes
  for insert to authenticated with check (cook_id = (select auth.uid()));
create policy "dishes: cook updates own" on public.dishes
  for update to authenticated using (cook_id = (select auth.uid())) with check (cook_id = (select auth.uid()));
create policy "dishes: cook deletes own" on public.dishes
  for delete to authenticated using (cook_id = (select auth.uid()));
revoke insert, update on public.dishes from anon, authenticated;
grant insert (cook_id, category_id, name, description, ingredients, allergens, portion_label, price)
  on public.dishes to authenticated;
grant update (category_id, name, description, ingredients, allergens, portion_label, price, is_archived)
  on public.dishes to authenticated;

-- dish photos follow their dish: the subquery runs under the caller's RLS on dishes
create policy "dish_photos: visible if dish visible" on public.dish_photos
  for select to anon, authenticated
  using (exists (select 1 from public.dishes d where d.id = dish_id));
create policy "dish_photos: cook inserts" on public.dish_photos
  for insert to authenticated
  with check (exists (select 1 from public.dishes d where d.id = dish_id and d.cook_id = (select auth.uid())));
create policy "dish_photos: cook deletes" on public.dish_photos
  for delete to authenticated
  using (exists (select 1 from public.dishes d where d.id = dish_id and d.cook_id = (select auth.uid())));
revoke update on public.dish_photos from anon, authenticated;

create policy "schedule: cook owns" on public.schedule_entries
  for all to authenticated using (cook_id = (select auth.uid())) with check (cook_id = (select auth.uid()));
create policy "schedule: admin reads" on public.schedule_entries
  for select to authenticated using ((select private.is_admin()));

create policy "batches: public if cook public; self; admin" on public.batches
  for select to anon, authenticated
  using (private.cook_is_public(cook_id) or cook_id = (select auth.uid()) or (select private.is_admin()));
create policy "batches: approved cook inserts own" on public.batches
  for insert to authenticated
  with check (cook_id = (select auth.uid())
              and exists (select 1 from public.cooks c where c.id = (select auth.uid()) and c.status = 'approved'));
create policy "batches: cook updates own" on public.batches
  for update to authenticated using (cook_id = (select auth.uid())) with check (cook_id = (select auth.uid()));
revoke insert, update, delete on public.batches from anon, authenticated;
grant insert (dish_id, cook_id, schedule_entry_id, price, portions_total, portions_left,
              ready_at, order_deadline, offers_pickup, offers_delivery) on public.batches to authenticated;
grant update (portions_total, order_deadline, status) on public.batches to authenticated;

-- ───────────────────────── orders and money ─────────────────────────
-- Clients only READ these. All writes go through security-definer functions
-- (place_order, transition_order, payment callbacks) added in later phases.

create policy "orders: buyer, cook (once paid), admin read" on public.orders
  for select to authenticated
  using (buyer_id = (select auth.uid())
         or (cook_id = (select auth.uid()) and status <> 'pending_payment')
         or (select private.is_admin()));

-- items and events follow their order (subquery runs under the caller's RLS on orders)
create policy "order_items: visible with order" on public.order_items
  for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id));
create policy "order_events: visible with order" on public.order_events
  for select to authenticated using (exists (select 1 from public.orders o where o.id = order_id));

create policy "refunds: admin reads" on public.refunds
  for select to authenticated using ((select private.is_admin()));

create policy "payouts: own cook or admin reads" on public.payouts
  for select to authenticated using (cook_id = (select auth.uid()) or (select private.is_admin()));

create policy "ledger: own cook or admin reads" on public.ledger_entries
  for select to authenticated using (cook_id = (select auth.uid()) or (select private.is_admin()));

revoke insert, update, delete on
  public.orders, public.order_items, public.order_events, public.payments,
  public.refunds, public.payouts, public.ledger_entries, public.notification_outbox
from anon, authenticated;
revoke select on public.payments, public.notification_outbox from anon, authenticated;

-- ───────────────────────── chat ─────────────────────────

create policy "messages: participants (not hidden) or admin read" on public.messages
  for select to authenticated
  using ((private.is_order_participant(order_id) and not is_hidden) or (select private.is_admin()));
create policy "messages: participant sends" on public.messages
  for insert to authenticated
  with check (sender_id = (select auth.uid())
              and private.is_order_participant(order_id)
              and private.chat_is_open(order_id)
              and not private.order_has_block(order_id));
revoke insert, update, delete on public.messages from anon, authenticated;
grant insert (order_id, sender_id, body) on public.messages to authenticated;

-- ───────────────────────── reviews ─────────────────────────

create policy "reviews: public if visible; author; cook; admin" on public.reviews
  for select to anon, authenticated
  using ((not is_hidden and private.cook_is_public(cook_id))
         or buyer_id = (select auth.uid()) or cook_id = (select auth.uid()) or (select private.is_admin()));
create policy "reviews: buyer of a delivered order" on public.reviews
  for insert to authenticated
  with check (buyer_id = (select auth.uid())
              and exists (select 1 from public.orders o
                          where o.id = order_id
                            and o.buyer_id = (select auth.uid())
                            and o.cook_id = reviews.cook_id
                            and o.status = 'delivered'));
revoke insert, update, delete on public.reviews from anon, authenticated;
grant insert (order_id, buyer_id, cook_id, rating, comment) on public.reviews to authenticated;

create policy "review_photos: visible with review" on public.review_photos
  for select to anon, authenticated using (exists (select 1 from public.reviews r where r.id = review_id));
create policy "review_photos: author inserts" on public.review_photos
  for insert to authenticated
  with check (exists (select 1 from public.reviews r where r.id = review_id and r.buyer_id = (select auth.uid())));
create policy "review_photos: author deletes" on public.review_photos
  for delete to authenticated
  using (exists (select 1 from public.reviews r where r.id = review_id and r.buyer_id = (select auth.uid())));
revoke update on public.review_photos from anon, authenticated;

-- ───────────────────────── favorites ─────────────────────────

create policy "favorite_cooks: owner" on public.favorite_cooks
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "favorite_dishes: owner" on public.favorite_dishes
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ───────────────────────── moderation ─────────────────────────

create policy "profanity: admin" on public.profanity_words
  for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "reports: reporter or admin reads" on public.reports
  for select to authenticated using (reporter_id = (select auth.uid()) or (select private.is_admin()));
create policy "reports: user files" on public.reports
  for insert to authenticated with check (reporter_id = (select auth.uid()));
create policy "reports: admin updates" on public.reports
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
revoke insert, delete on public.reports from anon, authenticated;
grant insert (reporter_id, target_type, target_id, reason, details) on public.reports to authenticated;

create policy "disputes: participants or admin read" on public.disputes
  for select to authenticated
  using (private.is_order_participant(order_id) or (select private.is_admin()));
create policy "disputes: admin updates" on public.disputes
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
revoke insert, delete on public.disputes from anon, authenticated;  -- opened via open_dispute() (phase 7)
