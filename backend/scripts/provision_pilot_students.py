"""Create or reset two pilot student logins (live / closed registration).

Usage (production DB — run from operator machine with URL, not in CI logs):

  set MANUAL_STUDENT_PROVISION=1
  set DATABASE_URL=postgresql+asyncpg://...
  python backend/scripts/provision_pilot_students.py

Default pair: thinkdead97@gmail.com + jobready.pilot2@jobready.dev
Override with --email-a / --email-b / --password
"""

from __future__ import annotations

import argparse
import asyncio
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.models.enums import UserRole  # noqa: E402
from app.seed.e2e import _ensure_user  # noqa: E402

DEFAULT_PASSWORD = "JobReady-Pilot-2026!"


async def main() -> None:
    if os.getenv("MANUAL_STUDENT_PROVISION", "").strip() not in {"1", "true", "yes"}:
        raise SystemExit("Set MANUAL_STUDENT_PROVISION=1 to provision pilot students.")

    parser = argparse.ArgumentParser()
    parser.add_argument("--email-a", default="thinkdead97@gmail.com")
    parser.add_argument("--name-a", default="Pilot Student A")
    parser.add_argument("--email-b", default="jobready.pilot2@jobready.dev")
    parser.add_argument("--name-b", default="Pilot Student B")
    parser.add_argument("--password", default=os.getenv("PILOT_STUDENT_PASSWORD", DEFAULT_PASSWORD))
    args = parser.parse_args()
    password = args.password

    def username_for(email: str) -> str:
        base = email.split("@")[0].replace(".", "_")[:40]
        return base or "student"

    await _ensure_user(
        email=args.email_a.strip().lower(),
        username=username_for(args.email_a),
        password=password,
        role=UserRole.STUDENT,
        full_name=args.name_a,
    )
    await _ensure_user(
        email=args.email_b.strip().lower(),
        username=username_for(args.email_b),
        password=password,
        role=UserRole.STUDENT,
        full_name=args.name_b,
    )
    print(
        {
            "provisioned": [args.email_a.strip().lower(), args.email_b.strip().lower()],
            "password_note": "Use PILOT_STUDENT_PASSWORD or default from operator docs",
        }
    )


if __name__ == "__main__":
    asyncio.run(main())