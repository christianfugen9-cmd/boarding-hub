# Boarding Hub — Find. Stay. Live Better.

A boarding house finder and management system: a responsive website and an installable mobile app (PWA) built from one React codebase. Students find and reserve rooms. Landlords manage properties, rooms, reservations, tenants, rent bills, payments and maintenance requests. Administrators moderate listings and users.

> Technopreneurship school prototype. All demo people, listings, payments and statistics are **fictional**. Photos come from Unsplash (Unsplash License).

**Stack:** React 19 · Vite · Tailwind CSS 4 · Lucide icons · Supabase (PostgreSQL, Auth, Storage) · vite-plugin-pwa · Vercel

---

## 1. Quick start (local demo mode, no setup)

```bash
npm install
npm run dev          # http://localhost:5173
```

If no Supabase credentials are set, the app runs in **local demo mode**. A green banner labels it.

- Demo mode stores fictional data in **this browser's localStorage** only. It mirrors the database rules, but it is **not a secured backend**.
- To restore the original data, use **Reset demo data** in the banner.

### Demo accounts (fictional; password for all: `Demo1234!`)

| Role | Email | Scenario |
|---|---|---|
| Tenant | `tenant@demo.boardinghub.ph` | Active room, partial bill, pending GCash proof, maintenance requests |
| Tenant | `tenant3@demo.boardinghub.ph` | No room yet, pending reservation |
| Tenant | `tenant4@demo.boardinghub.ph` | Approved reservation awaiting move-in |
| Landlord | `landlord@demo.boardinghub.ph` | 3 properties, payments to verify, pending request |
| Landlord | `landlord2@demo.boardinghub.ph` | 3 properties (Dapitan) |
| Admin | `admin@demo.boardinghub.ph` | Listing moderation, users, stats |

The login page has one-click demo buttons.

---

## 2. Connect Supabase (live backend, free tier)

1. Create a project at <https://supabase.com> (Free plan). Choose a region near the Philippines, e.g. Singapore.
2. **SQL Editor → New query:** paste and run [`supabase/migrations/0001_boarding_hub.sql`](supabase/migrations/0001_boarding_hub.sql). This creates the tables, constraints, RLS policies, atomic functions and storage buckets. It is safe to re-run.
3. *(Optional demo data)* Run `npm run seed:sql`, then paste and run [`supabase/seed.sql`](supabase/seed.sql). This creates the fictional accounts and listings above. Seed dates are relative to the day you generate the file.
4. **Project Settings → API:** copy the Project URL and the **anon public** key into `.env.local`:
   ```bash
   cp .env.example .env.local
   # VITE_SUPABASE_URL=https://xxxx.supabase.co
   # VITE_SUPABASE_ANON_KEY=eyJ...
   ```
   Never put the `service_role` key in any `VITE_` variable or in frontend code.
5. **Authentication → URL Configuration:**
   - Site URL: your deployed URL, e.g. `https://boarding-hub.vercel.app`
   - Redirect URLs: `http://localhost:5173/**`, `http://localhost:4173/**`, `https://boarding-hub.vercel.app/**`
