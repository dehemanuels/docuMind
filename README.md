# DocuMind AI web app (React + Vite + Tailwind + Supabase)

## Setup
1. Run `documind_schema.sql`, the worker's `002_worker_functions.sql`, then `sql/003_realtime.sql` in Supabase.
2. In Supabase > Authentication, keep email sign-up on (verification emails are sent by default). Add your site URL under URL Configuration so reset links work.
3. `cp .env.example .env`, then add the project URL and the **anon** key.
4. `npm install && npm run dev`, and keep the worker running so uploads become "Ready".

## Included
Sign in / sign up / password reset, dashboard with live stats, document library (search, filter, sort, grid and list), upload modal with validation, download and delete, live status updates.

## Not built yet (shown as "Soon" in the sidebar)
AI assistant and chat, search page, folders, sharing, organization and member management, AI settings, analytics, platform admin, onboarding wizard, mobile-specific layouts.
