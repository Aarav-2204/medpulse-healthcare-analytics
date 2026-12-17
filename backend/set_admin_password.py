import argparse
from app.auth import hash_password
from app.database import Base, SessionLocal, engine
from app.models import AdminUser


def main():
    parser = argparse.ArgumentParser(description="Set or reset an Admin login password.")
    parser.add_argument("--username", default="admin", help="Admin username (default: admin)")
    parser.add_argument("--password", required=True, help="New password (min 6 chars)")
    args = parser.parse_args()

    if len(args.password) < 6:
        raise SystemExit("Error: Password must be at least 6 characters long.")

    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        user = db.query(AdminUser).filter(AdminUser.username == args.username).first()
        if not user:
            user = AdminUser(
                username=args.username,
                full_name="Hospital Administrator",
                role="Administrator",
                password_hash=hash_password(args.password),
                is_active=True,
            )
            db.add(user)
            print(f"Created new admin account '{args.username}'.")
        else:
            user.password_hash = hash_password(args.password)
            print(f"Updated password for '{args.username}'.")
        db.commit()
    finally:
        db.close()


if __name__ == "__main__":
    main()
