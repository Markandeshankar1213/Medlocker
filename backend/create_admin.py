import getpass
from app.auth import hash_password
from app.database import db, get_next_id, init_db
from app.models import USERS_COLLECTION


def create_admin():
    init_db()
    name = input("Admin Name [Admin User]: ").strip() or "Admin User"
    email = input("Admin Email: ").strip().lower()
    if not email:
        print("Error: Email is required.")
        return

    password = getpass.getpass("Admin Password: ")
    if len(password) < 6:
        print("Error: Password must be at least 6 characters.")
        return

    existing = db[USERS_COLLECTION].find_one({"email": email}, {"_id": 0, "id": 1})
    if existing:
        confirm = input(
            f"User '{email}' already exists (id={existing['id']}). Update password & set role='admin'? (y/N): "
        ).strip().lower()
        if confirm != "y":
            print("Cancelled.")
            return
        db[USERS_COLLECTION].update_one(
            {"email": email},
            {
                "$set": {
                    "name": name,
                    "password_hash": hash_password(password),
                    "role": "admin",
                }
            },
        )
        print(f"Updated '{email}' as admin.")
        return

    user_id = get_next_id(USERS_COLLECTION, db)
    db[USERS_COLLECTION].insert_one({
        "id": user_id,
        "name": name,
        "email": email,
        "password_hash": hash_password(password),
        "role": "admin",
        "wallet_address": None,
    })
    print(f"Admin created successfully! id={user_id}, email={email}")


if __name__ == "__main__":
    create_admin()
