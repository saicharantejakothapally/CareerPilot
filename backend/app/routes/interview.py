
import logging
import math

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from backend.app.services.interview_ai import (
    InterviewAIError,
    generate_interview_questions,
    evaluate_answer_with_ai,
)

from backend.app.services.interview_evaluator import (
    evaluate_interview_answer,
)


logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/interview",
    tags=["Interview"],
)


# ==========================================
# 1. REQUEST MODELS
# ==========================================

class InterviewGenerationRequest(BaseModel):

    role: str = Field(
        default="Python Developer",
        min_length=1,
        max_length=100,
    )

    interview_type: str = Field(
        default="Technical",
        min_length=1,
        max_length=50,
    )

    difficulty: str = Field(
        default="Medium",
        pattern="^(Easy|Medium|Hard)$",
    )

    count: int = Field(
        default=5,
        ge=1,
        le=10,
    )

    resume_skills: list[str] = Field(
        default_factory=list,
    )

    job_description: str = Field(
        default="",
        max_length=4000,
    )


class InterviewEvaluationRequest(BaseModel):

    question: str = Field(
        min_length=1,
        max_length=2000,
    )

    answer: str = Field(
        min_length=1,
        max_length=10000,
    )

    role: str = Field(
        default="Python Developer",
        min_length=1,
        max_length=100,
    )

    interview_type: str = Field(
        default="Technical",
        min_length=1,
        max_length=50,
    )


# ==========================================
# 2. AI PROVIDER LABELS
# ==========================================

PROVIDER_NAMES = {
    "gemini": "Gemini AI",
    "groq": "Groq AI",
    "rule_based": "Rule-based Evaluation",
}


def get_provider_name(source):

    return PROVIDER_NAMES.get(
        source,
        "Unknown Provider",
    )


# ==========================================
# 3. NORMALIZE EVALUATION RESPONSE
# ==========================================

def normalize_evaluation(
    result,
    request,
    source,
):

    if not isinstance(result, dict):

        raise ValueError(
            "Evaluator returned an invalid result."
        )

    result = result.copy()

    score_fields = [
        "score",
        "technical_accuracy",
        "completeness",
        "communication",
    ]

    for field in score_fields:

        value = result.get(field)

        if isinstance(value, bool):

            raise ValueError(
                f"Invalid score: {field}"
            )

        try:

            value = float(value)

        except (TypeError, ValueError):

            raise ValueError(
                f"Missing or invalid score: {field}"
            )

        if (
            not math.isfinite(value)
            or not 0 <= value <= 10
        ):

            raise ValueError(
                f"Score out of range: {field}"
            )

        result[field] = round(value, 1)

    list_fields = [
        "strengths",
        "improvements",
        "matched_concepts",
    ]

    for field in list_fields:

        value = result.get(field, [])

        if isinstance(value, str):

            value = [value]

        if not isinstance(value, list):

            value = []

        result[field] = [
            item.strip()
            for item in value
            if isinstance(item, str)
            and item.strip()
        ]

    text_fields = [
        "suggested_answer",
        "follow_up_question",
    ]

    for field in text_fields:

        value = result.get(field, "")

        result[field] = (
            value.strip()
            if isinstance(value, str)
            else ""
        )

    result["question"] = request.question

    result["role"] = request.role

    result["interview_type"] = (
        request.interview_type
    )

    result["evaluation_source"] = source

    result["provider_name"] = (
        get_provider_name(source)
    )

    return result


# ==========================================
# 4. GENERATE AI INTERVIEW QUESTIONS
# ==========================================

@router.post("/generate")
def generate_questions(
    request: InterviewGenerationRequest,
):

    if (
        not request.role.strip()
        or not request.interview_type.strip()
    ):

        raise HTTPException(
            status_code=422,
            detail={
                "error_code": "INVALID_INPUT",
                "message": (
                    "Role and interview type are required."
                ),
            },
        )

    try:

        logger.info(
            "Starting multi-provider question generation."
        )

        # Gemini is attempted first.
        # Groq is attempted if Gemini fails.

        result = generate_interview_questions(
            role=request.role,
            interview_type=request.interview_type,
            difficulty=request.difficulty,
            count=request.count,
            resume_skills=request.resume_skills,
            job_description=request.job_description,
            include_source=True,
        )

        if not isinstance(result, dict):

            raise InterviewAIError(
                "Invalid question generation response.",
                "INVALID_RESPONSE",
                503,
            )

        questions = result.get(
            "questions",
            [],
        )

        source = result.get(
            "source",
            "unknown",
        )

        if source not in ("gemini", "groq"):

            raise InterviewAIError(
                "Unknown AI provider.",
                "INVALID_RESPONSE",
                503,
            )

        if (
            not isinstance(questions, list)
            or len(questions) != request.count
        ):

            raise InterviewAIError(
                "AI returned an invalid question list.",
                "INVALID_RESPONSE",
                503,
            )

        provider_name = get_provider_name(
            source
        )

        logger.info(
            "Generated %s questions using %s.",
            len(questions),
            provider_name,
        )

        return {
            "message": (
                f"Interview questions generated "
                f"successfully using {provider_name}"
            ),

            "questions": questions,

            "source": source,

            "provider_name": provider_name,

            "fallback_reason": result.get(
                "fallback_reason",
                "",
            ),

            "total_questions": len(questions),
        }

    except InterviewAIError as exc:

        logger.warning(
            "AI question generation failed: %s",
            exc.code,
        )

        raise HTTPException(
            status_code=exc.status_code,
            detail={
                "error_code": exc.code,
                "message": str(exc),
            },
        ) from exc

    except Exception as exc:

        logger.error(
            "Unexpected generation error: %s",
            type(exc).__name__,
        )

        raise HTTPException(
            status_code=500,
            detail={
                "error_code": "GENERATION_FAILED",
                "message": (
                    "Unable to generate AI interview questions."
                ),
            },
        ) from exc


