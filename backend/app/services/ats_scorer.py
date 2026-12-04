
import re

# ==================================================
# CAREERPILOT - ATS RESUME SCORER
# Total maximum score: 100
# ==================================================

MAX_SCORES = {
    "contact_information": 10,
    "resume_sections": 15,
    "technical_skills": 20,
    "projects_and_experience": 20,
    "education": 10,
    "certifications": 5,
    "action_verbs": 10,
    "achievements_and_metrics": 10,
}

SECTION_ALIASES = {
    "summary": [
        "summary",
        "professional summary",
        "career summary",
        "profile",
        "professional profile",
        "career objective",
        "objective",
    ],
    "technical skills": [
        "technical skills",
        "technical skills and tools",
        "technical skills & tools",
        "skills",
        "core skills",
        "key skills",
        "skills and technologies",
        "technologies",
    ],
    "education": [
        "education",
        "educational qualifications",
        "academic qualifications",
        "academic background",
    ],
    "projects": [
        "projects",
        "academic projects",
        "personal projects",
        "technical projects",
        "project experience",
        "projects experience",
    ],
    "experience": [
        "experience",
        "work experience",
        "professional experience",
        "internship",
        "internships",
        "internship experience",
        "work history",
    ],
    "certifications": [
        "certifications",
        "certificates",
        "certifications and achievements",
        "achievements and certifications",
        "achievements & certifications",
        "certifications and awards",
        "certifications & awards",
    ],
    "languages": [
        "languages",
        "languages known",
    ],
}

SECTION_WEIGHTS = {
    "summary": 2,
    "technical skills": 3,
    "education": 2,
    "projects": 3,
    "experience": 2,
    "certifications": 2,
    "languages": 1,
}

ACTION_VERBS = [
    "built",
    "developed",
    "designed",
    "implemented",
    "created",
    "managed",
    "analyzed",
    "analysed",
    "automated",
    "optimized",
    "optimised",
    "integrated",
    "deployed",
    "improved",
    "maintained",
    "trained",
    "tested",
    "reduced",
    "increased",
    "processed",
    "evaluated",
    "configured",
    "engineered",
    "collaborated",
    "delivered",
]

TECHNOLOGIES = [
    "python",
    "java",
    "javascript",
    "typescript",
    "react",
    "node.js",
    "html",
    "css",
    "sql",
    "mongodb",
    "mysql",
    "postgresql",
    "fastapi",
    "flask",
    "django",
    "docker",
    "aws",
    "azure",
    "git",
    "github",
    "pandas",
    "numpy",
    "matplotlib",
    "scikit-learn",
    "pytorch",
    "tensorflow",
    "opencv",
    "machine learning",
    "deep learning",
    "rest api",
    "restful api",
    "cnn",
]

METRIC_PATTERN = re.compile(
    r"\b\d+(?:\.\d+)?\s*%"
    r"|\b\d[\d,]*(?:\.\d+)?\s*\+?\s*"
    r"(?:users|records|images|samples|requests|"
    r"customers|students|transactions|hours|"
    r"seconds|minutes|days|milliseconds|ms|"
    r"datasets|files|queries|models|"
    r"accuracy|precision|recall)\b",
    re.IGNORECASE,
)

EMAIL_PATTERN = re.compile(
    r"\b[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}\b"
)

PHONE_PATTERN = re.compile(
    r"(?<!\d)(?:\+?91)?[6-9]\d{9}(?!\d)"
)

# Detects concrete project implementation outcomes.
# These patterns do not verify whether a claim is true.
OUTCOME_PATTERNS = [
    (
        r"\b(?:built|developed|created|implemented|deployed)\b"
        r".{0,100}?"
        r"\b(?:application|app|website|system|platform|"
        r"dashboard|tool|api)\b"
    ),
    (
        r"\b(?:integrated|automated|optimized|improved)\b"
        r".{0,100}?"
        r"\b(?:api|workflow|process|performance|system)\b"
    ),
    (
        r"\b(?:tested|evaluated|validated)\b"
        r".{0,100}?"
        r"\b(?:application|model|system|functionality|"
        r"performance)\b"
    ),
]


