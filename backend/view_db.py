from app.database import db, MONGODB_DB_NAME, MONGODB_URI


def print_collection(name: str):
    docs = list(db[name].find({}, {"_id": 0}))
    print(f"\n{'=' * 60}")
    print(f"COLLECTION: {name} ({len(docs)} documents)")
    print("=" * 60)
    for doc in docs:
        print(doc)
    print()


if __name__ == "__main__":
    print(f"Connected to {MONGODB_URI} / database='{MONGODB_DB_NAME}'")
    collections = sorted(db.list_collection_names())
    if not collections:
        print("No collections found. Run seed.py or start the server first.")
    for coll in collections:
        print_collection(coll)