# ==========================================
# 5. HYBRID INTERVIEW ANSWER EVALUATION
# ==========================================

@router.post("/evaluate")
def evaluate_answer(
    request: InterviewEvaluationRequest,
):

    # Validate empty or whitespace-only input.

    if (
        not request.question.strip()
        or not request.answer.strip()
        or not request.role.strip()
        or not request.interview_type.strip()
    ):

        raise HTTPException(
            status_code=422,
            detail={
                "error_code": "INVALID_INPUT",
                "message": (
                    "Question, answer, role and "
                    "interview type are required."
                ),
            },
        )

    ai_error = None

    # ======================================
    # PRIMARY: GEMINI AND GROQ AI
    # ======================================

    try:

        logger.info(
            "Starting multi-provider AI evaluation."
        )

        result = evaluate_answer_with_ai(
            question=request.question,
            answer=request.answer,
            role=request.role,
            interview_type=request.interview_type,
        )

        if not isinstance(result, dict):

            raise InterviewAIError(
                "Invalid AI evaluation response.",
                "INVALID_RESPONSE",
                503,
            )

        source = result.get(
            "evaluation_source",
            result.get("source", "unknown"),
        )

        if source not in ("gemini", "groq"):

            raise InterviewAIError(
                "Unknown AI evaluation provider.",
                "INVALID_RESPONSE",
                503,
            )

        fallback_reason = result.get(
            "fallback_reason",
            "",
        )

        result = normalize_evaluation(
            result=result,
            request=request,
            source=source,
        )

        provider_name = get_provider_name(
            source
        )

        logger.info(
            "Interview evaluation successful using %s.",
            provider_name,
        )

        return {
            "message": (
                f"Interview answer evaluated "
                f"successfully using {provider_name}"
            ),

            "source": source,

            "provider_name": provider_name,

            "fallback_reason": fallback_reason,

            "evaluation": result,
        }

    except InterviewAIError as exc:

        ai_error = exc

        logger.warning(
            "AI evaluation failed: %s. "
            "Switching to rule-based evaluation.",
            exc.code,
        )

    except Exception as exc:

        logger.error(
            "Unexpected AI evaluation error: %s",
            type(exc).__name__,
        )

        ai_error = InterviewAIError(
            "AI evaluation is temporarily unavailable.",
            "AI_EVALUATION_FAILED",
            503,
        )

    # ======================================
    # FALLBACK: LOCAL RULE-BASED EVALUATION
    # ======================================

    try:

        logger.info(
            "Starting rule-based fallback evaluation."
        )

        result = evaluate_interview_answer(
            question=request.question,
            answer=request.answer,
            role=request.role,
            interview_type=request.interview_type,
        )

        if not isinstance(result, dict):

            raise ValueError(
                "Evaluator returned an invalid result."
            )

        improvements = result.get(
            "improvements",
            [],
        )

        if isinstance(improvements, str):

            improvements = [improvements]

        if not isinstance(improvements, list):

            improvements = []

        unsupported = (
            result.get("supported") is False

            or any(
                "not supported" in str(item).lower()
                or "unsupported" in str(item).lower()
                for item in improvements
            )
        )

        # Compatibility with older local evaluators.

        if "supported" not in result:

            if (
                result.get("score", 0) == 0
                and not result.get("matched_concepts")
            ):

                unsupported = True

        # Do not provide unreliable scores for
        # unsupported interview questions.

        if unsupported:

            raise HTTPException(
                status_code=503,
                detail={
                    "error_code": ai_error.code,

                    "message": (
                        "Both AI providers are unavailable "
                        "and this answer cannot be reliably "
                        "evaluated by the local evaluator. "
                        "Please try again later."
                    ),
                },
            )

        result = normalize_evaluation(
            result=result,
            request=request,
            source="rule_based",
        )

        logger.info(
            "Rule-based fallback evaluation successful."
        )

        return {
            "message": (
                "Interview answer evaluated using "
                "rule-based fallback"
            ),

            "source": "rule_based",

            "provider_name": (
                "Rule-based Evaluation"
            ),

            "fallback_reason": ai_error.code,

            "evaluation": result,
        }

    except HTTPException:

        raise

    except Exception as exc:

        logger.error(
            "Rule-based evaluation failed: %s",
            type(exc).__name__,
        )

        raise HTTPException(
            status_code=503,
            detail={
                "error_code": "EVALUATION_FAILED",

                "message": (
                    "Gemini, Groq and rule-based evaluation "
                    "are currently unavailable."
                ),
            },
        ) from exc



