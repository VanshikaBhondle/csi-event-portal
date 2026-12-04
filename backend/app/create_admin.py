"""Create an admin account (or promote an existing user to admin).

Usage (from the backend folder):
    python -m app.create_admin --name "CSI Admin" --email admin@college.edu
You will be prompted for the password (or set ADMIN_PASSWORD in the environment).
It uses DATABASE_URL, so pointing it at TiDB Cloud creates the admin in production.
"""
import argparse
import getpass
import os

from sqlalchemy import select

from .auth import hash_password
from .database import Base, SessionLocal, engine
from .models import User


def main() -> None:
    parser = argparse.ArgumentParser(description="Create or promote an admin user")
    parser.add_argument("--name", required=True)
    parser.add_argument("--email", required=True)
    args = parser.parse_args()

    Base.metadata.create_all(bind=engine)
    email = args.email.strip().lower()

    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == email))
        if user:
            user.role = "admin"
            db.commit()
            print(f"Promoted existing user {email} to admin.")
            return

        password = os.getenv("ADMIN_PASSWORD") or getpass.getpass("Admin password (min 8 chars): ")
        if not 8 <= len(password) <= 72:
            raise SystemExit("Password must be 8-72 characters.")
        db.add(User(name=args.name, email=email, password_hash=hash_password(password), role="admin"))
        db.commit()
        print(f"Created admin {email}.")


if __name__ == "__main__":
    main()
