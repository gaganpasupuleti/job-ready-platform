# Pilot login (live JobReady)

Production has **registration closed**. Students sign in via the **login window** (overlay on protected routes) or `/login`.

## Provision two accounts (operator)

On the **JobReady platform Postgres** (`DATABASE_URL` for the backend API, not the jobs-only scraper DB):

```bash
cd backend
set MANUAL_STUDENT_PROVISION=1
set DATABASE_URL=<async postgres url from Railway backend service>
set PILOT_STUDENT_PASSWORD=<choose a strong password>
python scripts/provision_pilot_students.py
```

Defaults:

| Account | Email |
|---------|--------|
| A | `thinkdead97@gmail.com` |
| B | `jobready.pilot2@jobready.dev` |

Both use `PILOT_STUDENT_PASSWORD` (or script default `JobReady-Pilot-2026!` if unset).

Custom emails:

```bash
python scripts/provision_pilot_students.py --email-a you@gmail.com --email-b other@gmail.com --password "YourSecret"
```

## UI

- **Login window:** unauthenticated visits to `/jobs`, dashboard, etc. show the overlay (`LoginWindow`).
- **Full page:** `/login` still works (bookmark / email links).

Do **not** commit real passwords to git.