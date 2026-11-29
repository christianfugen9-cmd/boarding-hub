# Build progress

| Phase | Scope | Status |
|---|---|---|
| 1 | Vite/React/Tailwind, branding (SVG logo, favicon, PWA icons), landing, listings, search/filters, property details, responsive nav, PWA shell | ✅ Done |
| 2 | Supabase migration (10 tables, constraints, indexes), RLS, column grants, atomic RPCs, storage buckets/policies, auth (register/login/forgot/reset), protected routes, property/room CRUD, reservations | ✅ Done |
| 3 | Tenant/landlord/admin dashboards, tenancy assignment, rent bills, payment proof + verification, cash recording, maintenance, in-app notifications, income chart, occupancy summary | ✅ Done |
| 4 | Fictional demo data (6 properties in Dipolog/Dapitan), seed generator, tests, install prompt, update prompt, offline banner, Vercel config, docs | ✅ Done (deployment is yours to run, see README §3) |

## Verified test results (2026-11-30)

- `npm run lint`: 0 problems
- `npm run build`: success; service worker precaches 33 static entries
- `npm test`: **18/18 passed**. Covers business rules against the demo backend, including cross-role denial, capacity conflicts, duplicate verification, duplicate bills and balance math.
- `npm run test:db`: **59/59 passed**. The real migration and seed run on PostgreSQL (PGlite), with stubbed Supabase `auth.uid()`, roles and storage schema.
  - Covers guest, tenant, landlord and admin RLS.
  - Covers blocked role self-promotion and blocked counter edits.
  - Covers overbooking, move-in counting, duplicate bills and duplicate verification.
  - Covers storage folder ownership and admin-only operations.
- Headless Chrome E2E smoke test (run during development; script not shipped): **27/27 passed**.
  - Hero search → filtered results → property details.
  - A guest is redirected away from dashboards, and a tenant is blocked from the landlord dashboard.
  - Tenant reserves → landlord approves → confirms move-in → creates a bill → tenant submits a partial payment → landlord verifies → balance updates.
  - No horizontal overflow at 390px on 9 pages.
  - Service worker is active and the manifest is valid.
  - The offline reload shows the app shell with the offline banner.
  - No runtime JS errors.

## Not tested / known limitations

- **Live Supabase not exercised end-to-end.** No credentials were provided. These were not tested against a real Supabase project: SQL in the Supabase SQL Editor, `auth.users`/`auth.identities` seeding, email confirmation, password-reset emails, signed URLs and real Storage uploads. Business SQL was verified in PGlite with stubs only. The seed inserts into `auth.users` directly, which is the common pattern but depends on Supabase's internal auth schema. If it fails on your project version, register the demo accounts through the app and set roles with SQL.
- **PWA install** was not tested on physical Android or iOS devices. It needs an HTTPS deployment.
- Listing search filters on the client after fetching published listings. That is fine for a prototype; move it to SQL when there are hundreds of listings.
- Notifications refresh on navigation, window focus and every 60 seconds. There is no realtime push.
- Plan limits (Basic: one property, five rooms) are shown as proposed pricing only and are **not enforced**, as the spec intends.
- Demo mode: data lives in one browser's localStorage, so images are compressed and storage can fill up. Use *Reset demo data* if needed.
