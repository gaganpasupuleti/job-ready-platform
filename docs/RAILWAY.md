# Railway deployment notes (Build 7.2)

Do **not** apply destructive production changes from this doc without an explicit ops decision.

## Frontend

- Image uses `serve -s dist` (`infra/docker/Dockerfile.frontend`) — SPA fallback is enabled so deep links like `/practice/sql/:slug` survive refresh.
- Build args:
  - `VITE_API_BASE_URL` — public API origin (required for browser calls)
  - `VITE_ENABLE_DEV_LOGIN=false` — **must** be false/absent in production so admin credentials are not pre-filled

## Backend

Required:

- `DATABASE_URL`
- `JWT_SECRET_KEY` — production refuses the default insecure value when `APP_ENV=production`
- `CORS_ORIGINS` / `cors_origins` including the frontend origin

Recommended:

- Official roadmap articles ship in the backend image under `backend/app/data/roadmap-syllabus/roadmaps` (see `docs/ROADMAP_SYLLABUS_CONTENT.md`). Override only with `ROADMAP_CONTENT_ROOT` when that path is populated on disk.
- `REDIS_URL` (optional; app degrades without Redis)
- `SQL_EXECUTION_ENABLED=true` with sandbox URLs when SQL practice is on
- `SQL_SANDBOX_ADMIN_DATABASE_URL`
- `SQL_SANDBOX_RUNNER_DATABASE_URL` (or derived runner password/role)
- `JUDGE0_ENABLED=false` until a privileged Judge0 VM exists (see `docs/JUDGE0_DEPLOYMENT.md`). The jobs-first pilot must ship with this false. The code default is also false. Do not set `JUDGE0_URL` to this Windows localhost.

Jobs-first migration, backup, and smoke steps: `docs/JOBS_PILOT_RELEASE.md`.

The service named `Jobs server` is a separate PostgreSQL catalog (`railway.public.validated_jobs`), not the application database. Read it with `JOBS_SOURCE_DATABASE_URL` on the API host only. Do not write that database from the app, and do not print its credentials.

The controlled batch importer is a backend code change, not a scheduled job and not a production publication. The running image does not include it until a reviewed backend deploy. After that deploy, run it only as a one-off command with `JOBS_APPLY_DATABASE_URL` set to the application database and `--confirm-target host:port/database`. Do not pass a DSN on the command line. Do not run it until exact reviewed `source/job_id` pairs and application-owned decisions exist. Do not add a cron or boot hook for this first import.

## Health

`GET /api/v1/health` returns coarse checks (`database`, `redis`, `sql_sandbox`, `judge0`) without DSNs or passwords.

`GET /api/v1/sql/execution-status` remains the student-facing SQL availability signal.

## Smoke

```bash
python scripts/smoke.py --base-url https://<your-api-host>
```

## Security headers

API sets lightweight `X-Content-Type-Options`, `Referrer-Policy`, and `X-Frame-Options`. CSP is deferred (Monaco / CDN risk).

## Auth token note

Access tokens remain in `localStorage` for Build 7.2. Future consideration: HttpOnly secure cookies. Logout and 401 handling clear the token and send users to `/login` without looping auth endpoints.

## Student access (registration closed)

Production sets `PUBLIC_REGISTRATION_ENABLED=false`. Students are provisioned manually.

| Sign-in method | What to do |
|----------------|------------|
| **Google** | Create a `users` row with their Google email (no password). They use **Continue with Google** on [login](https://frontend-production-f65c0.up.railway.app/login). New Google accounts are rejected until the row exists. |
| **Email + password** | Run provision with a password, then append the lowercased email to `PASSWORD_LOGIN_EMAILS` on the **backend** service. Admins can always use password login. |

One-off on the backend service (with `DATABASE_URL` from the app Postgres service):

```bash
cd backend
python scripts/provision_student_user.py \
  --email student@example.com \
  --google-only \
  --confirm-production
```

For password access, omit `--google-only` (a password is generated if `--password` is omitted). Share the password through your usual secure channel; do not commit it.
