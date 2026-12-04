
import os
import re
import tempfile
import traceback

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, Depends

from backend.app.routes.auth import get_current_user
from pypdf import PdfReader

from backend.app.services.resume_parser import extract_text_from_pdf
from backend.app.services.ats_scorer import calculate_ats_score
from backend.app.services.job_matcher import calculate_job_match
from backend.app.services.skill_gap import analyze_skill_gap


router = APIRouter(prefix="/resume", tags=["Resume"])


# -------------------------------------------------
# 1. TECHNICAL SKILL EXTRACTION
# -------------------------------------------------

def extract_skills(resume_text: str) -> dict:
    """
    Extract technical skills using boundary-aware matching.

    Prevents false positives such as:
    - Java being detected inside JavaScript
    - R being detected inside Regression
    - C being detected inside CSS
    """

    text = resume_text.lower()

    skill_categories = {
        "programming_languages": [
            "python",
            "java",
            "javascript",
            "typescript",
            "c++",
            "c",
            "sql",
            "r",
        ],

        "web_development": [
            "html",
            "css",
            "react",
            "node.js",
            "fastapi",
            "flask",
            "django",
            "rest api",
            "bootstrap",
        ],

        "data_science": [
            "pandas",
            "numpy",
            "matplotlib",
            "scikit-learn",
            "machine learning",
            "data analysis",
            "data preprocessing",
            "regression",
            "classification",
        ],

        "databases": [
            "mongodb",
            "mysql",
            "postgresql",
            "sqlite",
        ],

        "tools_and_platforms": [
            "git",
            "github",
            "docker",
            "linux",
            "aws",
            "azure",
        ],
    }

    detected_skills = {}

    for category, known_skills in skill_categories.items():

        matches = []

        for skill in known_skills:

            pattern = (
                r"(?<![a-zA-Z0-9])"
                + re.escape(skill)
                + r"(?![a-zA-Z0-9])"
            )

            if re.search(pattern, text):
                matches.append(skill)

        detected_skills[category] = matches

    return detected_skills


# -------------------------------------------------
# 2. PDF VALIDATION AND TEXT EXTRACTION
# -------------------------------------------------

async def read_resume_pdf(resume: UploadFile) -> str:
    """Validate an uploaded PDF and extract readable text."""

    filename = (resume.filename or "").lower()

    if not filename.endswith(".pdf"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a PDF file.",
        )

    # Read uploaded file
    content = await resume.read()

    if not content:
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is empty.",
        )

    temporary_path = None

    try:

        # Create temporary PDF file
        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=".pdf",
        ) as temporary_file:

            temporary_file.write(content)
            temporary_path = temporary_file.name

        # Validate PDF
        try:

            reader = PdfReader(temporary_path)

            if len(reader.pages) == 0:
                raise HTTPException(
                    status_code=422,
                    detail="The PDF contains no pages.",
                )

        except HTTPException:
            raise

        except Exception as exc:
            raise HTTPException(
                status_code=422,
                detail="The uploaded file is not a readable PDF.",
            ) from exc

        # Extract text
        try:

            resume_text = extract_text_from_pdf(
                temporary_path
            )

        except Exception as exc:
            raise HTTPException(
                status_code=422,
                detail=(
                    "Could not extract text from the PDF: "
                    f"{exc}"
                ),
            ) from exc

        # Check extracted text
        if not resume_text or len(resume_text.strip()) < 50:
            raise HTTPException(
                status_code=422,
                detail=(
                    "No readable text was found. "
                    "Please upload a text-based resume PDF. "
                    "Scanned PDFs may require OCR."
                ),
            )

        return resume_text

    finally:

        # Delete temporary PDF
        if temporary_path and os.path.exists(temporary_path):
            os.remove(temporary_path)


# -------------------------------------------------
# 3. RESUME UPLOAD API
# -------------------------------------------------

@router.post("/upload")
async def upload_resume(
    resume: UploadFile = File(...)
):
    """Upload a PDF and return extracted resume information."""

    resume_text = await read_resume_pdf(resume)

    skills = extract_skills(resume_text)

    return {
        "message": "Resume uploaded successfully.",
        "resume_text": resume_text,
        "characters_extracted": len(resume_text),
        "skills": skills,
    }


# -------------------------------------------------
# 4. ATS SCORE API
# -------------------------------------------------

@router.post("/ats-score")
async def ats_score(
    resume: UploadFile = File(...)
):
    """Calculate an ATS-style resume quality score."""

    resume_text = await read_resume_pdf(resume)

    skills = extract_skills(resume_text)

    try:

        result = calculate_ats_score(
            resume_text,
            skills
        )

        result["skills"] = skills

        return result

    except Exception as exc:

        print("\n========== ATS SCORING ERROR ==========")
        traceback.print_exc()
        print("=======================================\n")

        raise HTTPException(
            status_code=500,
            detail="ATS scoring failed. Check the server logs.",
        ) from exc


# -------------------------------------------------
# 5. JOB MATCHING API
# -------------------------------------------------

@router.post("/job-match")
async def job_match(
    resume: UploadFile = File(...),
    job_description: str = Form(...),
):
    """Compare a resume with a job description."""

    resume_text = await read_resume_pdf(resume)

    if not job_description.strip():
        raise HTTPException(
            status_code=400,
            detail="Please enter a job description.",
        )

    try:

        result = calculate_job_match(
            resume_text,
            job_description
        )

        return result

    except Exception as exc:

        print("\n========== JOB MATCH ERROR ==========")
        traceback.print_exc()
        print("====================================\n")

        raise HTTPException(
            status_code=500,
            detail="Job matching failed. Check the server logs.",
        ) from exc


# -------------------------------------------------
# 6. SKILL GAP ANALYSIS API
# -------------------------------------------------

@router.post("/skill-gap")
async def skill_gap(
    resume: UploadFile = File(...),
    job_description: str = Form(...),
):
    """Identify missing skills for a target job."""

    resume_text = await read_resume_pdf(resume)

    if not job_description.strip():
        raise HTTPException(
            status_code=400,
            detail="Please enter a job description.",
        )

    try:

        result = analyze_skill_gap(
            resume_text,
            job_description
        )

        return result

    except Exception as exc:

        print("\n========== SKILL GAP ERROR ==========")
        traceback.print_exc()
        print("====================================\n")

        raise HTTPException(
            status_code=500,
            detail="Skill-gap analysis failed. Check the server logs.",
        ) from exc
