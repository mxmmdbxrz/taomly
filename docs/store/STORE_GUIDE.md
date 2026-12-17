# Taomly — store submission answers

Everything the Google Play Console and App Store Connect will ask, answered from what the app really does
(keep in sync with `apps/web/src/legal/content.ts`). Store texts: `docs/store/listing.json`
(check lengths with `node scripts/check-store-texts.mjs`). Images: `docs/store/images/`.

## Basic settings (both stores)

| Field | Answer |
|---|---|
| App name | Taomly |
| Package / Bundle ID | `uz.taomly.app` |
| Category | Food & Drink |
| Price | Free (no in-app purchases; food is paid to the cook) |
| Countries | Uzbekistan (add more later) |
| Default language | Google Play: Uzbek (uz-UZ) + Russian + English. App Store: Russian + English (App Store Connect may not offer Uzbek as a store language; the app itself still runs in Uzbek) |
| Contact e-mail | ⚠️ same as `apps/web/src/legal/operator.ts` |
| Privacy policy URL | `https://<your-site>/legal/privacy?lang=uz` |
| Account deletion URL (Google asks) | `https://<your-site>/legal/delete-account?lang=uz` |
| Ads | No ads |

`<your-site>` = where `apps/web` is hosted (Vercel). The stores reject the app if these links don't open.

## Google Play — Data safety

- Does the app collect or share user data? **Yes, collects. Does not share** (cooks/buyers seeing each other's
  details for an order happens because the user placed/accepted that order — Google counts that as user-initiated,
  not "sharing"; Supabase, Eskiz, Expo, Sentry, PostHog are service providers acting for us — also not "sharing").
- Is all data encrypted in transit? **Yes** (HTTPS only).
- Can users ask for their data to be deleted? **Yes** — in the app (Profile → Delete account) and on the web page above.

| Data type (Google's list) | Collected | Required? | Why |
|---|---|---|---|
| Personal info → **Name** | Yes | Required | App functionality, Account management |
| Personal info → **Phone number** | Yes | Required | Account management (sign-in), App functionality |
| Personal info → **Address** | Yes | Optional (only for delivery / cooks) | App functionality |
| Personal info → **Other info** (cook's ID document photo) | Yes | Optional (only cooks) | Fraud prevention, security |
| Location → **Precise location** | Yes | Optional ("use my location") | App functionality |
| Location → **Approximate location** | Yes | Optional | App functionality |
| Photos and videos → **Photos** | Yes | Optional | App functionality (profile, dish, kitchen, review photos) |
| Messages → **Other in-app messages** | Yes | Optional | App functionality (order chat) |
| Financial info → **Purchase history** | Yes | Required for ordering | App functionality |
| App activity → **Other user-generated content** (reviews) | Yes | Optional | App functionality |
| App info and performance → **Crash logs / Diagnostics** | Yes, if Sentry is switched on | Required | Analytics (fixing crashes) |
| App activity → **App interactions** | Yes, if PostHog is switched on | Required | Analytics |
| Device or other IDs | Yes (push notification token) | Optional | App functionality (notifications) |

Not collected: e-mail, payment card details, health, contacts, calendar, audio, files, web history.

## App Store — App Privacy ("nutrition label")

- **Tracking:** No (no ads, no data brokers, no cross-app tracking).
- **Data linked to the user** (all for *App Functionality*, the last two also *Analytics*):
  Contact Info → Name, Phone Number, Physical Address · Location → Precise Location · User Content → Photos,
  Other User Content (chat, reviews) · Purchases → Purchase History · Identifiers → User ID ·
  Diagnostics → Crash Data · Usage Data → Product Interaction.
- **Sign in with Apple:** not required (the app has no Google/Facebook login — only phone + SMS).
- **Export compliance:** "uses only standard encryption (HTTPS)" — already declared in the app
  (`ITSAppUsesNonExemptEncryption = false`).

## Content rating (Google IARC questionnaire / Apple age rating)

| Question | Answer |
|---|---|
| Violence, sex, drugs, gambling, horror, profanity in content | No |
| Users can communicate / share content with each other | **Yes** (order chat, reviews with photos) |
| Moderation | Yes: profanity filter, report + block, admin review queue, auto-hide after 3 reports |
| Shares the user's location with others | **Yes** — the cook's pickup address goes to the buyer after acceptance; the buyer's delivery address goes to the cook |
| Sells physical goods | Yes (food from independent cooks), no in-app purchases |
| Age | Not for children; 16+ to buy, 18+ to cook (Google target audience: 18+ is simplest) |

Expected result: Google ~ "Everyone/PEGI 3 with user interaction", Apple 12+ (user-generated content).

## Reviewer access (both stores ask for this)

Reviewers can't receive SMS in Uzbekistan, so they use the fixed test numbers (a real number never gets a fixed code):

```
Buyer:  +998 99 000 01 01   code: <the test code — Supabase → Auth → Phone → Test OTPs>
Cook:   +998 99 000 01 02   same code
How to test: open the app → Profile → Sign in → enter the number → enter the code.
Order flow: Home → pick a dish → Add to cart → Checkout (Pickup, cash) → Place order.
Cook side: sign in with the cook number → Profile → Cook panel → Orders → Accept → Cooking → Ready → Delivered.
The app is a marketplace; food is paid in cash to the cook. There are no in-app purchases.
Delete account: Profile → Delete account.
```

⚠️ Before review: on the **production** Supabase project add these two test numbers with a NEW private code
(and extend "valid until"), and make sure the cook test account is approved with a dish on sale.

## Things the reviewers check that we already have

- Account deletion inside the app ✓ (Apple 5.1.1(v)) and a deletion web page ✓ (Google).
- Report + block for user content ✓ (Apple 1.2).
- Permission texts explain why (location, camera, photos) ✓ — in uz/ru/en.
- Privacy policy + terms in the app (Profile) and on the web ✓ (needs `EXPO_PUBLIC_LEGAL_BASE_URL` set).
- No placeholder/demo content in the production build: ⚠️ delete demo kitchens on the production database.
