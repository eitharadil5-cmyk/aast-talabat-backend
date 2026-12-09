# AAST Talabat Backend

Express 5 + TypeScript API, deployed on Vercel (serverless) with a Supabase Postgres database.

## Project layout

One repository, **one Vercel project**: the Express API (`src/`) also serves the website. During the
build, `scripts/build-frontend.mjs` compiles the React app in `frontend/` and embeds it into the API
function, so `https://<your-app>.vercel.app/` is the website and `https://<your-app>.vercel.app/api/...`
is the API - same domain, so login cookies just work and no CORS setup is needed.

## Deploy (Vercel + Supabase)

### 1. Database (one step)
In Supabase open *SQL Editor*, paste the whole of [`supabase-reset-and-setup.sql`](supabase-reset-and-setup.sql)
and run it once. **It deletes the app's six tables and all their data**, rebuilds them to match the code,
and loads the 6 campus restaurants, 80 menu items and 5 pickup points - all in one transaction.
Other tables and Supabase Auth are untouched. Afterwards `https://<your-app>.vercel.app/api/health/schema`
should return `{"status":"ok"}` (if it lists missing columns, the database does not match the code).

Keeping existing data instead? Run [`supabase-migration.sql`](supabase-migration.sql) (adds anything missing)
and optionally [`supabase-seed.sql`](supabase-seed.sql). Both are idempotent.

### 2. Vercel
*Add New -> Project -> Import* this repository. Leave **Root Directory** as `./` and the framework,
build command and output directory at their defaults (Vercel detects Express and runs `npm run build`).
Do not add a `vercel.json`, `api/` or `public/` folder at the root - they conflict with the Express preset.

Environment variables (only two are required):

| Name | Value |
|------|-------|
| `DATABASE_URL` | Supabase **Transaction pooler** string (port `6543`) |
| `JWT_SECRET` | random string, 32+ characters |

Deploy, then check:
- `https://<your-app>.vercel.app/` shows the AAST Talabat website
- `https://<your-app>.vercel.app/api/health/db` shows `{"status":"ok","database":"connected"}`

Passwords containing `@ : / # ?` must be URL-encoded inside `DATABASE_URL`. After changing an env var,
**redeploy** - variables only apply to new deployments.

## Roles

Public registration always creates `student` accounts. Promote accounts in the SQL editor:

```sql
UPDATE users SET role = 'staff'  WHERE email = 'staff@example.com';
UPDATE users SET role = 'vendor' WHERE email = 'vendor@example.com';
```

## Local development

Fastest way - no Supabase needed (in-memory database with the schema, seed data and demo accounts):

```bash
npm install
npm run dev:local                           # API on http://localhost:3000
cd frontend && npm install && npm run dev   # website on http://localhost:5173 (proxies /api)
```

Demo logins (password `password123`): `student@local.test`, `vendor@local.test`, `staff@local.test`.
The demo accounts exist only in this local mode.

Against a real database: `cp .env.example .env`, fill it in, then `npm run dev`.

```bash
npm run typecheck
npm test                 # API integration tests, in-memory Postgres
```

## API

| Method | Path | Access |
|--------|------|--------|
| GET | `/api/health`, `/api/health/db` | public |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | public |
| GET | `/api/auth/me`, `/api/profile` | signed in |
| PATCH | `/api/profile` | signed in |
| GET | `/api/restaurants`, `/api/restaurants/:id` | public |
| GET | `/api/restaurants/mine` | vendor (own restaurants, incl. inactive) |
| POST | `/api/restaurants` | vendor |
| GET | `/api/menu-items`, `/api/menu-items/restaurant/:id` | public |
| GET | `/api/menu-items/restaurant/:id/manage` | vendor (owner; includes unavailable items) |
| POST / PATCH | `/api/menu-items`, `/api/menu-items/:id` | vendor (owner) |
| GET / POST | `/api/pickup-points` | public / staff |
| POST | `/api/orders` | student, staff |
| GET | `/api/orders`, `/api/orders/:id` | owner student; vendor of the restaurant; staff (all) |
| PATCH | `/api/orders/:id/status` | vendor (owner), staff |

Auth is an HttpOnly cookie (`aast_token`). The frontend must send requests with
`credentials: "include"`.

## Notes

- The login/register rate limit is in-memory per serverless instance (login is keyed by IP + email);
  it slows brute force but is not a global limit. Use Vercel Firewall / Upstash for a hard limit.
- Hosting the website on a different domain than the API is possible (set `FRONTEND_URL`), but cookies
  then become third-party, which Safari blocks. Keeping both on one domain avoids that.