# ==================================================
# TEXT NORMALIZATION
# ==================================================

def normalize(value):
    return re.sub(
        r"\s+",
        " ",
        str(value).lower().strip()
    )


def normalize_heading(value):
    value = normalize(value)
    value = re.sub(r"^[\s#*•\-|:]+", "", value)
    value = re.sub(r"[\s#*•\-|:]+$", "", value)
    value = re.sub(r"\s*[&/]\s*", " and ", value)
    return normalize(value)


def identify_section(line):
    heading = normalize_heading(line)

    if not heading or len(heading) > 65:
        return None

    for section, aliases in SECTION_ALIASES.items():
        for alias in aliases:
            if heading == normalize_heading(alias):
                return section

    return None


def split_sections(text):
    sections = {}
    current = None

    for line in text.splitlines():
        section = identify_section(line)

        if section:
            current = section
            sections.setdefault(section, [])
            continue

        if current and line.strip():
            sections[current].append(line.strip())

    return {
        name: "\n".join(lines)
        for name, lines in sections.items()
    }


def find_sections(text):
    return set(split_sections(text))


def extract_section_text(text, section_name):
    return split_sections(text).get(section_name, "")


def get_project_text(text):
    return extract_section_text(text, "projects")


def get_experience_text(text):
    return extract_section_text(text, "experience")


# ==================================================
# TECHNICAL SKILL HELPERS
# ==================================================

def contains_term(text, term):
    pattern = (
        r"(?<![a-zA-Z0-9])"
        + re.escape(str(term).lower())
        + r"(?![a-zA-Z0-9])"
    )

    return bool(re.search(pattern, text.lower()))


def collect_unique_skills(skills):
    unique = set()

    if not isinstance(skills, dict):
        return unique

    for category in skills.values():
        if isinstance(category, (list, tuple, set)):
            for skill in category:
                if isinstance(skill, str) and skill.strip():
                    unique.add(normalize(skill))

    return unique


def detect_technologies(text):
    return sorted({
        tech
        for tech in TECHNOLOGIES
        if contains_term(text, tech)
    })


def detect_action_verbs(text):
    return sorted({
        verb
        for verb in ACTION_VERBS
        if contains_term(text, verb)
    })


def detect_metrics(text):
    return list(dict.fromkeys(
        match.group(0).strip()
        for match in METRIC_PATTERN.finditer(text)
    ))


def detect_project_outcomes(text):
    # Analyze each sentence independently to avoid
    # combining unrelated statements into one outcome.
    sentences = re.split(r"(?<=[.!?])\s+|\n+", text)

    matches = []

    for sentence in sentences:
        cleaned = sentence.strip()

        if not cleaned:
            continue

        for pattern in OUTCOME_PATTERNS:
            if re.search(pattern, cleaned, re.IGNORECASE):
                matches.append(cleaned)
                break

    return matches


# ==================================================
# ATS SCORE CALCULATION
# ==================================================

