from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, EmailStr, Field
from pymongo.errors import DuplicateKeyError
from bson import ObjectId

from backend.app.database import users_collection

from backend.app.services.auth_service import (
    hash_password,
    verify_password,
    create_access_token,
    decode_access_token
)


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)

security = HTTPBearer(auto_error=False)


class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    if credentials is None:
        raise HTTPException(
            status_code=401,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"}
        )

    payload = decode_access_token(credentials.credentials)

    if not payload or not ObjectId.is_valid(payload.get("sub", "")):
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"}
        )

    user = users_collection.find_one({
        "_id": ObjectId(payload["sub"])
    })

    if not user:
        raise HTTPException(
            status_code=401,
            detail="User not found"
        )

    return user


@router.post("/register", status_code=201)
def register(request: RegisterRequest):

    email = request.email.lower().strip()
    name = request.name.strip()

    if len(name) < 2:
        raise HTTPException(
            status_code=422,
            detail="Please enter a valid name"
        )

    users_collection.create_index("email", unique=True)

    user = {
        "name": name,
        "email": email,
        "password": hash_password(request.password),
        "created_at": datetime.now(timezone.utc)
    }

    try:
        result = users_collection.insert_one(user)

    except DuplicateKeyError:
        raise HTTPException(
            status_code=409,
            detail="Email already registered"
        )

    return {
        "message": "User registered successfully",
        "user": {
            "id": str(result.inserted_id),
            "name": name,
            "email": email
        }
    }


@router.post("/login")
def login(request: LoginRequest):

    email = request.email.lower().strip()

    user = users_collection.find_one({
        "email": email
    })

    if not user or not verify_password(
        request.password,
        user["password"]
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    token = create_access_token(str(user["_id"]))

    return {
        "message": "Login successful",
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": str(user["_id"]),
            "name": user["name"],
            "email": user["email"]
        }
    }


@router.get("/me")
def get_profile(user=Depends(get_current_user)):

    return {
        "id": str(user["_id"]),
        "name": user["name"],
        "email": user["email"]
    }