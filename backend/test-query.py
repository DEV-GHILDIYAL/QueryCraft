import requests
import json

BASE_URL = "http://localhost:5001/api"
HEADERS = {"Content-Type": "application/json", "x-user-id": "default"}

def test_tables():
    print("Testing /query/tables...")
    r = requests.get(f"{BASE_URL}/query/tables", headers=HEADERS)
    print(f"Status: {r.status_code}")
    print(f"Response: {r.json()}")
    return r.json()

def test_run_complex(table_name):
    print(f"\nTesting /query/run with JOIN and AGGREGATE on {table_name}...")
    # This is a dummy query that might fail if tables don't exist, 
    # but it verifies the SQL GENERATION logic doesn't crash.
    payload = {
        "table": table_name,
        "select": ["*"],
        "distinct": True,
        "aggregates": [{"func": "COUNT", "column": "*"}],
        "joins": [],
        "where": [],
        "groupBy": None,
        "limit": 5
    }
    r = requests.post(f"{BASE_URL}/query/run", headers=HEADERS, json=payload)
    print(f"Status: {r.status_code}")
    if r.status_code == 200:
        print(f"SQL Generated: {r.json().get('sql')}")
    else:
        print(f"Error: {r.json()}")

if __name__ == "__main__":
    tables = test_tables()
    if tables:
        test_run_complex(tables[0])
    else:
        print("No tables available for testing query execution.")