def calculate_ats_score(text: str, skills: dict) -> dict:

    if not isinstance(text, str):
        text = ""

    sections = split_sections(text)
    found_sections = set(sections)

    project_text = sections.get("projects", "")
    experience_text = sections.get("experience", "")
    education_text = sections.get("education", "")
    certification_text = sections.get("certifications", "")

    evidence_text = "\n".join(
        part
        for part in [project_text, experience_text]
        if part
    )

    # ----------------------------------------------
    # 1. CONTACT INFORMATION: 10
    # ----------------------------------------------

    email_found = bool(EMAIL_PATTERN.search(text))

    phone_text = re.sub(
        r"(?<=\d)[\s()-]+(?=\d)",
        "",
        text
    )

    phone_found = bool(
        PHONE_PATTERN.search(phone_text)
    )

    contact_score = (
        5 * int(email_found)
        + 5 * int(phone_found)
    )

    # ----------------------------------------------
    # 2. RESUME SECTIONS: 15
    # ----------------------------------------------

    section_score = sum(
        points
        for section, points in SECTION_WEIGHTS.items()
        if section in found_sections
    )

    # ----------------------------------------------
    # 3. TECHNICAL SKILLS: 20
    # ----------------------------------------------

    unique_skills = collect_unique_skills(skills)

    detected_skills = set(
        detect_technologies(text)
    )

    verified_skills = {
        skill
        for skill in unique_skills
        if contains_term(text, skill)
    }

    all_skills = verified_skills | detected_skills

    applied_skills = {
        skill
        for skill in all_skills
        if contains_term(evidence_text, skill)
    }

    skill_score = (
        4 * int("technical skills" in found_sections)
        + min(len(all_skills), 8)
        + min(len(applied_skills) * 2, 8)
    )

    skill_score = min(skill_score, 20)

    # ----------------------------------------------
    # 4. PROJECTS AND EXPERIENCE: 20
    # ----------------------------------------------

    has_projects = bool(project_text.strip())
    has_experience = bool(experience_text.strip())

    project_score = 0

    if has_projects:
        project_score += 5

    if has_experience:
        project_score += 3

    project_technologies = detect_technologies(
        evidence_text
    )

    project_verbs = detect_action_verbs(
        evidence_text
    )

    project_metrics = detect_metrics(
        evidence_text
    )

    project_score += min(
        len(project_technologies), 5
    )

    project_score += min(
        len(project_verbs), 4
    )

    if re.search(
        r"\b(application|website|system|model|"
        r"database|dashboard|pipeline|platform|"
        r"classifier|service|tool|api)\b",
        evidence_text,
        re.IGNORECASE,
    ):
        project_score += 2

    if project_metrics:
        project_score += 1

    project_score = min(project_score, 20)

    # ----------------------------------------------
    # 5. EDUCATION: 10
    # ----------------------------------------------

    education_score = 0

    if "education" in found_sections:
        education_score += 3

    if re.search(
        r"\b(bachelor|b\.?\s?tech|b\.?\s?e\.?|"
        r"bsc|bca|master|mca|degree)\b",
        education_text,
        re.IGNORECASE,
    ):
        education_score += 3

    if re.search(
        r"\b(university|college|institute)\b",
        education_text,
        re.IGNORECASE,
    ):
        education_score += 2

    if re.search(
        r"\b(cgpa|gpa|graduation|graduated|"
        r"expected graduation|20\d{2})\b",
        education_text,
        re.IGNORECASE,
    ):
        education_score += 2

    education_score = min(education_score, 10)

    # ----------------------------------------------
    # 6. CERTIFICATIONS: 5
    # ----------------------------------------------

    certification_score = 0

    if "certifications" in found_sections:
        certification_score += 2

    credential_terms = [
        "academy",
        "badge",
        "certification",
        "certified",
        "certificate",
        "job simulation",
    ]

    credential_matches = sum(
        contains_term(certification_text, term)
        for term in credential_terms
    )

    certification_score += min(
        credential_matches, 3
    )

    certification_score = min(
        certification_score, 5
    )

    # ----------------------------------------------
    # 7. ACTION VERBS: 10
    # ----------------------------------------------

    detected_action_verbs = detect_action_verbs(
        evidence_text
    )

    action_score = min(
        len(detected_action_verbs) * 2,
        10
    )

    # ----------------------------------------------
    # 8. ACHIEVEMENTS AND PROJECT OUTCOMES: 10
    # ----------------------------------------------

    detected_metrics = detect_metrics(
        evidence_text
    )

    detected_outcomes = detect_project_outcomes(
        evidence_text
    )

    # Measurable results receive up to 8 points.
    metric_points = min(
        len(detected_metrics) * 4,
        8
    )

    # Concrete project outcomes receive up to 4 points.
    outcome_points = min(
        len(detected_outcomes) * 2,
        4
    )

    achievement_score = min(
        metric_points + outcome_points,
        10
    )

    # ----------------------------------------------
    # 9. FINAL BREAKDOWN
    # ----------------------------------------------

    breakdown = {
        "contact_information": int(contact_score),
        "resume_sections": int(section_score),
        "technical_skills": int(skill_score),
        "projects_and_experience": int(project_score),
        "education": int(education_score),
        "certifications": int(certification_score),
        "action_verbs": int(action_score),
        "achievements_and_metrics": int(achievement_score),
    }

    total_score = min(
        max(sum(breakdown.values()), 0),
        100
    )

    # ----------------------------------------------
    # 10. SCORE RATING
    # ----------------------------------------------

    if total_score >= 85:
        rating = "Excellent"
    elif total_score >= 70:
        rating = "Very Good"
    elif total_score >= 55:
        rating = "Good"
    elif total_score >= 40:
        rating = "Average"
    else:
        rating = "Needs Improvement"

    # ----------------------------------------------
    # 11. STRENGTHS AND SUGGESTIONS
    # ----------------------------------------------

    strengths = []
    suggestions = []

    if contact_score == 10:
        strengths.append(
            "Email and phone number detected."
        )
    else:
        suggestions.append(
            "Include a valid email address and phone number."
        )

    if section_score >= 10:
        strengths.append(
            "Important resume sections are clearly identified."
        )

    essential_sections = [
        "technical skills",
        "education",
        "projects",
    ]

    missing_essential = [
        section.title()
        for section in essential_sections
        if section not in found_sections
    ]

    if missing_essential:
        suggestions.append(
            "Add or clearly label these sections where applicable: "
            + ", ".join(missing_essential) + "."
        )

    if skill_score >= 15:
        strengths.append(
            "Technical skills have supporting project or work evidence."
        )

    if len(all_skills) < 5:
        suggestions.append(
            "List technical skills you genuinely know."
        )
    elif len(applied_skills) < 2:
        suggestions.append(
            "Show how you applied technical skills in projects."
        )

    if project_score >= 15:
        strengths.append(
            "Project or experience descriptions contain implementation details."
        )
    elif not has_projects and not has_experience:
        suggestions.append(
            "Add relevant academic, personal, or internship projects."
        )
    else:
        suggestions.append(
            "Explain your contributions, technologies, and outcomes."
        )

    if education_score >= 8:
        strengths.append(
            "Education information is clearly documented."
        )
    elif education_score < 6:
        suggestions.append(
            "Include your degree, institution, and graduation details."
        )

    if certification_score >= 3:
        strengths.append(
            "Learning credentials are documented."
        )

    if action_score < 6 and evidence_text:
        suggestions.append(
            "Use action verbs such as developed, implemented, or tested."
        )

    if detected_metrics:
        strengths.append(
            "Measurable project or work results detected."
        )
    elif detected_outcomes:
        strengths.append(
            "Concrete project implementation outcomes detected."
        )
        suggestions.append(
            "Add verified numerical results where available, "
            "such as accuracy, dataset size, or performance improvements."
        )
    elif evidence_text:
        suggestions.append(
            "Strengthen project descriptions with verified "
            "outcomes, testing results, or measurable achievements."
        )

    if "summary" not in found_sections:
        suggestions.append(
            "Consider adding a concise professional summary."
        )

    # ----------------------------------------------
    # 12. RETURN RESPONSE
    # ----------------------------------------------

    return {
        "ats_score": int(total_score),
        "rating": rating,
        "breakdown": breakdown,
        "strengths": strengths,
        "suggestions": suggestions,
        "detected_action_verbs": detected_action_verbs,
        "detected_metrics": detected_metrics,
    }
