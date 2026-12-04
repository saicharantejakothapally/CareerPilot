
from backend.app.services.job_matcher import (
    extract_skills,
    calculate_job_match,
    extract_job_requirements,
)


# =====================================================
# CAREERPILOT - SKILL GAP ANALYZER
# =====================================================

SKILL_CATEGORIES = {
    "Programming Languages": [
        "python", "java", "c++", "c",
        "javascript", "typescript",
    ],
    "Web Development": [
        "html", "css", "react", "angular",
        "node.js", "fastapi", "flask",
        "django", "bootstrap", "rest api",
        "streamlit",
    ],
    "Data Science and Machine Learning": [
        "machine learning", "deep learning",
        "scikit-learn", "pandas", "numpy",
        "matplotlib", "tensorflow", "pytorch",
        "opencv", "data analysis",
        "data preprocessing", "classification",
        "regression", "computer vision", "nlp",
        "prompt engineering", "llm",
    ],
    "Databases": [
        "sql", "mysql", "postgresql",
        "mongodb", "sqlite",
    ],
    "Tools and Cloud": [
        "git", "github", "docker",
        "kubernetes", "linux", "aws",
        "azure", "gcp", "ec2", "s3",
        "power bi", "tableau", "excel",
    ],
}


SKILL_RECOMMENDATIONS = {
    "python": (
        "Practice Python functions, OOP, "
        "and build a practical application."
    ),
    "fastapi": (
        "Learn FastAPI routing, Pydantic validation, "
        "and REST API development."
    ),
    "flask": (
        "Learn Flask routing, JSON responses, "
        "and API development."
    ),
    "docker": (
        "Learn Docker images, containers, Dockerfiles, "
        "and containerize a Python application."
    ),
    "rest api": (
        "Study HTTP methods, status codes, JSON, "
        "authentication, and CRUD API endpoints."
    ),
    "sql": (
        "Practice SQL joins, grouping, subqueries, "
        "and database operations."
    ),
    "react": (
        "Practice React components, hooks, state, "
        "and backend API integration."
    ),
    "mongodb": (
        "Practice MongoDB CRUD operations, indexing, "
        "and application integration."
    ),
    "aws": (
        "Learn AWS EC2, S3, IAM, "
        "and basic cloud deployment."
    ),
    "machine learning": (
        "Practice preprocessing, model training, "
        "evaluation, and classification projects."
    ),
    "pytorch": (
        "Learn PyTorch tensors, neural networks, "
        "training loops, and model evaluation."
    ),
    "opencv": (
        "Practice image processing and computer "
        "vision projects using OpenCV."
    ),
    "git": (
        "Practice commits, branches, merges, "
        "and collaborative Git workflows."
    ),
}


# =====================================================
# 1. CATEGORY AND RECOMMENDATIONS
# =====================================================

def get_skill_category(skill):
    for category, skills in SKILL_CATEGORIES.items():
        if skill in skills:
            return category

    return "Technical Skills"


def get_skill_recommendation(skill):
    return SKILL_RECOMMENDATIONS.get(
        skill,
        (
            f"Learn {skill}, practice its fundamentals, "
            f"and build a project demonstrating it."
        ),
    )


def get_requirement_category(skills):
    categories = {
        get_skill_category(skill)
        for skill in skills
    }

    if len(categories) == 1:
        return next(iter(categories))

    return "Multiple Technical Categories"


def get_requirement_recommendation(skills):
    if len(skills) == 1:
        return get_skill_recommendation(skills[0])

    options = " or ".join(skills)

    return (
        f"The job accepts alternatives: {options}. "
        f"You only need to satisfy one option. "
        f"One possible learning path: "
        f"{get_skill_recommendation(skills[0])}"
    )


# =====================================================
# 2. PRIORITY
# =====================================================

def determine_requirement_priority(requirement):
    if requirement["preferred"]:
        return "Medium"

    return "High"


def determine_skill_priority(skill, job_description):
    requirements = extract_job_requirements(
        job_description
    )

    for requirement in requirements:
        if skill in requirement["skills"]:
            return determine_requirement_priority(
                requirement
            )

    return "Medium"


# =====================================================
# 3. SKILL GAP ANALYSIS
# =====================================================

def analyze_skill_gap(
    resume_text,
    job_description
):
    if not isinstance(resume_text, str) or not resume_text.strip():
        raise ValueError("Resume text is empty.")

    if not isinstance(job_description, str) or not job_description.strip():
        raise ValueError("Job description is empty.")

    resume_skills = extract_skills(resume_text)
    resume_skill_set = set(resume_skills)

    job_match = calculate_job_match(
        resume_text,
        job_description
    )

    requirements = extract_job_requirements(
        job_description
    )

    required_skills = job_match["job_skills"]
    matched_skills = job_match["matched_skills"]
    missing_skills = job_match["missing_skills"]
    match_percentage = job_match["match_percentage"]

    skill_gaps = []
    seen_missing = set()

    for requirement in requirements:
        skills = requirement["skills"]

        # One matched alternative satisfies the group.
        if any(
            skill in resume_skill_set
            for skill in skills
        ):
            continue

        label = " or ".join(skills)

        if label in seen_missing:
            continue

        seen_missing.add(label)

        skill_gaps.append({
            "skill": label,
            "category": get_requirement_category(skills),
            "priority": determine_requirement_priority(
                requirement
            ),
            "recommendation": get_requirement_recommendation(
                skills
            ),
        })

    priority_order = {
        "High": 0,
        "Medium": 1,
        "Low": 2,
    }

    skill_gaps.sort(
        key=lambda gap: (
            priority_order.get(gap["priority"], 3),
            gap["skill"]
        )
    )

    recommendations = [
        gap["recommendation"]
        for gap in skill_gaps
    ]

    high_priority_skills = [
        gap["skill"]
        for gap in skill_gaps
        if gap["priority"] == "High"
    ]

    medium_priority_skills = [
        gap["skill"]
        for gap in skill_gaps
        if gap["priority"] == "Medium"
    ]

    if not requirements:
        overall_recommendation = (
            "No recognizable technical requirements "
            "were found in the job description."
        )

    elif high_priority_skills:
        overall_recommendation = (
            f"You have {len(high_priority_skills)} missing "
            f"required technical requirement(s). "
            f"Prioritize these skills first, then review "
            f"preferred skills and strengthen your projects."
        )

    elif medium_priority_skills:
        overall_recommendation = (
            "All recognized required technical "
            "requirements are covered. Consider "
            "learning preferred skills to strengthen "
            "your application."
        )

    else:
        overall_recommendation = (
            "All recognized technical requirements "
            "were detected in your resume. Review "
            "experience, education, and other "
            "qualifications separately."
        )

    return {
        "resume_skills": resume_skills,
        "required_skills": required_skills,
        "matched_skills": matched_skills,
        "matching_skills": matched_skills,
        "missing_skills": missing_skills,
        "skill_gaps": skill_gaps,
        "total_required_skills": len(required_skills),
        "total_matched_skills": len(matched_skills),
        "total_missing_skills": len(missing_skills),
        "high_priority_skills": high_priority_skills,
        "medium_priority_skills": medium_priority_skills,
        "match_percentage": match_percentage,
        "recommendations": recommendations,
        "overall_recommendation": overall_recommendation,
    }
