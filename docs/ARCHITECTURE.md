# Qo'shni Oshxona: Architecture, Schema and Build Plan

Status: **approved 2026-11-10**. Phase 1 built.

### Changes made while building Phase 1
- **npm workspaces instead of pnpm + Turborepo.** pnpm wasn't installed, npm hoists by default (what React Native needs), and Expo supports it officially. One less tool to learn. Root `overrides` pins a single React version.
- **Expo SDK 58, routes in `apps/mobile/src/app/`** (the current Expo convention).
- **Locations: clients write `lat`/`lng`; the `geography` column is generated from them.** Simpler for the app (PostGIS values come back as hex otherwise).
- **New table `sms_send_log` + `register_sms_send()`:** per-phone SMS limit (5/hour, 10/day), stores only a SHA-256 of the number.
- **Reviewer test numbers:** `+998 99 000 01 01` (buyer) and `+998 99 000 01 02` (cook).
- **Three app variants** (development / preview / production) with different bundle IDs so they can be installed side by side. Store ID: `uz.qoshnioshxona.app`.
- **Profiles have `deletion_requested_at`;** foreign keys from money tables use `ON DELETE SET NULL` so deleting an account never breaks accounting rows.

---

## 1. Big picture

```
 ┌──────────────────────────┐        ┌────────────────────────────┐
 │  Mobile app (Expo)       │        │  Admin web (Next.js)       │
 │  buyer + cook modes      │        │  admin panel + /legal pages│
 └────────────┬─────────────┘        └─────────────┬──────────────┘
              │ supabase-js (user JWT, RLS applies)│ @supabase/ssr (admin JWT)
              ▼                                    ▼
 ┌──────────────────────────────────────────────────────────────────┐
 │ Supabase                                                         │
 │  Postgres + PostGIS   ← all business rules live here (RPCs)      │
 │  Auth (phone OTP)     → Send-SMS hook → Edge Fn → Eskiz          │
 │  Storage (photos public, ID docs private)                        │
 │  Realtime (orders, messages)                                     │
 │  Edge Functions: sms hook, payme, click, push, refunds, delete   │
 │  pg_cron: expire unpaid orders, close batches, weekly schedule   │
 └───────────────┬──────────────────────────────┬───────────────────┘
                 ▼                              ▼
        Click / Payme APIs              Expo Push service
```

### Key decisions (and why)

