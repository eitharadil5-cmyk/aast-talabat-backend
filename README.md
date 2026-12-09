# AAST Talabat Backend

Express 5 + TypeScript API, deployed on Vercel (serverless) with a Supabase Postgres database.

## Deploy (Vercel + Supabase)

1. **Database** - in Supabase open *SQL Editor*, paste the contents of
   [`supabase-migration.sql`](supabase-migration.sql) and run it once.
   It is idempotent: it works on an empty project and on an existing AAST Talabat database,
   and can be re-run safely.
2. **Vercel** - *Add New -> Project -> Import* this repository. Vercel detects it as an
   Express app and uses `src/app.ts` as the entrypoint. Leave the framework preset, build
   command and output directory at their defaults. Do not add a `vercel.json`, an `api/`
   folder or a `public/` folder - they conflict with the Express preset.
3. **Environment variables** (Project -> Settings -> Environment Variables):

   | Name | Value |
   |------|-------|
   | `DATABASE_URL` | Supabase **Transaction pooler** string (port `6543`) |
   | `JWT_SECRET` | random string, 32+ characters |
   | `FRONTEND_URL` | the frontend's exact URL (comma-separate several) |

4. Deploy, then open `https://<your-app>.vercel.app/api/health/db` - it should return
   `{"status":"ok","database":"connected"}`.

Passwords containing `@ : / # ?` must be URL-encoded inside `DATABASE_URL`.

## Roles

Public registration always creates `student` accounts. Promote accounts in the SQL editor:

```sql
UPDATE users SET role = 'staff'  WHERE email = 'staff@example.com';
UPDATE users SET role = 'vendor' WHERE email = 'vendor@example.com';
```

## Local development

```bash
npm install
cp .env.example .env     # fill in values
npm run dev              # http://localhost:3000
npm run typecheck
npm test                 # in-memory Postgres, no setup needed
```

## API

| Method | Path | Access |
|--------|------|--------|
| GET | `/api/health`, `/api/health/db` | public |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | public |
| GET | `/api/auth/me`, `/api/profile` | signed in |
| PATCH | `/api/profile` | signed in |
| GET | `/api/restaurants`, `/api/restaurants/:id` | public |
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

- The login/register rate limit is in-memory per serverless instance; it slows brute force
  but is not a global limit. Use Vercel Firewall / Upstash for a hard limit.
- Frontend and API on different domains use `SameSite=None` cookies, which Safari may block
  as third-party cookies. Serving both under one parent domain and setting
  `COOKIE_SAMESITE=lax` avoids that.
