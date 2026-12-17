-- All tables. Security (RLS + grants) is in the next migration.
--
-- Conventions:
--   * money = int so'm (never floats)
--   * locations: clients write lat/lng; a generated geography column is used for distance queries
--   * references to people use ON DELETE SET NULL where we must keep the record
--     (orders, money) and CASCADE where the data belongs only to that person

-- ───────────────────────── reference data ─────────────────────────

create table public.platform_settings (
  id                     boolean primary key default true check (id),   -- makes this a single-row table
  commission_bps         int not null default 1000 check (commission_bps between 0 and 5000),  -- 1000 = 10%
  payment_hold_minutes   int not null default 15 check (payment_hold_minutes between 5 and 60),
  accept_timeout_minutes int not null default 20 check (accept_timeout_minutes between 5 and 240),
  max_open_cash_orders   int not null default 3  check (max_open_cash_orders between 1 and 20),
  support_phone          text,
  updated_at             timestamptz not null default now(),
  updated_by             uuid references auth.users on delete set null
);

create table public.service_areas (
  id        uuid primary key default gen_random_uuid(),
  name      text not null,
  area      extensions.geography(MultiPolygon, 4326) not null,
  is_active boolean not null default true
);

create table public.districts (
  id         smallint primary key generated always as identity,
  slug       text not null unique,
  name_uz    text not null,
  name_ru    text not null,
  name_en    text not null,
  center_lat double precision not null,
  center_lng double precision not null
);

create table public.categories (
  id           smallint primary key generated always as identity,
  slug         text not null unique,
  name_uz      text not null,
  name_ru      text not null,
  name_en      text not null,
  sort_order   smallint not null default 0,
  mxik_code    text,   -- tax product code for fiscal receipts (phase 6)
  package_code text
);