| Decision | Why |
|---|---|
| **One mobile app** with a "Become a cook" switch, not two apps | One store listing, one review, cooks also buy food. Cook screens live in their own route group with a bigger, simpler UI. |
| **Business rules in Postgres functions (RPCs)**, not in the client and mostly not in Edge Functions | Placing an order, decrementing portions, computing money and changing status must be atomic. A Postgres function runs in one transaction, so "check portions + decrement + create order" can't half-happen. They are also easy to test with pgTAP. |
| **Clients can't INSERT/UPDATE orders, payments, ledger directly** | RLS gives them SELECT only. All writes go through RPCs that check who you are and what's allowed. |
| **Edge Functions only where we need secrets or outside HTTP** | SMS, Click, Payme, push, account deletion. Everything else is SQL. |
| **Money is integer so'm (`int`/`bigint`), never floats** | No rounding drift. Payme wants tiyin, so its adapter multiplies by 100 at the boundary. |
| **Checkout calls `quote_order` on the server** to show totals | The money formula exists in exactly one place (SQL). The client never calculates prices. |
| **Browse without login; login needed at checkout** | Apple guideline 5.1.1 discourages forcing login for features that don't need an account. It also helps conversion. |
| **Cook's exact address is private** | Public map shows a point shifted ~300 m (fixed once, so it can't be averaged out). The exact address is revealed only to a buyer with an accepted pickup order. Safety for home cooks matters. |
| **Supabase Auth phone OTP + "Send SMS hook"** | Supabase generates and checks codes; our Edge Function only delivers the SMS through a swappable `SmsProvider` (Eskiz first). We don't write our own OTP crypto. |
| **Reviewer test numbers use Supabase's built-in "test OTP" list** | It maps one specific phone to one fixed code. The code doesn't work for any other number, by design. |
| **A batch is the only thing you can order** | "Today's somsa, 20 portions, ready 13:00" and "Friday plov, 30 portions, order by Thursday 20:00" are both batches. A dish is the menu template; a batch is a sellable instance with portions and deadlines. One model, one ordering flow. |
| **Online orders start as `pending_payment`** (hidden from the cook) | The cook only sees an order once it's paid (or it's cash). Unpaid orders expire after 15 minutes and give their portions back. |
| **Append-only ledger for cook balances** | Balance = sum of entries. Nothing is ever edited, so the history always explains the number. Cash orders create a *negative* entry (the cook collected the platform's commission in cash). |

---

## 2. Monorepo structure

npm workspaces (see "Changes made while building Phase 1"). npm hoists packages into one flat `node_modules`, which React Native tooling expects.

```
qoshni-oshxona/
├─ apps/
│  ├─ mobile/                      Expo + Expo Router + TypeScript
│  │  ├─ app/                      routes (file = screen)
│  │  │  ├─ _layout.tsx            providers: i18n, query client, auth, Sentry
│  │  │  ├─ (auth)/phone.tsx, code.tsx, name.tsx
│  │  │  ├─ (buyer)/(tabs)/index.tsx (feed), map.tsx, orders.tsx, favorites.tsx, profile.tsx
│  │  │  ├─ (buyer)/dish/[id].tsx, cook/[id].tsx, cart.tsx, checkout.tsx
│  │  │  ├─ (buyer)/order/[id]/index.tsx, chat.tsx, review.tsx
│  │  │  ├─ (cook)/onboarding/…    step-by-step, photo-first
│  │  │  ├─ (cook)/(tabs)/inbox.tsx, menu.tsx, schedule.tsx, earnings.tsx, shop.tsx
│  │  │  ├─ (cook)/batch/new.tsx   the "under 60 seconds" flow
│  │  │  └─ settings/…, addresses/…, delete-account.tsx
│  │  ├─ src/
│  │  │  ├─ features/<feature>/    hooks + components per feature (feed, orders, chat…)
│  │  │  ├─ ui/                    Button, BigButton, Screen, EmptyState, ErrorState…
│  │  │  ├─ lib/                   supabase.ts, sentry.ts, analytics.ts, location.ts, push.ts
│  │  │  └─ stores/cart.ts         Zustand, persisted
│  │  ├─ assets/                   icon, splash, sounds/new_order.wav
│  │  ├─ app.config.ts, eas.json, .env.example
│  └─ admin/                       Next.js (App Router)
│     ├─ app/(admin)/cooks, orders, reports, disputes, payouts, settings, metrics
│     ├─ app/legal/privacy, terms, delete-account   ← public URLs for the stores
│     └─ .env.example
├─ packages/
│  ├─ shared/                      DB types (generated), zod schemas, order status
│  │                               metadata, formatSom(), phone utils, constants
│  └─ i18n/                        uz.json, ru.json, en.json + setup used by both apps
├─ supabase/
│  ├─ config.toml
│  ├─ migrations/                  numbered SQL files (schema below)
│  ├─ functions/
│  │  ├─ _shared/                  sms/ (SmsProvider + eskiz.ts + console.ts),
│  │  │                            payments/ (click.ts, payme.ts), push.ts, http.ts
│  │  ├─ send-sms-hook/            Auth hook → SmsProvider
│  │  ├─ payme/                    Payme Merchant API (JSON-RPC) endpoint
│  │  ├─ click/                    Click Prepare + Complete endpoints
│  │  ├─ payment-link/             builds the Click/Payme checkout URL for an order
│  │  ├─ send-push/                drains notification_outbox → Expo push
│  │  ├─ process-refunds/          retries refunds
│  │  └─ delete-account/
│  ├─ tests/                       pgTAP: rls/*.sql, orders/*.sql, money/*.sql
│  └─ seed.sql                     Tashkent test data
├─ legal/                          privacy-policy.*.md, terms.*.md, data-collection.md
├─ docs/ARCHITECTURE.md            this file
├─ PROGRESS.md
├─ package.json (workspaces), vitest.config.mts, tsconfig.base.json
└─ .github/workflows/ci.yml        typecheck, lint, unit tests, pgTAP
```

### Main libraries (mobile)
- **TanStack Query** for server data (caching, retries, loading/error states), **Zustand** for the cart.
- **react-hook-form + zod** for forms; the same zod schemas live in `packages/shared`.
- **expo-image**, **expo-image-picker** + **expo-image-manipulator** (resize to ~1600 px / JPEG before upload so it works on slow mobile data).
- **FlashList** for the feed, **react-native-maps** + **expo-location**.
- **i18next + react-i18next + expo-localization**.
- **expo-notifications**, **expo-audio** (order alert sound), **expo-web-browser** (Click/Payme checkout).
- **@sentry/react-native**, **posthog-react-native**.
- Styling: plain `StyleSheet` + a small theme file (colors, spacing, font sizes). No styling framework, to keep it readable.

---

## 3. Database schema

Conventions:
- Every table has RLS **enabled**. A table with RLS on and **no policy** is invisible to app users; only the service role (Edge Functions) can touch it. That is deliberate for `payments`, `refunds`, `notification_outbox`.
- Helper functions live in a `private` schema that is not exposed through the API.
- All `security definer` functions use `set search_path = ''` and fully-qualified names.
- In policies we write `(select auth.uid())` instead of `auth.uid()` so Postgres evaluates it once per query (a Supabase performance recommendation).
- Timestamps are `timestamptz` (stored UTC). Anything that depends on "today" or weekdays converts with `at time zone 'Asia/Tashkent'`.

### 3.1 Extensions, schemas, enums

```sql
create extension if not exists postgis;     -- distances, map
create extension if not exists pg_trgm;     -- fuzzy dish search
create extension if not exists pg_cron;     -- scheduled jobs
create extension if not exists pg_net;      -- HTTP from DB (calls Edge Functions)
create schema if not exists private;

create type app_locale     as enum ('uz','ru','en');
create type cook_status    as enum ('pending','approved','rejected','suspended');
create type fulfillment    as enum ('pickup','delivery');
create type batch_status   as enum ('open','closed','cancelled');
create type order_status   as enum ('pending_payment','placed','accepted','cooking','ready',
                                    'on_the_way','delivered','rejected','cancelled','expired');
create type pay_method     as enum ('cash','click','payme');
create type pay_status     as enum ('unpaid','pending','paid','refund_pending','refunded','failed');
create type allergen       as enum ('gluten','dairy','eggs','nuts','peanuts','sesame','soy',
                                    'fish','shellfish','mustard','celery','sulphites');
create type report_target  as enum ('dish','review','user','message');
create type report_reason  as enum ('spam','offensive','unsafe_food','fake','harassment','other');
create type report_status  as enum ('open','actioned','dismissed');
create type dispute_status as enum ('open','resolved_refund','resolved_no_refund','closed');
create type ledger_type    as enum ('order_earning','cash_commission','refund_reversal',
                                    'payout','adjustment');
```

### 3.2 Platform and reference data

```sql
-- Single-row settings table (the check makes a second row impossible)
create table public.platform_settings (
  id                     boolean primary key default true check (id),
  commission_bps         int  not null default 1000 check (commission_bps between 0 and 5000), -- 1000 = 10%
  payment_hold_minutes   int  not null default 15,
  accept_timeout_minutes int  not null default 20,   -- cook must accept "today" orders within this
  max_open_cash_orders   int  not null default 3,    -- anti no-show protection per buyer
  updated_at             timestamptz not null default now(),
  updated_by             uuid references auth.users
);

create table public.service_areas (
  id        uuid primary key default gen_random_uuid(),
  name      text not null,
  area      geography(MultiPolygon, 4326) not null,
  is_active boolean not null default true
);

create table public.districts (           -- Tashkent's 12 tumans
  id      smallint primary key generated always as identity,
  slug    text unique not null,
  name_uz text not null, name_ru text not null, name_en text not null,
  center  geography(Point, 4326) not null
);

create table public.categories (
  id           smallint primary key generated always as identity,
  slug         text unique not null,          -- plov, manti, somsa, lagman, shorva, salad, bread, dessert, other
  name_uz      text not null, name_ru text not null, name_en text not null,
  sort_order   smallint not null default 0,
  mxik_code    text,                          -- tax product code for fiscal receipts (see §8)
  package_code text
);

create table public.admins (
  user_id    uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
```

### 3.3 Users

```sql
-- Phone is NOT copied here: it stays in auth.users and is only exposed through
-- functions that check you are allowed to see it (e.g. your active order's counterpart).
create table public.profiles (
  id            uuid primary key references auth.users on delete cascade,
  full_name     text check (char_length(full_name) between 1 and 80),
  avatar_path   text,
  locale        app_locale not null default 'uz',
  is_banned     boolean not null default false,
  banned_reason text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
-- users may only change these columns; is_banned etc. are admin-only
revoke update on public.profiles from authenticated;
grant  update (full_name, avatar_path, locale) on public.profiles to authenticated;

create table public.addresses (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles on delete cascade,
  label        text not null default 'home' check (char_length(label) <= 30),
  address_line text not null check (char_length(address_line) between 3 and 200),
  apartment    text check (char_length(apartment) <= 20),
  entrance     text check (char_length(entrance) <= 10),
  floor        text check (char_length(floor) <= 10),
  landmark     text check (char_length(landmark) <= 120),   -- "mo'ljal": how people actually find homes in Tashkent
  location     geography(Point, 4326) not null,
  is_default   boolean not null default false,
  created_at   timestamptz not null default now()
);
create unique index addresses_one_default on public.addresses(user_id) where is_default;

create table public.push_tokens (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles on delete cascade,
  expo_token text not null unique,
  platform   text not null check (platform in ('ios','android')),
  updated_at timestamptz not null default now()
);

create table public.blocks (
  blocker_id uuid not null references public.profiles on delete cascade,
  blocked_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
```

### 3.4 Cooks

```sql
create table public.cooks (
  id                uuid primary key references public.profiles on delete cascade,
  display_name      text not null check (char_length(display_name) between 2 and 60),
  bio               text check (char_length(bio) <= 500),
  photo_path        text,
  district_id       smallint not null references public.districts,
  public_location   geography(Point, 4326) not null,  -- exact point shifted ~300 m, set once
  status            cook_status not null default 'pending',
  rejection_reason  text,
  is_verified       boolean not null default false,    -- extra admin check (video call / visit); shows the badge
  is_on_vacation    boolean not null default false,
  offers_pickup     boolean not null default true,
  offers_delivery   boolean not null default false,
  delivery_fee      int not null default 0 check (delivery_fee between 0 and 200000),
  delivery_radius_m int not null default 3000 check (delivery_radius_m between 500 and 20000),
  rating_avg        numeric(2,1) not null default 0,   -- maintained by trigger
  rating_count      int not null default 0,
  completed_orders  int not null default 0,
  approved_at       timestamptz,
  approved_by       uuid references auth.users,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (offers_pickup or offers_delivery)
);
create index cooks_public_location_gix on public.cooks using gist (public_location);
revoke insert, update on public.cooks from authenticated;     -- created via submit_cook_application()
grant update (display_name, bio, photo_path, is_on_vacation, offers_pickup,
              offers_delivery, delivery_fee, delivery_radius_m) on public.cooks to authenticated;

create table public.cook_private (           -- exact address, never public
  cook_id      uuid primary key references public.cooks on delete cascade,
  address_line text not null,
  apartment    text,
  landmark     text,
  location     geography(Point, 4326) not null
);

create table public.cook_photos (            -- kitchen photos
  id           uuid primary key default gen_random_uuid(),
  cook_id      uuid not null references public.cooks on delete cascade,
  storage_path text not null,
  sort_order   smallint not null default 0
);

create table public.cook_documents (         -- ID document, private bucket
  id           uuid primary key default gen_random_uuid(),
  cook_id      uuid not null references public.cooks on delete cascade,
  kind         text not null check (kind in ('passport','id_card')),
  storage_path text not null,
  created_at   timestamptz not null default now()
);
```

### 3.5 Dishes, batches, schedule

```sql
create table public.dishes (
  id            uuid primary key default gen_random_uuid(),
  cook_id       uuid not null references public.cooks on delete cascade,
  category_id   smallint not null references public.categories,
  name          text not null check (char_length(name) between 2 and 80),
  description   text check (char_length(description) <= 1000),
  ingredients   text check (char_length(ingredients) <= 500),
  allergens     allergen[] not null,       -- required; '{}' means the cook explicitly tapped "no common allergens"
  portion_label text check (char_length(portion_label) <= 30),   -- "350 g", "5 dona", "1 kosa"
  price         int not null check (price between 1000 and 5000000),
  is_archived   boolean not null default false,
  is_hidden     boolean not null default false,   -- moderation; only admins set it
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index dishes_name_trgm on public.dishes using gin (name gin_trgm_ops);
revoke update on public.dishes from authenticated;
grant update (category_id, name, description, ingredients, allergens,
              portion_label, price, is_archived) on public.dishes to authenticated;

create table public.dish_photos (
  id           uuid primary key default gen_random_uuid(),
  dish_id      uuid not null references public.dishes on delete cascade,
  storage_path text not null,
  sort_order   smallint not null default 0
);

create table public.schedule_entries (       -- weekly template, e.g. "every Friday: plov, 30 portions, 12:00"
  id                 uuid primary key default gen_random_uuid(),
  cook_id            uuid not null references public.cooks on delete cascade,
  dish_id            uuid not null references public.dishes on delete cascade,
  weekday            smallint not null check (weekday between 1 and 7),   -- ISO: 1 = Monday
  ready_time         time not null,
  cutoff_hours       smallint not null default 12 check (cutoff_hours between 0 and 72),
  portions           smallint not null check (portions between 1 and 500),
  is_active          boolean not null default true
);

create table public.batches (                -- the only orderable thing
  id                uuid primary key default gen_random_uuid(),
  dish_id           uuid not null references public.dishes,
  cook_id           uuid not null references public.cooks,   -- copied from dish for fast RLS/queries
  schedule_entry_id uuid references public.schedule_entries on delete set null,
  price             int not null check (price between 1000 and 5000000),  -- copied from dish
  portions_total    int not null check (portions_total between 1 and 500),
  portions_left     int not null,
  ready_at          timestamptz not null,    -- when food is available
  order_deadline    timestamptz not null,    -- last moment to order (can be before or after ready_at)
  offers_pickup     boolean not null,
  offers_delivery   boolean not null,
  status            batch_status not null default 'open',
  created_at        timestamptz not null default now(),
  check (portions_left between 0 and portions_total),       -- the database itself refuses overselling
  check (offers_pickup or offers_delivery),
  unique (schedule_entry_id, ready_at)                      -- cron can't create the same batch twice
);
create index batches_open_idx on public.batches (status, order_deadline) where status = 'open';
revoke update on public.batches from authenticated;
grant update (portions_total, order_deadline, status) on public.batches to authenticated;
-- trigger: when portions_total changes, portions_left moves by the same delta (and may not go below 0)
```

### 3.6 Orders and money

```sql
create table public.orders (
  id                 uuid primary key default gen_random_uuid(),
  code               text not null unique,          -- short code for humans: "K7M3QD"
  buyer_id           uuid references public.profiles on delete set null,  -- null after account deletion
  cook_id            uuid references public.cooks    on delete set null,
  idempotency_key    uuid not null,                 -- double-tap on "Order" can't create two orders
  status             order_status not null,
  fulfillment        fulfillment not null,
  delivery_address   jsonb,                         -- snapshot {line, apartment, entrance, floor, landmark, lat, lng}
  slot_start         timestamptz not null,
  slot_end           timestamptz not null,
  buyer_note         text check (char_length(buyer_note) <= 300),
  -- money (all so'm, all computed by place_order)
  subtotal           int not null check (subtotal > 0),
  delivery_fee       int not null check (delivery_fee >= 0),
  total              int not null,
  commission_bps     int not null,                  -- snapshot: changing the setting never changes old orders
  commission_amount  int not null,
  cook_earnings      int not null,
  payment_method     pay_method not null,
  payment_status     pay_status not null,
  payment_expires_at timestamptz,
  cancel_reason      text,
  placed_at timestamptz, accepted_at timestamptz, delivered_at timestamptz, closed_at timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (buyer_id, idempotency_key),
  check (total = subtotal + delivery_fee),
  check (cook_earnings = subtotal - commission_amount + delivery_fee),
  check (slot_end > slot_start),
  check ((fulfillment = 'delivery') = (delivery_address is not null))
);
create index orders_buyer_idx on public.orders (buyer_id, created_at desc);
create index orders_cook_idx  on public.orders (cook_id, status, created_at desc);

create table public.order_items (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders on delete cascade,
  batch_id   uuid not null references public.batches,
  dish_id    uuid references public.dishes on delete set null,
  dish_name  text not null,                 -- snapshot
  unit_price int not null,
  quantity   int not null check (quantity between 1 and 50),
  line_total int not null,
  check (line_total = unit_price * quantity)
);

create table public.order_events (            -- full status history (audit + timeline UI)
  id          bigint primary key generated always as identity,
  order_id    uuid not null references public.orders on delete cascade,
  from_status order_status,
  to_status   order_status not null,
  actor_id    uuid,
  actor_role  text not null check (actor_role in ('buyer','cook','admin','system')),
  reason      text,
  created_at  timestamptz not null default now()
);

create table public.payments (                -- server-only (no policies)
  id                  uuid primary key default gen_random_uuid(),
  order_id            uuid not null references public.orders,
  provider            pay_method not null check (provider in ('click','payme')),
  provider_txn_id     text not null,
  amount              int not null,          -- so'm
  state               text not null,         -- provider-specific states, mapped in the adapter
  create_time         timestamptz not null default now(),
  perform_time        timestamptz,
  cancel_time         timestamptz,
  cancel_reason       int,
  raw                 jsonb not null,        -- last request, for debugging/disputes
  unique (provider, provider_txn_id)         -- callbacks are idempotent
);

create table public.refunds (                 -- server + admin
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders,
  payment_id   uuid references public.payments,
  amount       int not null check (amount > 0),
  status       text not null default 'pending' check (status in ('pending','done','failed','manual')),
  reason       text not null,
  attempts     int not null default 0,
  processed_by uuid references auth.users,
  created_at   timestamptz not null default now(),
  done_at      timestamptz
);

create table public.ledger_entries (          -- append-only; cook balance = sum(amount)
  id         bigint primary key generated always as identity,
  cook_id    uuid not null references public.cooks on delete restrict,
  type       ledger_type not null,
  amount     int not null,                    -- + platform owes cook, − cook owes platform
  order_id   uuid references public.orders,
  payout_id  uuid,
  note       text,
  created_by uuid,
  created_at timestamptz not null default now()
);

create table public.payouts (
  id         uuid primary key default gen_random_uuid(),
  cook_id    uuid not null references public.cooks on delete restrict,
  amount     int not null check (amount > 0),
  status     text not null default 'pending' check (status in ('pending','paid','cancelled')),
  reference  text,                            -- bank transfer reference
  created_by uuid not null references auth.users,
  paid_at    timestamptz,
  created_at timestamptz not null default now()
);
```

**Money rules (implemented once, in SQL):**
- `subtotal = Σ(batch.price × qty)` using prices read from the DB at order time.
- `commission_amount = (subtotal × commission_bps + 5000) / 10000` (integer, rounds half up). Commission is on **food only**; the delivery fee goes 100% to the cook because the cook delivers.
- `cook_earnings = subtotal − commission_amount + delivery_fee`.
- When an order is **delivered**:
  - Click/Payme order: ledger `order_earning +cook_earnings` (we hold the money, we owe the cook).
  - Cash order: ledger `cash_commission −commission_amount` (the cook holds the money and owes us the commission).
- Refund after delivery (dispute): ledger `refund_reversal` takes the earning back.
- Payout: admin creates a payout → ledger `payout −amount`; marking it paid only changes the payout status.
- Click/Payme merchant fees (~1–2%) are paid by the platform from its commission. Change this later if you want.

### 3.7 Chat, reviews, favorites, moderation

```sql
create table public.messages (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders on delete cascade,
  sender_id  uuid references public.profiles on delete set null,
  body       text not null check (char_length(body) between 1 and 1000),
  is_hidden  boolean not null default false,   -- moderation
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index messages_order_idx on public.messages (order_id, created_at);
-- text-only chat in v1 (photos in chat = more moderation work; can add later)

create table public.reviews (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null unique references public.orders on delete cascade,  -- one review per order
  buyer_id      uuid references public.profiles on delete set null,
  cook_id       uuid not null references public.cooks on delete cascade,
  reviewer_name text not null,               -- "Dilnoza R.", set by trigger, so profiles can stay private
  rating        smallint not null check (rating between 1 and 5),
  comment       text check (char_length(comment) <= 1000),
  is_hidden     boolean not null default false,
  created_at    timestamptz not null default now()
);
-- triggers: (1) profanity mask on comment + auto-report if masked, (2) recompute cooks.rating_avg/count

create table public.review_photos (
  id           uuid primary key default gen_random_uuid(),
  review_id    uuid not null references public.reviews on delete cascade,
  storage_path text not null
);

create table public.favorite_cooks  (user_id uuid references public.profiles on delete cascade,
  cook_id uuid references public.cooks  on delete cascade, created_at timestamptz default now(),
  primary key (user_id, cook_id));
create table public.favorite_dishes (user_id uuid references public.profiles on delete cascade,
  dish_id uuid references public.dishes on delete cascade, created_at timestamptz default now(),
  primary key (user_id, dish_id));

create table public.profanity_words (         -- uz (Latin + Cyrillic), ru, en; admin-editable
  word text primary key
);

create table public.reports (
  id           uuid primary key default gen_random_uuid(),
  reporter_id  uuid references public.profiles on delete set null,
  target_type  report_target not null,
  target_id    uuid not null,                -- validated by trigger against the right table
  reason       report_reason not null,
  details      text check (char_length(details) <= 500),
  status       report_status not null default 'open',
  action_taken text,
  resolved_by  uuid references auth.users,
  resolved_at  timestamptz,
  created_at   timestamptz not null default now(),
  unique (reporter_id, target_type, target_id)   -- one report per person per item
);

create table public.disputes (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null unique references public.orders on delete cascade,
  opened_by   uuid references public.profiles on delete set null,
  reason      text not null check (char_length(reason) between 5 and 1000),
  status      dispute_status not null default 'open',
  resolution  text,
  resolved_by uuid references auth.users,
  created_at  timestamptz not null default now(),
  resolved_at timestamptz
);

create table public.notification_outbox (     -- server-only; drained by send-push
  id          bigint primary key generated always as identity,
  user_id     uuid not null,
  kind        text not null,                 -- 'order_status', 'chat_message', 'cook_approved', …
  payload     jsonb not null,
  attempts    int not null default 0,
  sent_at     timestamptz,
  created_at  timestamptz not null default now()
);
```

### 3.8 Helper functions (private schema)

```sql
create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

create function private.is_order_buyer(p_order uuid) returns boolean … -- buyer_id = auth.uid()
create function private.is_order_cook(p_order uuid)  returns boolean … -- cook_id = auth.uid() and status <> 'pending_payment'
create function private.is_order_participant(p_order uuid) returns boolean … -- either of the above
create function private.is_blocked(a uuid, b uuid) returns boolean …      -- block in either direction
create function private.cook_is_public(p_cook uuid) returns boolean …     -- approved and owner not banned
```

### 3.9 RLS policies

`anon` = not logged in, `auth` = logged-in user. "—" means no policy (denied). Admin writes mostly go through admin RPCs, which check `private.is_admin()` themselves.

| Table | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| platform_settings | anon, auth | — | admin | — |
| service_areas, districts, categories | anon, auth | admin | admin | admin |
| admins | admin | — | — | — |
| profiles | self; admin; your order counterpart | trigger on signup | self (name, avatar, locale only) | — (delete-account fn) |
| addresses | self; admin | self | self | self |
| push_tokens | self | self | self | self |
| blocks | blocker | blocker | — | blocker |
| cooks | anon/auth if public; self; admin | — (RPC) | self (whitelisted columns) | — |
| cook_private | self; admin | — (RPC) | — (RPC) | — |
| cook_photos | anon/auth if cook public; self; admin | self | — | self |
| cook_documents | self; admin | self | — | — |
| dishes | anon/auth if not hidden and cook public; self; admin | self (any cook row, incl. pending) | self (whitelisted columns) | self, only if never ordered (FK) |
| dish_photos | same as parent dish | owner of dish | — | owner of dish |
| schedule_entries | self; admin | self | self | self |
| batches | anon/auth if cook public; self; admin | self, approved cook, own dish | self (portions_total, deadline, status) | — |
| orders | buyer; cook (not pending_payment); admin | — (place_order) | — (transition_order) | — |
| order_items, order_events | if you can see the order | — | — | — |
| payments, refunds(write), notification_outbox | — (service role) / refunds: admin read | — | — | — |
| ledger_entries, payouts | own cook; admin | — (RPC) | — (RPC) | — |
| messages | order participants (hidden ones only for admin) | participant, sender = self, not blocked, chat open | — (mark_read RPC) | — |
| reviews | anon/auth if not hidden; author; cook; admin | buyer of a delivered order, once | — | — |
| review_photos | same as review | review author | — | review author |
| favorite_cooks/dishes | self | self | — | self |
| profanity_words | admin | admin | admin | admin |
| reports | reporter; admin | auth (reporter = self) | admin | — |
| disputes | participants; admin | — (open_dispute RPC) | admin | — |

Example of the real SQL for a few of these (the rest follow the same shape):

```sql
alter table public.orders enable row level security;

create policy orders_select on public.orders for select to authenticated
using (
  buyer_id = (select auth.uid())
  or (cook_id = (select auth.uid()) and status <> 'pending_payment')
  or (select private.is_admin())
);
-- no insert/update/delete policies on orders: only place_order()/transition_order() write it

create policy dishes_public_select on public.dishes for select to anon, authenticated
using (not is_hidden and private.cook_is_public(cook_id));
create policy dishes_owner_all on public.dishes for all to authenticated
using (cook_id = (select auth.uid())) with check (cook_id = (select auth.uid()));

create policy messages_select on public.messages for select to authenticated
using (
  (private.is_order_participant(order_id) and not is_hidden)
  or (select private.is_admin())
);
create policy messages_insert on public.messages for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and private.is_order_participant(order_id)
  and private.chat_is_open(order_id)                -- open until 3 days after the order closes
  and not private.is_blocked_with_counterpart(order_id)
);

create policy reviews_insert on public.reviews for insert to authenticated
with check (
  buyer_id = (select auth.uid())
  and exists (select 1 from public.orders o
              where o.id = order_id and o.buyer_id = (select auth.uid())
                and o.status = 'delivered' and o.cook_id = reviews.cook_id)
);
```

### 3.10 Storage buckets

| Bucket | Public read? | Who can write | Path |
|---|---|---|---|
| `avatars` | yes | owner | `{user_id}/…` |
| `cook-photos` (profile + kitchen) | yes | owner cook | `{cook_id}/…` |
| `dish-photos` | yes | owner cook | `{cook_id}/{dish_id}/…` |
| `review-photos` | yes | review author | `{user_id}/{review_id}/…` |
| `cook-documents` | **no** | owner insert only, no overwrite | `{cook_id}/…`; read: owner + admin (signed URLs, 5 min) |

Storage policies check `(storage.foldername(name))[1] = auth.uid()::text`. Upload size limit 5 MB, MIME `image/jpeg|png|webp`.

### 3.11 RPCs (the app's real API)

| Function | Who | What it does |
|---|---|---|
| `submit_cook_application(...)` | auth | creates `cooks` (pending) + `cook_private`, computes the fixed fuzzed public point |
| `update_cook_address(...)` | cook | updates private address, re-fuzzes public point |
| `nearby_feed(lat, lng, radius_m, filters…, cursor)` | anon/auth | open batches of public cooks not on vacation, not blocked, within service area, sorted by distance; search via trigram |
| `nearby_cooks(lat, lng, radius_m)` | anon/auth | map pins (fuzzed points) |
| `quote_order(items, fulfillment, address_id)` | auth | returns subtotal, delivery fee, total, valid time slots; changes nothing |
| `place_order(items, fulfillment, address_id, slot_start, note, method, idempotency_key)` | auth | validates everything, locks batches **in id order** (no deadlocks), `update batches set portions_left = portions_left - qty where id = … and portions_left >= qty and status = 'open' and order_deadline > now()` → if 0 rows: raise `SOLD_OUT`; computes money; creates order (`placed` for cash, `pending_payment` otherwise) |
| `transition_order(order_id, to_status, reason)` | buyer/cook/admin | checks the transition table below + actor; side effects: restore portions, create refund, ledger entries, counters, event row, push outbox row |
| `get_order_contact(order_id)` | participant | counterpart's phone; cook's exact pickup address once accepted |
| `open_dispute`, `mark_messages_read`, `report_content` | auth | |
| `admin_*` (approve/reject cook, set verified, ban user, hide content, resolve report/dispute, create/mark payout, update settings, metrics) | admin | each starts with `if not private.is_admin() then raise …` |

### 3.12 Order status machine

```
pending_payment ──paid──► placed ──► accepted ──► cooking ──► ready ──► on_the_way ──► delivered
       │                    │           │            │          │  (delivery only)
       ├─15 min─► expired   ├─► rejected│            │          └──► delivered (pickup)
       └─► cancelled        └─► cancelled ◄──────────┴──────────┘
```

| From → To | Who |
|---|---|
| pending_payment → placed | system (payment confirmed) |
| pending_payment → expired | system (cron, after `payment_hold_minutes`) |
| pending_payment → cancelled | buyer |
| placed → accepted / rejected | cook |
| placed → cancelled | buyer; system (cook didn't accept in time); admin |
| accepted, cooking → cancelled | cook (reason required); admin |
| accepted → cooking → ready | cook |
| ready → on_the_way | cook, delivery orders only |
| ready → delivered | cook, pickup orders only |
| on_the_way → delivered | cook |
| ready, on_the_way → cancelled | cook with reason `buyer_no_show`; admin |

Rejected/cancelled/expired always return portions (if the batch is still open). If `payment_status = 'paid'`, they also create a refund and set `refund_pending`. The same table is mirrored in `packages/shared` only to decide which buttons to show; the database is the authority.

### 3.13 Scheduled jobs (pg_cron)
- every minute: expire unpaid orders; auto-cancel orders the cook didn't accept in time; close batches past their deadline.
- every minute: call `send-push` if outbox has rows (backup for the DB webhook).
- daily 00:05 Tashkent: create batches for the next 7 days from `schedule_entries` (unique constraint makes it safe to re-run).
- every 10 min: `process-refunds` retries.

---

## 4. Auth, SMS and the reviewer account

1. App calls `supabase.auth.signInWithOtp({ phone })`. The app only accepts `+998` numbers (Uzbek format check in `packages/shared`).
2. Supabase Auth creates the code and calls our **Send SMS hook** (`send-sms-hook` Edge Function). The function verifies the hook signature, rejects non-`+998` numbers (protects against SMS-pumping fraud), and calls `smsProvider.send(phone, text)`.
3. `SmsProvider` is a tiny interface: `send(to: string, text: string): Promise<void>`. `EskizProvider` implements it (handles Eskiz's token login/refresh). A `ConsoleProvider` logs the code during local development. Switching providers = one env var.
4. Rate limits: Supabase's built-in SMS limits + a per-phone limit in the hook.
5. **Reviewer accounts:** Supabase "test phone numbers" setting maps e.g. `+998 90 000 00 01 → 123456` (buyer) and `+998 90 000 00 02 → 123456` (approved cook with seeded dishes). These codes only work for those exact numbers, and no SMS is sent. In the hosted dashboard the setting has a "valid until" date; we'll set it past the review window.
6. **Account deletion** (`delete-account` Edge Function): refuses while the user has active orders; otherwise deletes storage files, addresses, favorites, tokens, chat messages, reviews' personal link, then the auth user (cascades the profile). Orders are kept for accounting but anonymized (`buyer_id` null, delivery address wiped). Cooks with a non-zero balance: account is deactivated immediately and fully deleted after the final payout. Google Play also needs a **web page** for deletion requests → `/legal/delete-account` on the admin site.

## 5. Payments (Phase 6, outline)
- App asks `payment-link` for a checkout URL, opens it in an in-app browser; Click/Payme call our Edge Functions; the app watches the order over Realtime and moves on when `payment_status = 'paid'`.
- **Payme**: one JSON-RPC endpoint (`CheckPerformTransaction`, `CreateTransaction`, `PerformTransaction`, `CancelTransaction`, `CheckTransaction`, `GetStatement`). Auth = Basic header with the merchant key, compared in constant time. Amount must equal `orders.total × 100`.
- **Click**: `Prepare` + `Complete`, verified by the MD5 `sign_string`; amount and `merchant_trans_id` checked against the order.
- All callbacks are idempotent (unique `provider_txn_id`), logged in `payments.raw`, and never trust anything except the order in our DB.
- Refunds: done through the provider API where it supports merchant-initiated reversal; otherwise the refund appears in the admin panel as "manual" and the admin confirms it after doing it in the provider's cabinet. I'll confirm exact capabilities from the provider docs you receive with your merchant contracts.

## 6. Push and realtime
- Triggers write to `notification_outbox` on every status change and chat message → a database webhook calls `send-push` → Expo Push API. Message text is translated per recipient's `profiles.locale`. Dead tokens (`DeviceNotRegistered`) are deleted.
- Android notification channel `orders` with high priority and a custom sound for cooks; when the app is open, the inbox plays the sound with `expo-audio`.
- Realtime subscriptions: `orders` (status screen, cook inbox) and `messages` (chat). Realtime respects RLS.

## 7. i18n, time, money display
- `uz` (Latin) is default, then `ru`, `en`. Keys like `orders.status.cooking` in `packages/i18n`. A lint check fails the build on missing keys or hardcoded JSX strings.
- Cook-written text (dish names, bios) is not translated; it's shown as written.
- `formatSom(45000)` → `45 000 so'm` (custom, because device `Intl` support for `uz` varies).
- All times shown in `Asia/Tashkent` (UTC+5, no daylight saving).

## 8. Security checklist
- RLS on every table, deny by default; column-level grants stop users editing `status`, `rating`, `is_hidden`, etc.
- No service role key in the mobile app, ever. In the admin app, only in server code.
- All RPC inputs validated (types, lengths, ranges) in SQL; Edge Function inputs validated with zod.
- `security definer` functions have `search_path = ''`; `execute` revoked from `anon` where not needed.
- Payment callbacks: signature/auth check, amount check, idempotency, no client-provided amounts.
- Banned users: RPCs refuse them; their cook profile and dishes disappear from public queries.
- Secrets in Supabase secrets / EAS environment variables / Vercel env; `.env.example` files only list names.
- Sentry scrubs phone numbers; PostHog gets the user UUID only, no phone or name.

## 9. Testing
- **pgTAP** (`supabase test db`, runs in local Docker): RLS for every table (anon, buyer, other buyer, cook, other cook, admin), `place_order` (overselling with concurrent orders, deadlines, delivery radius, one cook per order, idempotency), money math (rounding, cash vs online ledger), every allowed and forbidden status transition, refunds on cancel.
- **Vitest**: Click signature, Payme auth/amount checks, SMS provider adapter, phone normalization, `formatSom`, i18n key completeness.
- **Jest + React Native Testing Library**: a few critical screens (checkout, cook batch form).
- CI on GitHub Actions runs all of it.

## 10. Build phases

Each phase ends with: a dev build running on your phone, a "How to test" list, a "You need to set up" list, and an updated PROGRESS.md.

| # | Phase | Delivers | You'll need to set up |
|---|---|---|---|
| 1 | Monorepo, schema, auth | pnpm/turbo repo, full migrations + RLS + pgTAP tests, seed data, phone login (test numbers + console SMS), profile, addresses, language switch, account deletion, Sentry/PostHog wiring; runs in Expo Go on the owner's iPhone | Node LTS, pnpm, Docker Desktop, Git + GitHub repo, Supabase account (dev project), Expo account, Sentry + PostHog accounts |
| 2 | Cook onboarding + dishes | onboarding with photos and private ID upload, pending screen, create dish/batch flow (<60 s), menu, weekly schedule, vacation mode; minimal admin "approve cook" page so you can test | Eskiz account (can wait until real users), Google Maps Android API key |
| 3 | Buyer feed, map, dish and cook pages | location permission, feed with filters/search, map, dish + cook pages, favorites, empty/error/loading states | — |
| 4 | Cart, checkout, orders, cash | cart, quote, slots, `place_order`, live status, cook inbox with sound, accept/reject/status buttons, order history, reorder, earnings screen (cash commission) | — |
| 5 | Push + chat | push for every status change and message, per-order chat, block user | Apple Developer account if testing on iPhone (needed for push on iOS) |
| 6 | Click + Payme | payment links, callbacks, expiry, refunds, sandbox tests | Legal entity, Click and Payme merchant contracts, sandbox credentials, MXIK codes |
| 7 | Reviews, moderation, admin panel | reviews with photos, profanity filter, reports, disputes, full admin (cooks, orders, refunds, reports, payouts, settings, metrics), legal pages hosted | Vercel account (admin hosting), admin email for your login |
| 8 | Polish | translation pass (uz/ru/en), accessibility (labels, font scaling, 56dp touch targets for cook side), performance (image sizes, list virtualization, query indexes), offline/slow network handling | Native speakers to check ru/uz texts |
| 9 | Store readiness | icon, splash, placeholder screenshots, permission texts, data-collection doc, production env, EAS production builds, EAS Submit | Apple Developer ($99/yr), Google Play ($25), App Store Connect API key, Google service account for submit |

---

## 11. Things to know early (not code, but they affect the launch)

1. **Data localization law.** Uzbekistan's personal data law (2021 amendments) requires personal data of Uzbek citizens to be stored on servers physically in Uzbekistan. Hosted Supabase has no Uzbek region. Plan: build on hosted Supabase (dev data only), and before launch either self-host Supabase in a Uzbek data center (same code, it's open source) or get a lawyer's confirmation. I'm not a lawyer; please check this with one.
2. **Google Play testing rule.** New *personal* Google Play developer accounts must run a closed test with 12+ testers for 14 days before going to production. An *organization* account (needs a D-U-N-S number) skips this. Start this early.
3. **Click/Payme need a registered business** (LLC or sole entrepreneur) and a contract; it can take weeks. Start in parallel with Phases 1–5.
4. **Fiscal receipts.** Online payments in Uzbekistan need fiscal receipt data (MXIK/ИКПУ product codes); Payme asks for it in `CheckPerformTransaction`. That's why `categories` has `mxik_code`. Ask an accountant which codes to use and whether the platform or the cook is the seller.
5. **Eskiz SMS templates** must be approved by Eskiz before they send real messages. Submit the OTP text early.
6. **Path with spaces.** `C:\Desktop\PERSONAL WORK\…` has a space; some Android/Node tools break on that. Cloud EAS builds are fine, but `C:\dev\qoshni-oshxona` would be safer.

## 12. Open questions for you

1. Bundle ID / Android package: `uz.qoshnioshxona.app`? (Can't change after the first store upload.)
2. Is your phone Android or iPhone? (iPhone testing needs the $99 Apple account from Phase 1.)
3. OK with: commission on food only, delivery fee 100% to cook, platform pays Click/Payme fees?
4. OK to develop on hosted Supabase now and decide hosting before launch (point 11.1)?
5. Keep the project in this folder, or move to a path without spaces?
