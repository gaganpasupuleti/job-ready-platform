"""Create or refresh a student user when public registration is closed.

Use on Railway (or any host with DATABASE_URL) to grant access before Google
sign-in or password login.

Examples:
  # Google sign-in only (recommended for @gmail.com):
  python scripts/provision_student_user.py \\
    --email Thinkdead97@gmail.com --google-only --confirm-production

  # Email + password (also add the email to PASSWORD_LOGIN_EMAILS on the API):
  python scripts/provision_student_user.py \\
    --email student@example.com --confirm-production

Password is printed once when omitted; pass --password to set it explicitly.
"""

from __future__ import annotations

import argparse
import asyncio
import re
import secrets
import string
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from sqlalchemy import select  # noqa: E402

from app.core.config import settings  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.db.session import AsyncSessionLocal  # noqa: E402
from app.models.enums import UserRole  # noqa: E402
from app.models.user import User  # noqa: E402


def _username_from_email(email: str, explicit: str | None) -> str:
    if explicit:
        return explicit.strip().lower()
    local = email.split("@", 1)[0].lower()
    cleaned = re.sub(r"[^a-z0-9_]", "_", local).strip("_") or "student"
    return cleaned[:90]


def _generate_password(length: int = 16) -> str:
    alphabet = string.ascii_letters + string.digits + "!@#$%^&*"
    while True:
        password = "".join(secrets.choice(alphabet) for _ in range(length))
        if (
            any(c.islower() for c in password)
            and any(c.isupper() for c in password)
            and any(c.isdigit() for c in password)
        ):
            return password


async def provision(
    *,
    email: str,
    username: str,
    full_name: str | None,
    password: str | None,
    google_only: bool,
) -> dict[str, str | bool]:
    email_norm = email.strip().lower()
    async with AsyncSessionLocal() as session:
        existing = (
            await session.execute(select(User).where(User.email == email_norm))
        ).scalar_one_or_none()
        if existing is None:
            user = User(
                email=email_norm,
                username=username,
                full_name=full_name,
                password_hash=None if google_only else hash_password(password or ""),
                role=UserRole.STUDENT,
                is_active=True,
            )
            session.add(user)
            created = True
        else:
            user = existing
            user.is_active = True
            user.role = UserRole.STUDENT
            if full_name:
                user.full_name = full_name
            if google_only:
                pass
            elif password:
                user.password_hash = hash_password(password)
            created = False
            # Avoid username collision when re-provisioning a different email shape
            if user.username != username:
                clash = (
                    await session.execute(select(User).where(User.username == username))
                ).scalar_one_or_none()
                if clash is None:
                    user.username = username
        await session.commit()
        await session.refresh(user)
    return {
        "email": user.email,
        "username": user.username,
        "created": created,
        "google_only": google_only,
        "password_set": bool(user.password_hash),
    }


async def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--email", required=True)
    parser.add_argument("--username", default="")
    parser.add_argument("--full-name", default="")
    parser.add_argument("--password", default="", help="Omit to generate when not --google-only")
    parser.add_argument(
        "--google-only",
        action="store_true",
        help="No password; user signs in with Google (email must already match Google account)",
    )
    parser.add_argument(
        "--confirm-production",
        action="store_true",
        help="Required when APP_ENV is production or prod",
    )
    args = parser.parse_args()

    env = settings.app_env.lower()
    if env in {"production", "prod"} and not args.confirm_production:
        raise SystemExit("Refusing to modify production without --confirm-production.")

    if not settings.database_url:
        raise SystemExit("DATABASE_URL is not configured.")

    password = args.password.strip() or None
    if not args.google_only and not password:
        password = _generate_password()

    username = _username_from_email(args.email, args.username or None)
    full_name = args.full_name.strip() or None

    result = await provision(
        email=args.email,
        username=username,
        full_name=full_name,
        password=password,
        google_only=args.google_only,
    )

    print(result)
    if args.google_only:
        print(
            "Next: user opens the production login page and chooses Google sign-in "
            f"with {result['email']}."
        )
    else:
        print(
            "Next: add this email to PASSWORD_LOGIN_EMAILS on the backend service, "
            "redeploy if needed, then log in with the password (sent above if generated)."
        )


if __name__ == "__main__":
    asyncio.run(main())