6. **Authentication → Providers → Email:** keep *Confirm email* ON for real users. You can turn it off for classroom demos. The free-tier email sender is rate-limited.
7. **Create an administrator.** There is no public admin signup. Register normally, then run this in the SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```
8. Restart `npm run dev`. The demo banner disappears and all data now comes from Supabase.

### Security model

- **Row Level Security** is on for every table. Guests can read only published listings, their rooms and their photos.
- **Tenants** can see only their own reservations, tenancies, bills, payments, maintenance requests and notifications.
- **Landlords** can see only their own properties and the records linked to them.
- **Column-level grants:** clients can edit only safe columns, such as their name and phone, or listing details.
  - Roles, listing status and room counters (`occupied`/`held`) cannot be changed from the client.
  - Reservations, payments, bills and tenancies are written only through `SECURITY DEFINER` functions. Each function checks the caller's role and ownership.
- **Overbooking prevention:** `rooms.occupied + held <= capacity` is a CHECK constraint. Approvals use a row-locked conditional `UPDATE`.
  - Approving a reservation holds one space; cancelling releases it.
  - Move-in converts the hold into an occupied space, so nothing is counted twice.
  - Ending a tenancy releases the space.
- **Payments:**
  - Only *verified* payments reduce the balance.
  - Verification locks the payment row, so a second verification fails with "already processed".
  - Bills are unique per tenancy and month.
  - Amounts use `numeric(10,2)` and must be greater than zero.
  - Bill status is stored as unpaid, partially paid or paid. *Overdue* is derived from the due date (Asia/Manila).
- **Storage:** `payment-proofs` and `maintenance-photos` are **private** buckets.
  - Uploads must go into the uploader's own `<user-id>/` folder.
  - Only JPG, PNG or WebP files up to 5 MB are accepted.
  - Files are viewed through 10-minute signed URLs.
  - `property-images` is public, but only landlords can upload to it.
- Signup can only create `tenant` or `landlord` profiles. A database trigger ignores any other role.

---

## 3. Deploy to Vercel (Hobby, non-commercial)

1. Push to GitHub (`git init && git add . && git commit -m "Boarding Hub" && git remote add origin … && git push -u origin main`).
2. Go to <https://vercel.com>, choose **Add New Project**, and import the repo. Vercel detects the Vite preset (build `npm run build`, output `dist`).
3. Add the environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. If you leave them out, the deployment runs in demo mode.
4. Deploy, then add the deployed URL to the Supabase redirect URLs (step 2.5).

[`vercel.json`](vercel.json) already sets up SPA routing, `no-cache` for `sw.js`, and basic security headers.

> Vercel Hobby is for non-commercial use. Reassess hosting before any commercial launch.

---

## 4. Installable app (PWA)

- The manifest sets name and short name "Boarding Hub", `standalone` display, theme `#047857` and background `#F8FAFC`.
- Icons: 192 and 512 PNG, a maskable 512 icon, an Apple touch icon, and an SVG favicon. Regenerate them with `npm run icons`.
- **Install App** button:
  - Uses the native prompt where the browser supports it (Chrome, Edge, Android).
  - Otherwise shows instructions: Android Chrome ⋮ → *Install app*; iOS Safari Share → *Add to Home Screen*.
- **Offline safety:**
  - Only the app shell and static assets are precached.
  - Supabase API, auth and storage responses are **never** cached by the service worker.
  - When offline, an amber banner explains that reservations, payments and uploads need internet.
- When a new version is deployed, a **Reload** prompt appears.
- Installation requires HTTPS (or localhost). Test it on the deployed URL. This is a PWA, not an APK or App Store listing.

---

## 5. Scripts & tests

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` / `npm run preview` | Production build (+ service worker) / serve it on :4173 |
| `npm run lint` | ESLint |
| `npm test` | Vitest: 18 business-rule tests (auth/roles, cross-role denial, search, capacity, move-in, bills, payments, maintenance, moderation) |
| `npm run test:db` | Runs the **real SQL** migration + seed in PGlite (PostgreSQL in WASM) and checks 59 RLS / grant / RPC / storage-policy rules |
| `npm run seed:sql` | Regenerates `supabase/seed.sql` from `src/services/demoData.js` |
| `npm run icons` | Regenerates PWA PNG icons from the SVG mark |

## 6. Project structure

```
src/
  services/   api.js (chooses backend) · supabaseApi.js · demoApi.js · demoData.js · shape.js
  pages/      public/ · auth/ · tenant/ · landlord/ · admin/ · ProfilePage.jsx
  components/ ui.jsx (design kit) · layouts · PropertyCard · IncomeChart · AppChrome (PWA/offline/demo)
  context/    AuthContext (session + role) · UIContext (toasts + confirm dialogs)
  lib/        config · format (₱, Asia/Manila) · validation (PH mobile) · pwa · image
supabase/     migrations/0001_boarding_hub.sql · seed.sql
scripts/      generate-icons.mjs · generate-seed.mjs · test-db.mjs
```

See [PROGRESS.md](PROGRESS.md) for build status, test results and known limitations.