create table public.admins (
  user_id    uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

-- ───────────────────────── users ─────────────────────────

-- The phone number is NOT copied here. It stays in auth.users and is only
-- exposed through functions that check you may see it.
create table public.profiles (
  id                    uuid primary key references auth.users on delete cascade,
  full_name             text check (char_length(full_name) between 1 and 80),
  avatar_path           text check (char_length(avatar_path) <= 300),
  locale                public.app_locale not null default 'uz',
  is_banned             boolean not null default false,
  banned_reason         text,
  deletion_requested_at timestamptz,   -- set when deletion must wait for a final cook payout
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create table public.addresses (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles on delete cascade,
  label        text not null default 'home' check (char_length(label) between 1 and 30),
  address_line text not null check (char_length(address_line) between 3 and 200),
  apartment    text check (char_length(apartment) <= 20),
  entrance     text check (char_length(entrance) <= 10),
  floor        text check (char_length(floor) <= 10),
  landmark     text check (char_length(landmark) <= 120),   -- "mo'ljal"
  lat          double precision not null check (lat between -90 and 90),
  lng          double precision not null check (lng between -180 and 180),
  location     extensions.geography(Point, 4326) generated always as
                 (extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography) stored,
  is_default   boolean not null default false,
  created_at   timestamptz not null default now()
);
create index addresses_user_idx on public.addresses (user_id);
create unique index addresses_one_default on public.addresses (user_id) where is_default;

create table public.push_tokens (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles on delete cascade,
  expo_token text not null unique check (char_length(expo_token) <= 200),
  platform   text not null check (platform in ('ios', 'android')),
  updated_at timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);

create table public.blocks (
  blocker_id uuid not null references public.profiles on delete cascade,
  blocked_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);

-- ───────────────────────── cooks ─────────────────────────

create table public.cooks (
  id                uuid primary key references public.profiles on delete cascade,
  display_name      text not null check (char_length(display_name) between 2 and 60),
  bio               text check (char_length(bio) <= 500),
  photo_path        text check (char_length(photo_path) <= 300),
  district_id       smallint not null references public.districts,
  -- Public map point: the real location shifted ~300 m, chosen ONCE so it can't be averaged out.
  public_lat        double precision not null check (public_lat between -90 and 90),
  public_lng        double precision not null check (public_lng between -180 and 180),
  public_location   extensions.geography(Point, 4326) generated always as
                      (extensions.st_setsrid(extensions.st_makepoint(public_lng, public_lat), 4326)::extensions.geography) stored,
  status            public.cook_status not null default 'pending',
  rejection_reason  text,
  is_verified       boolean not null default false,   -- extra admin check; shows the badge
  is_on_vacation    boolean not null default false,
  offers_pickup     boolean not null default true,
  offers_delivery   boolean not null default false,
  delivery_fee      int not null default 0 check (delivery_fee between 0 and 200000),
  delivery_radius_m int not null default 3000 check (delivery_radius_m between 500 and 20000),
  rating_avg        numeric(2,1) not null default 0 check (rating_avg between 0 and 5),
  rating_count      int not null default 0 check (rating_count >= 0),
  completed_orders  int not null default 0 check (completed_orders >= 0),
  approved_at       timestamptz,
  approved_by       uuid references auth.users on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (offers_pickup or offers_delivery)
);
create index cooks_public_location_gix on public.cooks using gist (public_location);
create index cooks_status_idx on public.cooks (status);

-- Exact address: only the cook, admins, and (via a function) a buyer with an accepted pickup order.
create table public.cook_private (
  cook_id      uuid primary key references public.cooks on delete cascade,
  address_line text not null check (char_length(address_line) between 3 and 200),
  apartment    text check (char_length(apartment) <= 20),
  landmark     text check (char_length(landmark) <= 120),
  lat          double precision not null check (lat between -90 and 90),
  lng          double precision not null check (lng between -180 and 180),
  location     extensions.geography(Point, 4326) generated always as
                 (extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography) stored
);

create table public.cook_photos (
  id           uuid primary key default gen_random_uuid(),
  cook_id      uuid not null references public.cooks on delete cascade,
  storage_path text not null check (char_length(storage_path) <= 300),
  sort_order   smallint not null default 0
);
create index cook_photos_cook_idx on public.cook_photos (cook_id);

create table public.cook_documents (
  id           uuid primary key default gen_random_uuid(),
  cook_id      uuid not null references public.cooks on delete cascade,
  kind         text not null check (kind in ('passport', 'id_card')),
  storage_path text not null check (char_length(storage_path) <= 300),
  created_at   timestamptz not null default now()
);
create index cook_documents_cook_idx on public.cook_documents (cook_id);

-- ───────────────────────── dishes, schedule, batches ─────────────────────────

create table public.dishes (
  id            uuid primary key default gen_random_uuid(),
  cook_id       uuid not null references public.cooks on delete cascade,
  category_id   smallint not null references public.categories,
  name          text not null check (char_length(name) between 2 and 80),
  description   text check (char_length(description) <= 1000),
  ingredients   text check (char_length(ingredients) <= 500),
  allergens     public.allergen[] not null,   -- '{}' = cook explicitly chose "no common allergens"
  portion_label text check (char_length(portion_label) <= 30),
  price         int not null check (price between 1000 and 5000000),
  is_archived   boolean not null default false,
  is_hidden     boolean not null default false,   -- moderation, admin only
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, cook_id)   -- lets batches/schedule reference (dish, cook) together
);
create index dishes_cook_idx on public.dishes (cook_id);
create index dishes_name_trgm on public.dishes using gin (name extensions.gin_trgm_ops);

create table public.dish_photos (
  id           uuid primary key default gen_random_uuid(),
  dish_id      uuid not null references public.dishes on delete cascade,
  storage_path text not null check (char_length(storage_path) <= 300),
  sort_order   smallint not null default 0
);
create index dish_photos_dish_idx on public.dish_photos (dish_id);

create table public.schedule_entries (
  id           uuid primary key default gen_random_uuid(),
  cook_id      uuid not null references public.cooks on delete cascade,
  dish_id      uuid not null,
  weekday      smallint not null check (weekday between 1 and 7),   -- ISO: 1 = Monday
  ready_time   time not null,
  cutoff_hours smallint not null default 12 check (cutoff_hours between 0 and 72),
  portions     smallint not null check (portions between 1 and 500),
  is_active    boolean not null default true,
  -- the dish must belong to the same cook
  foreign key (dish_id, cook_id) references public.dishes (id, cook_id) on delete cascade
);
create index schedule_entries_cook_idx on public.schedule_entries (cook_id);

create table public.batches (
  id                uuid primary key default gen_random_uuid(),
  dish_id           uuid not null,
  cook_id           uuid not null references public.cooks on delete cascade,
  schedule_entry_id uuid references public.schedule_entries on delete set null,
  price             int not null check (price between 1000 and 5000000),
  portions_total    int not null check (portions_total between 1 and 500),
  portions_left     int not null,
  ready_at          timestamptz not null,
  order_deadline    timestamptz not null,
  offers_pickup     boolean not null,
  offers_delivery   boolean not null,
  status            public.batch_status not null default 'open',
  created_at        timestamptz not null default now(),
  check (portions_left between 0 and portions_total),   -- the database itself refuses overselling
  check (offers_pickup or offers_delivery),
  unique (schedule_entry_id, ready_at),
  foreign key (dish_id, cook_id) references public.dishes (id, cook_id) on delete cascade
);
create index batches_cook_idx on public.batches (cook_id);
create index batches_dish_idx on public.batches (dish_id);
create index batches_open_idx on public.batches (order_deadline) where status = 'open';

-- ───────────────────────── orders and money ─────────────────────────

create table public.orders (
  id                 uuid primary key default gen_random_uuid(),
  code               text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  buyer_id           uuid references public.profiles on delete set null,
  cook_id            uuid references public.cooks on delete set null,
  idempotency_key    uuid not null,
  status             public.order_status not null,
  fulfillment        public.fulfillment not null,
  delivery_address   jsonb,
  slot_start         timestamptz not null,
  slot_end           timestamptz not null,
  buyer_note         text check (char_length(buyer_note) <= 300),
  subtotal           int not null check (subtotal > 0),
  delivery_fee       int not null check (delivery_fee >= 0),
  total              int not null,
  commission_bps     int not null check (commission_bps between 0 and 5000),
  commission_amount  int not null check (commission_amount >= 0),
  cook_earnings      int not null,
  payment_method     public.pay_method not null,
  payment_status     public.pay_status not null,
  payment_expires_at timestamptz,
  cancel_reason      text check (char_length(cancel_reason) <= 300),
  placed_at          timestamptz,
  accepted_at        timestamptz,
  delivered_at       timestamptz,
  closed_at          timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (buyer_id, idempotency_key),
  check (total = subtotal + delivery_fee),
  check (cook_earnings = subtotal - commission_amount + delivery_fee),
  check (slot_end > slot_start),
  -- delivery orders need an address; after the buyer deletes their account we wipe it (status is final then)
  check (fulfillment = 'pickup' or delivery_address is not null
         or status in ('delivered', 'rejected', 'cancelled', 'expired'))
);
create index orders_buyer_idx on public.orders (buyer_id, created_at desc);
create index orders_cook_idx on public.orders (cook_id, status, created_at desc);
create index orders_pending_payment_idx on public.orders (payment_expires_at) where status = 'pending_payment';

create table public.order_items (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders on delete cascade,
  batch_id   uuid references public.batches on delete set null,
  dish_id    uuid references public.dishes on delete set null,
  dish_name  text not null,
  unit_price int not null check (unit_price > 0),
  quantity   int not null check (quantity between 1 and 50),
  line_total int not null,
  check (line_total = unit_price * quantity)
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_batch_idx on public.order_items (batch_id);

create table public.order_events (
  id          bigint primary key generated always as identity,
  order_id    uuid not null references public.orders on delete cascade,
  from_status public.order_status,
  to_status   public.order_status not null,
  actor_id    uuid,
  actor_role  text not null check (actor_role in ('buyer', 'cook', 'admin', 'system')),
  reason      text,
  created_at  timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, created_at);

create table public.payments (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references public.orders,
  provider        public.pay_method not null check (provider in ('click', 'payme')),
  provider_txn_id text not null,
  amount          int not null check (amount > 0),
  state           text not null,
  create_time     timestamptz not null default now(),
  perform_time    timestamptz,
  cancel_time     timestamptz,
  cancel_reason   int,
  raw             jsonb not null,
  unique (provider, provider_txn_id)
);
create index payments_order_idx on public.payments (order_id);

create table public.refunds (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders,
  payment_id   uuid references public.payments,
  amount       int not null check (amount > 0),
  status       text not null default 'pending' check (status in ('pending', 'done', 'failed', 'manual')),
  reason       text not null,
  attempts     int not null default 0,
  processed_by uuid references auth.users on delete set null,
  created_at   timestamptz not null default now(),
  done_at      timestamptz
);
create index refunds_order_idx on public.refunds (order_id);

create table public.payouts (
  id         uuid primary key default gen_random_uuid(),
  cook_id    uuid references public.cooks on delete set null,
  amount     int not null check (amount > 0),
  status     text not null default 'pending' check (status in ('pending', 'paid', 'cancelled')),
  reference  text,
  created_by uuid references auth.users on delete set null,
  paid_at    timestamptz,
  created_at timestamptz not null default now()
);
create index payouts_cook_idx on public.payouts (cook_id);

-- Append-only. A cook's balance = sum(amount). + platform owes cook, − cook owes platform.
create table public.ledger_entries (
  id         bigint primary key generated always as identity,
  cook_id    uuid references public.cooks on delete set null,
  type       public.ledger_type not null,
  amount     int not null check (amount <> 0),
  order_id   uuid references public.orders,
  payout_id  uuid references public.payouts on delete set null,
  note       text,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index ledger_entries_cook_idx on public.ledger_entries (cook_id, created_at desc);

-- ───────────────────────── chat, reviews, favorites, moderation ─────────────────────────

create table public.messages (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders on delete cascade,
  sender_id  uuid references public.profiles on delete set null,
  body       text not null check (char_length(body) between 1 and 1000),
  is_hidden  boolean not null default false,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index messages_order_idx on public.messages (order_id, created_at);
create index messages_sender_idx on public.messages (sender_id);

create table public.reviews (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null unique references public.orders on delete cascade,
  buyer_id      uuid references public.profiles on delete set null,
  cook_id       uuid not null references public.cooks on delete cascade,
  reviewer_name text not null default '',   -- "Dilnoza R.", filled by trigger (phase 7)
  rating        smallint not null check (rating between 1 and 5),
  comment       text check (char_length(comment) <= 1000),
  is_hidden     boolean not null default false,
  created_at    timestamptz not null default now()
);
create index reviews_cook_idx on public.reviews (cook_id, created_at desc);
create index reviews_buyer_idx on public.reviews (buyer_id);

create table public.review_photos (
  id           uuid primary key default gen_random_uuid(),
  review_id    uuid not null references public.reviews on delete cascade,
  storage_path text not null check (char_length(storage_path) <= 300)
);
create index review_photos_review_idx on public.review_photos (review_id);

create table public.favorite_cooks (
  user_id    uuid not null references public.profiles on delete cascade,
  cook_id    uuid not null references public.cooks on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, cook_id)
);

create table public.favorite_dishes (
  user_id    uuid not null references public.profiles on delete cascade,
  dish_id    uuid not null references public.dishes on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, dish_id)
);

create table public.profanity_words (
  word text primary key check (word = lower(word))
);

create table public.reports (
  id           uuid primary key default gen_random_uuid(),
  reporter_id  uuid references public.profiles on delete set null,
  target_type  public.report_target not null,
  target_id    uuid not null,
  reason       public.report_reason not null,
  details      text check (char_length(details) <= 500),
  status       public.report_status not null default 'open',
  action_taken text,
  resolved_by  uuid references auth.users on delete set null,
  resolved_at  timestamptz,
  created_at   timestamptz not null default now(),
  unique (reporter_id, target_type, target_id)
);
create index reports_open_idx on public.reports (created_at) where status = 'open';

create table public.disputes (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null unique references public.orders on delete cascade,
  opened_by   uuid references public.profiles on delete set null,
  reason      text not null check (char_length(reason) between 5 and 1000),
  status      public.dispute_status not null default 'open',
  resolution  text,
  resolved_by uuid references auth.users on delete set null,
  created_at  timestamptz not null default now(),
  resolved_at timestamptz
);

create table public.notification_outbox (
  id         bigint primary key generated always as identity,
  user_id    uuid not null,
  kind       text not null,
  payload    jsonb not null,
  attempts   int not null default 0,
  sent_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notification_outbox_unsent_idx on public.notification_outbox (created_at) where sent_at is null;
