# AAST Talabat Backend

Express 5 + TypeScript API, deployed on Vercel (serverless) with a Supabase Postgres database.

## Project layout

| Folder | What | Deployed as |
|--------|------|-------------|
| repo root (`src/`) | Express API | Vercel project #1 (backend) |
| `frontend/` | React web app (the AAST Talabat UI) | Vercel project #2 (frontend) |

## Deploy (Vercel + Supabase)

### 1. Database
In Supabase open *SQL Editor* and run, in this order:
1. [`supabase-migration.sql`](supabase-migration.sql) - tables, constraints, security. Idempotent.
2. [`supabase-seed.sql`](supabase-seed.sql) - the 6 campus restaurants, their 80 menu items and
   5 pickup points. Idempotent (re-running adds nothing twice). Skip it if you will enter your
   own data.

### 2. Backend (Vercel project #1)
*Add New -> Project -> Import* this repository, **Root Directory: `./`**. Vercel detects Express and
uses `src/app.ts`. Leave framework, build command and output directory at their defaults. Do not add a
`vercel.json`, `api/` or `public/` folder at the root - they conflict with the Express preset.

Environment variables:

| Name | Value |
|------|-------|
| `DATABASE_URL` | Supabase **Transaction pooler** string (port `6543`) |
| `JWT_SECRET` | random string, 32+ characters |
| `FRONTEND_URL` | the **frontend's** URL from step 3, e.g. `https://aast-talabat.vercel.app` (comma-separate several) |

Check `https://<backend>.vercel.app/api/health/db` -> `{"status":"ok","database":"connected"}`.
Passwords containing `@ : / # ?` must be URL-encoded inside `DATABASE_URL`.

### 3. Frontend (Vercel project #2)
*Add New -> Project -> Import* the **same** repository, but set **Root Directory: `frontend`**.
Framework is detected as Vite; no environment variables are needed.

`frontend/vercel.json` forwards `/api/*` to the backend, so the browser only ever talks to one
domain (login cookies stay first-party, no CORS problems). If your backend URL is not
`https://aast-talabat-backend.vercel.app`, edit the `destination` in `frontend/vercel.json`.

After the frontend has a URL, put it in the backend's `FRONTEND_URL` and **redeploy the backend**
(env vars only apply to new deployments). Until then, sign-in and ordering from the frontend
return "Origin not allowed".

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
npm run dev:local                      # API on http://localhost:3000
cd frontend && npm install && npm run dev   # UI on http://localhost:5173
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
- Always reach the API through the frontend's `/api` proxy. Calling the backend domain directly from a
  different domain uses `SameSite=None` cookies, which Safari blocks as third-party cookies.
