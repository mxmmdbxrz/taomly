# Taomly

[![CI](https://github.com/mxmmdbxrz/taomly/actions/workflows/ci.yml/badge.svg)](https://github.com/mxmmdbxrz/taomly/actions/workflows/ci.yml)

**Home-cooked food from your neighbours.** Taomly is a marketplace app for Samarkand,
Uzbekistan: home cooks put their dishes on sale in batches ("20 portions of manti, ready on
Friday at 12:00"), and people nearby order for pickup or delivery and pay in cash.

<p>
  <img src="docs/store/images/feature-graphic-1024x500.png" width="720" alt="Taomly">
</p>

<p>
  <img src="docs/screenshots/ru-1-home.jpg" width="160" alt="Home feed">
  <img src="docs/screenshots/ru-2-dish.jpg" width="160" alt="Dish page">
  <img src="docs/screenshots/ru-3-kitchen.jpg" width="160" alt="Cook's kitchen">
  <img src="docs/screenshots/ru-4-cart.jpg" width="160" alt="Cart">
  <img src="docs/screenshots/ru-5-order.jpg" width="160" alt="Order status">
</p>

> **Status:** the app works end to end on a test server: a cook applies, an admin approves the
> cook, the cook puts a dish on sale, a buyer orders, and the order goes from "placed" to
> "delivered". An Android store build is ready; the app is not in the stores yet.
> Website with the legal pages and the admin panel: **https://taomly-five.vercel.app**

## What it does

| Who | What they can do |
| --- | --- |
| **Buyer** | Log in with a phone number and an SMS code · see nearby dishes in a feed or on a map, filter by category, price, delivery · dish pages with ingredients and allergens · cart and checkout (pickup or delivery, cash) · live order status · chat with the cook · reviews with photos · favourites · report a problem |
| **Cook** | Apply with an ID document · menu with photos · put a batch on sale (portions, ready time, order deadline) · accept → cooking → ready → delivered · weekly schedule · earnings and platform commission · vacation mode |
| **Admin** | Approve or reject cooks · handle reports and order problems · hide reviews · ban users · bad-word list (in the app and on the website) |

Everything is in **Uzbek, Russian and English**.

## How it is built

```
apps/mobile      Expo (React Native) app for buyers, cooks and admins, Expo Router
apps/web         Next.js website: landing page, privacy policy, terms, admin panel
packages/shared  types, validation (Zod), phone and money helpers, shared by both apps
packages/i18n    Uzbek / Russian / English texts
supabase/        PostgreSQL migrations, row-level security, edge functions, tests, seed data
```

- **Backend:** Supabase (PostgreSQL + Auth + Storage). The app talks to the database directly;
  **row-level security** decides who can read or change what (a buyer sees only their own
  orders, a cook only their own dishes, and so on). Money and order rules (portions left,
  commission, order steps) run inside the database as SQL functions, so the app can't skip them.
- **Edge functions (Deno):** SMS login code hook (Eskiz SMS provider, Uzbek numbers only, rate
  limits), push notifications, account deletion.
- **Tests:** 89 unit tests (Vitest) and 225 database checks (pgTAP) for access rules, money,
  orders, reviews and account deletion. GitHub Actions runs the type check, the unit tests and
  the database tests on every push.
- **Moderation:** a profanity filter for Uzbek, Russian and English (also catches "с.у.к.а"
  style tricks); three reports hide a review, message or dish automatically.
- **Release:** EAS builds for Android and iOS; store texts and screenshots are in
  [`docs/store/`](docs/store/).

The full design is in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## How it was made

I'm a computer science student at Harbin Institute of Technology, and Taomly is my own startup
idea for my home city, Samarkand. I designed the product (who uses it, the order flow, the rules
for money and moderation, the screens) and tested every step on my Android phone and on a real
test server. Most of the code was written with an AI coding assistant (Claude Code),
working step by step from my plans and feedback.

## Run it locally

```bash
npm install            # once, from the repo root
npm test               # unit tests (Vitest)
npm run typecheck      # all workspaces
npm run db:start       # local Supabase (needs Docker Desktop)
npm run db:reset       # apply migrations + seed data locally
npm run db:test        # pgTAP database tests
npm run mobile         # start the Expo dev server
npm run web            # website on http://localhost:3000
```

Secrets live in `.env` files that are never committed; each one has a `.env.example`.

The demo dish photos come from Wikimedia Commons under free licenses; authors are listed in
[`supabase/seeds/demo-photos/CREDITS.md`](supabase/seeds/demo-photos/CREDITS.md).
