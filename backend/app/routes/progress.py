from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from backend.app.database import db
from backend.app.routes.auth import get_current_user


router = APIRouter(
    prefix="/progress",
    tags=["Career Progress"],
)


# MongoDB collections

progress_collection = db["user_progress"]
roadmap_collection = db["learning_progress"]


# ==========================================
# CAREER PROGRESS MODEL
# ==========================================

class CareerProgress(BaseModel):

    atsScore: float | None = Field(
        default=None, ge=0, le=100
    )

    jobMatch: float | None = Field(
        default=None, ge=0, le=100
    )

    skills: list[str] = Field(
        default_factory=list, max_length=200
    )

    skillGaps: list[str] = Field(
        default_factory=list, max_length=200
    )

    resumeUploaded: bool = False

    interviewScore: float | None = Field(
        default=None, ge=0, le=10
    )

    interviewAttempts: int = Field(
        default=0, ge=0
    )

    interviewScores: list[float] = Field(
        default_factory=list, max_length=1000
    )

    interviewStrengths: list[str] = Field(
        default_factory=list, max_length=200
    )

    interviewImprovements: list[str] = Field(
        default_factory=list, max_length=200
    )


# ==========================================
# LEARNING ROADMAP MODEL
# ==========================================

class LearningRoadmapProgress(BaseModel):

    roadmapSkills: list[str] = Field(
        default_factory=list,
        max_length=8
    )

    duration: Literal[3, 7, 14, 30] = 7

    completed: dict[str, bool] = Field(
        default_factory=dict,
        max_length=40
    )

    generated: bool = False

    sourceSignature: str = Field(
        default="",
        max_length=10000
    )


# ==========================================
# GET CAREER PROGRESS
# ==========================================

@router.get("/")
def get_progress(user=Depends(get_current_user)):

    progress = progress_collection.find_one(
        {"_id": user["_id"]}
    )

    if not progress:
        return {
            "exists": False,
            "careerData": CareerProgress().model_dump()
        }

    return {
        "exists": True,
        "careerData": progress.get("careerData", {})
    }


# ==========================================
# SAVE CAREER PROGRESS
# ==========================================

@router.put("/")
def save_progress(
    request: CareerProgress,
    user=Depends(get_current_user)
):

    progress_collection.update_one(
        {"_id": user["_id"]},
        {
            "$set": {
                "careerData": request.model_dump(),
                "updated_at": datetime.now(timezone.utc)
            },
            "$setOnInsert": {
                "created_at": datetime.now(timezone.utc)
            }
        },
        upsert=True
    )

    return {
        "message": "Career progress saved successfully"
    }


# ==========================================
# GET LEARNING ROADMAP
# ==========================================

@router.get("/roadmap")
def get_roadmap(user=Depends(get_current_user)):

    roadmap = roadmap_collection.find_one(
        {"_id": user["_id"]}
    )

    if not roadmap:
        return {
            "exists": False,
            "roadmap": LearningRoadmapProgress().model_dump()
        }

    return {
        "exists": True,
        "roadmap": roadmap.get("roadmap", {})
    }


# ==========================================
# SAVE LEARNING ROADMAP
# ==========================================

@router.put("/roadmap")
def save_roadmap(
    request: LearningRoadmapProgress,
    user=Depends(get_current_user)
):

    roadmap_collection.update_one(
        {"_id": user["_id"]},
        {
            "$set": {
                "roadmap": request.model_dump(),
                "updated_at": datetime.now(timezone.utc)
            },
            "$setOnInsert": {
                "created_at": datetime.now(timezone.utc)
            }
        },
        upsert=True
    )

    return {
        "message": "Learning roadmap saved successfully"
    }