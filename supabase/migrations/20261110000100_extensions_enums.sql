-- Extensions, schemas and enum types.
-- Extensions go in the "extensions" schema (Supabase convention), so geography
-- types and PostGIS functions are written as extensions.xxx in later files.

create extension if not exists postgis  with schema extensions;  -- distances, map
create extension if not exists pg_trgm  with schema extensions;  -- fuzzy dish search
create extension if not exists pg_net   with schema extensions;  -- HTTP calls to edge functions
create extension if not exists pg_cron;                           -- scheduled jobs (used from phase 4)

-- Helper functions used by RLS policies. This schema is NOT exposed through
-- the REST API, so these can only be used inside the database.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

create type public.app_locale     as enum ('uz', 'ru', 'en');
create type public.cook_status    as enum ('pending', 'approved', 'rejected', 'suspended');
create type public.fulfillment    as enum ('pickup', 'delivery');
create type public.batch_status   as enum ('open', 'closed', 'cancelled');
create type public.order_status   as enum ('pending_payment', 'placed', 'accepted', 'cooking', 'ready',
                                           'on_the_way', 'delivered', 'rejected', 'cancelled', 'expired');
create type public.pay_method     as enum ('cash', 'click', 'payme');
create type public.pay_status     as enum ('unpaid', 'pending', 'paid', 'refund_pending', 'refunded', 'failed');
create type public.allergen       as enum ('gluten', 'dairy', 'eggs', 'nuts', 'peanuts', 'sesame', 'soy',
                                           'fish', 'shellfish', 'mustard', 'celery', 'sulphites');
create type public.report_target  as enum ('dish', 'review', 'user', 'message');
create type public.report_reason  as enum ('spam', 'offensive', 'unsafe_food', 'fake', 'harassment', 'other');
create type public.report_status  as enum ('open', 'actioned', 'dismissed');
create type public.dispute_status as enum ('open', 'resolved_refund', 'resolved_no_refund', 'closed');
create type public.ledger_type    as enum ('order_earning', 'cash_commission', 'refund_reversal', 'payout', 'adjustment');
