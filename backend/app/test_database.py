from backend.app.database import db


def test_database():
    collection = db["connection_test"]

    print("Starting MongoDB CRUD test...")

    result = collection.insert_one({
        "project": "CareerPilot",
        "status": "Connected"
    })

    document_id = result.inserted_id

    try:
        print("CREATE: Successful")

        data = collection.find_one({"_id": document_id})
        assert data is not None
        print("READ: Successful")

        result = collection.update_one(
            {"_id": document_id},
            {"$set": {"status": "Verified"}}
        )

        assert result.modified_count == 1
        print("UPDATE: Successful")

    finally:
        result = collection.delete_one({"_id": document_id})
        assert result.deleted_count == 1
        print("DELETE: Successful")

    print("All MongoDB CRUD operations successful!")
    print("CareerPilot database is ready!")


if __name__ == "__main__":
    test_database()