import sqlite3
import os

DB_PATH = "medlocker.db"

def print_table(cursor, table_name):
    cursor.execute(f"SELECT * FROM {table_name}")
    rows = cursor.fetchall()
    col_names = [desc[0] for desc in cursor.description]

    print(f"\n{'='*60}")
    print(f"TABLE: {table_name} ({len(rows)} rows)")
    print('='*60)

    # Print header
    header = " | ".join(col_names)
    print(header)
    print("-" * len(header))

    # Print rows
    for row in rows:
        print(" | ".join(str(val) for val in row))
    print()

if __name__ == "__main__":
    if not os.path.exists(DB_PATH):
        print(f"Database file '{DB_PATH}' not found. Run the server or seed first.")
        exit(1)

    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    # Get all table names
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;")
    tables = [row[0] for row in cursor.fetchall()]

    for table in tables:
        print_table(cursor, table)

    conn.close()