# DocuMind AI web app (React + Vite + Tailwind + Supabase)

## Setup
1. Run `documind_schema.sql`, the worker's `002_worker_functions.sql`, then `sql/003_realtime.sql` in Supabase.
2. In Supabase > Authentication, keep email sign-up on (verification emails are sent by default). Add your site URL under URL Configuration so reset links work.
3. `cp .env.example .env`, then add the project URL and the **anon** key.
4. `npm install && npm run dev`, and keep the worker running so uploads become "Ready".

## Included
Sign in / sign up / password reset, dashboard with live stats, document library (search, filter, sort, grid and list), upload modal with validation, download and delete, live status updates.

## AI Assistant
Needs the `documind-api` service running (`VITE_API_URL`). Pick documents or leave empty to search all ready documents; answers show numbered citations and open the cited page.

## Not built yet (shown as "Soon" in the sidebar)
Search page, folders, sharing, organization and member management, AI settings, analytics, platform admin, onboarding wizard, mobile-specific layouts.

## Deploying to GitHub Pages
1. Repo Settings > Pages > Source: **GitHub Actions**.
2. Repo Settings > Secrets and variables > Actions: add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_URL` (the hosted API address, not localhost).
3. Push to `main`. The workflow builds and publishes. `vite.config.ts` has `base: '/docuMind/'`; keep it equal to the repo name.
4. Supabase > Authentication > URL Configuration: set Site URL and a redirect URL to `https://dehemanuels.github.io/docuMind/`.
5. Host `documind-api` somewhere (Render, Railway, Fly.io) and set its `CORS_ORIGIN=https://dehemanuels.github.io` (origin only, no path).
