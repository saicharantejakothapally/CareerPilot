import os
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pymongo.errors import PyMongoError

from backend.app.routes.resume import router as resume_router
from backend.app.routes.interview import router as interview_router
from backend.app.routes.progress import router as progress_router

from backend.app.routes.auth import (
    router as auth_router,
    get_current_user,
)

from backend.app.database import client, DB_NAME


# Initialize FastAPI application
app = FastAPI(
    title="CareerPilot API",
    description="AI Career & Job Assistant",
    version="1.0.0",
)


# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ] + [
        origin.strip()
        for origin in os.getenv("FRONTEND_URL", "").split(",")
        if origin.strip()
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Home endpoint
@app.get("/")
def home():
    return {
        "message": "CareerPilot API is running successfully!"
    }


# Backend health check
@app.get("/health")
def health_check():
    return {
        "status": "healthy"
    }


# MongoDB database health check
@app.get("/database/health", tags=["Database"])
def database_health():
    try:
        client.admin.command("ping")

        return {
            "status": "healthy",
            "database": DB_NAME,
            "connection": "connected",
            "message": "MongoDB connected successfully!"
        }

    except PyMongoError:
        raise HTTPException(
            status_code=503,
            detail={
                "status": "unhealthy",
                "connection": "disconnected",
                "message": "MongoDB connection failed"
            }
        )


# Authentication routes
app.include_router(auth_router)


# Protected resume routes
app.include_router(
    resume_router,
    dependencies=[Depends(get_current_user)]
)


# Protected interview routes
app.include_router(
    interview_router,
    dependencies=[Depends(get_current_user)]
)


# Career progress routes
app.include_router(
    progress_router,
    dependencies=[Depends(get_current_user)]
)