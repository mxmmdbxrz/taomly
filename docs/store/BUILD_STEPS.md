# Taomly — from code to the stores (owner's steps)

Everything the computer can do is done. What is left needs **your** accounts, money or passwords, so only you can do it.
Do the steps in order. Every command is typed in a terminal opened in `C:\dev\qoshni-oshxona`.

What is already ready:
- Build settings (`apps/mobile/eas.json`, `app.config.ts`): app name **Taomly**, ID **`uz.taomly.app`**, version 1.0.0,
  build number goes up by itself.
- Store texts in Uzbek / Russian / English: `docs/store/listing.json` (all within the length limits).
- Answers for every store form (privacy, data safety, age rating, reviewer login): `docs/store/STORE_GUIDE.md`.
- Pictures in `docs/store/images/`:
  - `icon-512.png` — Google Play icon
  - `feature-graphic-1024x500.png` — Google Play banner
  - `google-play/*.png` — 6 phone screenshots × uz + ru, 1080×2160 (Google Play)
  - `raw/*.png` — the same 12 screenshots at 1290×2796 (App Store, "6.9-inch iPhone")

---

## Step 1 — Expo account (free) — ✅ DONE 2026-11-16 (account `taomly`, project ID 9c991dcb-748b-4a9b-ac3c-21f5f962685e, already in app.config.ts)
Expo is the company whose computers build the app file for you (you don't need Android Studio or a Mac).
1. Make an account on **expo.dev**.
2. In the terminal:
   ```
   npm.cmd run eas -- login
   npm.cmd run eas -- init
   ```
   `init` prints a long ID like `1a2b3c4d-....`.
3. Open `apps/mobile/app.config.ts`, find `const EAS_PROJECT_ID: string = '';` and put the ID between the quotes.

## Step 2 — Production database — ✅ mostly DONE 2026-11-16
`taomly-prod` (ref `jislclawkpepnuqomnqz`, Frankfurt): all 15 migrations ✓, Samarkand + 12 districts ✓, no demo
kitchens ✓, 4 scheduled jobs ✓, functions `send-sms-hook` / `send-push` / `delete-account` deployed ✓,
phone sign-in on ✓. Production app settings on Expo point here ✓.
**Still yours (secrets / dashboard):** check 3. below, the Send SMS hook + its secret, and Eskiz (real SMS).
3. In that project: Authentication → Sign In / Providers → Phone → on; add the two test numbers
   `998990000101` / `998990000102` with a **new private 6-digit code**, valid until end of 2027.
   (Store reviewers use these; see STORE_GUIDE.md.)

## Step 3 — Website for the legal pages — ✅ DONE (https://taomly-five.vercel.app, operator details filled)
The stores reject the app if the privacy-policy link doesn't open.
1. First fill in your company name, address and e-mail in `apps/web/src/legal/operator.ts` (the lines marked TODO).
2. vercel.com → sign in with GitHub or e-mail → "Add New Project" → upload / import the `apps/web` folder
   (Claude can do the settings with you). Add the two variables `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_KEY` (the publishable key) of the **production** project.
3. You get an address like `https://taomly.vercel.app`. Check that `/legal/privacy` opens.

## Step 4 — Give the build its settings (once) — ✅ DONE 2026-11-16 (preview → dev DB, production → prod DB + website)
These are stored at Expo, not in the code. Use the **production** Supabase values from step 2
(Supabase → Project Settings → API). For `--value` paste your own values:
```
npm.cmd run eas -- env:set --environment production --name EXPO_PUBLIC_SUPABASE_URL --value https://XXXX.supabase.co --visibility plaintext
npm.cmd run eas -- env:set --environment production --name EXPO_PUBLIC_SUPABASE_KEY --value sb_publishable_XXXX --visibility plaintext
npm.cmd run eas -- env:set --environment production --name EXPO_PUBLIC_LEGAL_BASE_URL --value https://taomly.vercel.app --visibility plaintext
```
For the **test** build (step 5) do the same with `--environment preview` (the dev database is fine there).
Optional: `GOOGLE_MAPS_API_KEY` (Android map; `--visibility secret`). Without it the Map tab shows a list of
nearby kitchens instead of a map (without the key the Google map would crash the app).

## Step 5 — First test build (Android, free) — ✅ DONE 2026-11-16
Install it: open https://expo.dev/accounts/taomly/projects/taomly/builds/b6013fd1-0d18-49a9-b30f-23f0ed70c8a9
on your Android phone → Install. (Uses the test database. Make a new one any time with the command below.)
```
npm.cmd run build:android:test
```
- First time it asks "Generate a new Android Keystore?" → **Yes** (Expo keeps it safe; this is the app's signature).
- When it finishes you get a link / QR code → open it on your Android phone → install → test everything once more.

## Step 6 — Google Play ($25 once) — the store file is READY
Store build 1.0.0 (build 2), made 2026-11-16 with the production database:
https://expo.dev/accounts/taomly/projects/taomly/builds/e90c0528-492d-465c-8996-775ad89ed90f → "Download" gives the `.aab`.
So in point 4 below you can skip `npm.cmd run build:android` the first time and upload this file.
1. play.google.com/console → create a developer account (personal or organisation; Google checks your ID — takes
   1–3 days).
2. Create app → name Taomly, default language Uzbek, App, Free.
3. Fill the forms from `STORE_GUIDE.md` (Data safety, content rating, target audience 18+, privacy URL,
   account-deletion URL) and the texts from `listing.json` + the pictures from `docs/store/images/`.
4. Build the store file:
   ```
   npm.cmd run build:android
   ```
   Download the `.aab` file from the link → Play Console → Testing → **Closed testing** → upload it.
   ⚠️ New personal accounts must run a closed test with **at least 12 testers for 14 days** before Google allows
   "Production". Invite friends/cooks by e-mail.
5. After 14 days → Production → Send for review (usually 1–7 days).

## Step 7 — Apple App Store ($99 per year)
1. developer.apple.com → enroll (needs an Apple ID with two-factor login; organisation needs a D-U-N-S number).
2. App Store Connect → My Apps → + → New app → bundle ID `uz.taomly.app`, name Taomly.
3. Build (no Mac needed — Expo builds it):
   ```
   npm.cmd run build:ios
   ```
   It asks you to sign in to your Apple account **in the terminal yourself** — Expo then makes the certificates.
4. Send the build to Apple: `npm.cmd run eas -- submit --platform ios --latest`
5. In App Store Connect fill privacy labels + age rating from `STORE_GUIDE.md`, texts from `listing.json`,
   screenshots from `docs/store/images/raw/` (the 1290×2796 ones), reviewer login from STORE_GUIDE.md → Submit.

## Step 8 — Push notifications (can be after launch)
Without this the app works, but cooks/buyers don't get "new order" alerts when the app is closed.
- Android: firebase.google.com → new project → add Android app `uz.taomly.app` → download `google-services.json` into `apps/mobile/`
  (the command runs from that folder) → `npm.cmd run eas -- env:set --environment production --name GOOGLE_SERVICES_JSON --type file --value .\google-services.json --visibility secret`
  → then `npm.cmd run eas -- credentials` → Android → production → Push Notifications (FCM V1) → upload the service-account
  key from Firebase (Project settings → Service accounts → Generate new private key).
- iPhone: `npm.cmd run eas -- credentials` → iOS → Push Notifications → "set up" (Expo makes the Apple key for you).

## Before pressing "Publish" — final checklist
- [ ] Production database used (not `cjkqilalfaociyrbnphk`), no demo kitchens in it.
- [ ] Service-area limit switched **on** for Samarkand (tell Claude: "turn on enforce_service_area on prod").
- [ ] Real SMS sender (Eskiz) connected on prod — test numbers alone can't sign in real people.
- [ ] Test code is new and private; test cook account approved with one dish on sale (for the reviewers).
- [ ] Your own admin account made on prod (same SQL as before, run it yourself).
- [ ] `operator.ts` filled; privacy + delete-account pages open on the website.