# ==========================================
# 6. DETAILED INTERVIEW HISTORY
# ==========================================

from datetime import datetime, timezone
from typing import Literal
from uuid import UUID

from bson import ObjectId
from fastapi import Depends
from pymongo.errors import PyMongoError

from backend.app.database import db
from backend.app.routes.auth import get_current_user


history_collection = db["interview_history"]


class InterviewHistoryQuestion(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    answer: str = Field(min_length=1, max_length=10000)

    score: float = Field(ge=0, le=10)
    technical_accuracy: float = Field(ge=0, le=10)
    completeness: float = Field(ge=0, le=10)
    communication: float = Field(ge=0, le=10)

    strengths: list[str] = Field(default_factory=list, max_length=100)
    improvements: list[str] = Field(default_factory=list, max_length=100)
    matched_concepts: list[str] = Field(default_factory=list, max_length=100)

    suggested_answer: str = Field(default="", max_length=20000)
    follow_up_question: str = Field(default="", max_length=4000)

    evaluation_source: Literal[
        "gemini", "groq", "rule_based"
    ]


class InterviewHistoryRequest(BaseModel):
    session_id: UUID

    role: str = Field(min_length=1, max_length=100)
    interview_type: str = Field(min_length=1, max_length=50)

    difficulty: Literal["Easy", "Medium", "Hard"]

    question_source: Literal[
        "gemini", "groq", "practice"
    ]

    total_questions: int = Field(ge=1, le=10)

    questions: list[InterviewHistoryQuestion] = Field(
        min_length=1,
        max_length=10,
    )


def serialize_history(document):
    result = document.copy()
    result["id"] = str(result.pop("_id"))
    result.pop("user_id", None)
    return result


@router.post("/history")
def save_interview_history(
    request: InterviewHistoryRequest,
    user=Depends(get_current_user),
):
    if len(request.questions) != request.total_questions:
        raise HTTPException(
            status_code=422,
            detail="Complete all questions before saving.",
        )

    record = request.model_dump(mode="json")

    record["user_id"] = user["_id"]

    record["overall_score"] = round(
        sum(item.score for item in request.questions)
        / len(request.questions),
        1,
    )

    record["created_at"] = datetime.now(timezone.utc)

    try:
        result = history_collection.update_one(
            {
                "user_id": user["_id"],
                "session_id": str(request.session_id),
            },
            {"$setOnInsert": record},
            upsert=True,
        )

        document = history_collection.find_one({
            "user_id": user["_id"],
            "session_id": str(request.session_id),
        })

        return {
            "message": "Interview history saved successfully",
            "created": result.upserted_id is not None,
            "interview": serialize_history(document),
        }

    except PyMongoError as exc:
        raise HTTPException(
            status_code=503,
            detail="Unable to save interview history.",
        ) from exc


@router.get("/history")
def get_interview_history(
    user=Depends(get_current_user),
):
    try:
        documents = list(
            history_collection.find(
                {"user_id": user["_id"]},
                {"questions": 0},
            )
            .sort("created_at", -1)
            .limit(50)
        )

        return {
            "total": len(documents),
            "interviews": [
                serialize_history(item)
                for item in documents
            ],
        }

    except PyMongoError as exc:
        raise HTTPException(
            status_code=503,
            detail="Unable to load interview history.",
        ) from exc


@router.get("/history/{interview_id}")
def get_interview_report(
    interview_id: str,
    user=Depends(get_current_user),
):
    if not ObjectId.is_valid(interview_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid interview ID.",
        )

    try:
        document = history_collection.find_one({
            "_id": ObjectId(interview_id),
            "user_id": user["_id"],
        })

        if not document:
            raise HTTPException(
                status_code=404,
                detail="Interview report not found.",
            )

        return serialize_history(document)

    except PyMongoError as exc:
        raise HTTPException(
            status_code=503,
            detail="Unable to load interview report.",
        ) from exc


@router.delete("/history/{interview_id}")
def delete_interview_history(
    interview_id: str,
    user=Depends(get_current_user),
):
    if not ObjectId.is_valid(interview_id):
        raise HTTPException(
            status_code=400,
            detail="Invalid interview ID.",
        )

    try:
        result = history_collection.delete_one({
            "_id": ObjectId(interview_id),
            "user_id": user["_id"],
        })

        if result.deleted_count == 0:
            raise HTTPException(
                status_code=404,
                detail="Interview report not found.",
            )

        return {
            "message": "Interview history deleted successfully"
        }

    except PyMongoError as exc:
        raise HTTPException(
            status_code=503,
            detail="Unable to delete interview history.",
        ) from exc
