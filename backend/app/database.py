import os
from pathlib import Path
from dotenv import load_dotenv
from pymongo import MongoClient

BASE_DIR = Path(__file__).resolve().parents[2]

load_dotenv(BASE_DIR / ".env")

MONGODB_URI = os.getenv("MONGODB_URI")
DB_NAME = os.getenv("MONGODB_DB_NAME", "careerpilot")

if not MONGODB_URI:
    raise ValueError("MONGODB_URI is missing in .env")

client = MongoClient(
    MONGODB_URI,
    serverSelectionTimeoutMS=10000
)

db = client[DB_NAME]

users_collection = db["users"]
resumes_collection = db["resumes"]
job_matches_collection = db["job_matches"]
interviews_collection = db["interviews"]
skill_gaps_collection = db["skill_gaps"]
learning_collection = db["learning_progress"]


def test_connection():
    client.admin.command("ping")
    print("MongoDB connected successfully!")
    print(f"Database: {DB_NAME}")