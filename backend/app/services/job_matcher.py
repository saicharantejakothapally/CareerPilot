
import re

# =====================================================
# CAREERPILOT - JOB MATCHER
# =====================================================

SKILL_ALIASES = {
    "python": ["python"],
    "java": ["java"],
    "c++": ["c++", "cpp"],
    "c": ["c language", "c programming"],
    "javascript": ["javascript", "java script", "js"],
    "typescript": ["typescript"],
    "html": ["html", "html5"],
    "css": ["css", "css3"],
    "react": ["react", "react.js", "reactjs"],
    "angular": ["angular", "angular.js"],
    "node.js": ["node.js", "nodejs", "node js"],
    "fastapi": ["fastapi", "fast api"],
    "flask": ["flask"],
    "django": ["django"],
    "bootstrap": ["bootstrap"],
    "sql": ["sql"],
    "mysql": ["mysql"],
    "postgresql": ["postgresql", "postgres"],
    "mongodb": ["mongodb", "mongo db"],
    "sqlite": ["sqlite"],
    "git": ["git"],
    "github": ["github"],
    "docker": ["docker"],
    "kubernetes": ["kubernetes", "k8s"],
    "linux": ["linux"],
    "aws": ["aws", "amazon web services"],
    "azure": ["azure", "microsoft azure"],
    "gcp": ["gcp", "google cloud platform"],
    "ec2": ["ec2", "aws ec2", "amazon ec2"],
    "s3": ["s3", "aws s3", "amazon s3"],
    "rest api": [
        "rest api", "rest apis",
        "restful api", "restful apis",
        "rest-api", "restful-api",
        "restful services",
    ],
    "machine learning": ["machine learning"],
    "deep learning": ["deep learning"],
    "scikit-learn": ["scikit-learn", "sklearn"],
    "pandas": ["pandas"],
    "numpy": ["numpy"],
    "matplotlib": ["matplotlib"],
    "tensorflow": ["tensorflow"],
    "pytorch": ["pytorch"],
    "opencv": ["opencv", "open cv", "cv2"],
    "data analysis": ["data analysis", "data analytics"],
    "data preprocessing": [
        "data preprocessing", "data pre-processing",
        "data cleaning",
    ],
    "classification": ["classification"],
    "regression": ["regression"],
    "computer vision": ["computer vision"],
    "nlp": ["nlp", "natural language processing"],
    "prompt engineering": ["prompt engineering"],
    "llm": [
        "llm", "llms", "large language model",
        "large language models",
    ],
    "power bi": ["power bi", "powerbi"],
    "tableau": ["tableau"],
    "excel": ["excel", "microsoft excel"],
    "streamlit": ["streamlit"],
}

REQUIRED_HEADINGS = [
    "required skills",
    "required qualifications",
    "technical requirements",
    "minimum qualifications",
    "mandatory skills",
    "essential skills",
    "must-have skills",
    "must have",
    "requirements",
]

PREFERRED_HEADINGS = [
    "preferred skills",
    "preferred qualifications",
    "nice-to-have skills",
    "nice to have",
    "good to have",
    "optional skills",
    "bonus skills",
    "desired skills",
]

PREFERRED_WORDS = [
    "preferred",
    "nice to have",
    "nice-to-have",
    "good to have",
    "optional",
    "desirable",
    "would be a plus",
    "is a plus",
]

REQUIRED_WORDS = [
    "required",
    "mandatory",
    "must have",
    "must-have",
    "essential",
]


# =====================================================
# 1. NORMALIZE TEXT
# =====================================================

def normalize_text(text):
    if not isinstance(text, str):
        return ""

    text = text.lower()
    text = text.replace("\u00a0", " ")
    text = re.sub(r"\s+", " ", text)

    return text.strip()


def contains_skill(text, skill_variant):
    text = normalize_text(text)
    variant = normalize_text(skill_variant)

    if not variant:
        return False

    pattern = (
        r"(?<![a-zA-Z0-9])"
        + re.escape(variant)
        + r"(?![a-zA-Z0-9])"
    )

    return bool(re.search(pattern, text))


# =====================================================
# 2. EXTRACT SKILLS
# =====================================================

def extract_skills(text):
    detected = []

    for skill, aliases in SKILL_ALIASES.items():
        if any(
            contains_skill(text, alias)
            for alias in aliases
        ):
            detected.append(skill)

    return detected


def extract_job_skills(job_description):
    return extract_skills(job_description)


def extract_resume_skills(resume_text):
    return extract_skills(resume_text)


# =====================================================
# 3. FIND SKILL POSITIONS
# =====================================================

def find_skill_mentions(text):
    text = normalize_text(text)
    candidates = []

    for skill, aliases in SKILL_ALIASES.items():
        for alias in aliases:
            pattern = (
                r"(?<![a-zA-Z0-9])"
                + re.escape(normalize_text(alias))
                + r"(?![a-zA-Z0-9])"
            )

            for match in re.finditer(pattern, text):
                candidates.append(
                    (match.start(), match.end(), skill)
                )

    # Prefer longer matches where aliases overlap.
    candidates.sort(
        key=lambda item: (
            -(item[1] - item[0]),
            item[0]
        )
    )

    selected = []

    for candidate in candidates:
        start, end, _ = candidate

        overlap = any(
            start < old_end and end > old_start
            for old_start, old_end, _ in selected
        )

        if not overlap:
            selected.append(candidate)

    selected.sort(key=lambda item: item[0])

    return selected


# =====================================================
# 4. DETECT HEADINGS
# =====================================================

def clean_heading(text):
    text = normalize_text(text)

    text = re.sub(
        r"^[#*\-•\s]+",
        "",
        text
    )

    return text.strip(" :")


def get_heading_type(text):
    heading = clean_heading(text)

    if heading in REQUIRED_HEADINGS:
        return "required"

    if heading in PREFERRED_HEADINGS:
        return "preferred"

    return None


def split_job_sections(job_description):
    """
    Normalize job descriptions into requirement lines.

    Supports:
    Required Skills:
    Python
    SQL

    Also supports:
    Required Skills: Python, SQL
    Preferred Skills: AWS, React

    It does not fully understand arbitrary natural
    language or every possible job-description format.
    """

    text = str(job_description or "")

    # Convert literal escaped newlines into line breaks.
    text = text.replace("\\r\\n", "\n")
    text = text.replace("\\n", "\n")

    # Insert a line break before known headings,
    # including when pasted inline.
    headings = (
        REQUIRED_HEADINGS + PREFERRED_HEADINGS
    )

    for heading in sorted(
        headings,
        key=len,
        reverse=True
    ):
        pattern = (
            r"(?<![a-zA-Z])"
            + re.escape(heading)
            + r"\s*:"
        )

        text = re.sub(
            pattern,
            lambda match: "\n" + match.group(0),
            text,
            flags=re.IGNORECASE,
        )

    return [
        line.strip()
        for line in text.splitlines()
        if line.strip()
    ]


# =====================================================
# 5. EXTRACT JOB REQUIREMENTS
# =====================================================

def extract_job_requirements(job_description):
    requirements = []
    current_section = "required"

    lines = split_job_sections(job_description)

    for raw_line in lines:
        line = normalize_text(raw_line)

        heading_type = get_heading_type(line)

        if heading_type:
            current_section = heading_type
            continue

        content = line

        # Handle headings with content on the same line.
        colon_match = re.match(
            r"^([^:]{1,60}):\s*(.*)$",
            line
        )

        if colon_match:
            prefix = colon_match.group(1)
            remainder = colon_match.group(2)

            detected_heading = get_heading_type(prefix)

            if detected_heading:
                current_section = detected_heading
                content = remainder

        if not content:
            continue

        preferred = current_section == "preferred"

        # Explicit wording can override section context.
        if any(
            contains_skill(content, word)
            for word in REQUIRED_WORDS
        ):
            preferred = False

        elif any(
            contains_skill(content, word)
            for word in PREFERRED_WORDS
        ):
            preferred = True

        mentions = find_skill_mentions(content)

        if not mentions:
            continue

        groups = []
        current_group = [mentions[0]]

        for previous, following in zip(
            mentions,
            mentions[1:]
        ):
            connector = normalize_text(
                content[previous[1]:following[0]]
            )

            if connector in {
                "or", "/", "and/or", "and / or"
            }:
                current_group.append(following)
            else:
                groups.append(current_group)
                current_group = [following]

        groups.append(current_group)

        for group in groups:
            skills = list(dict.fromkeys(
                item[2] for item in group
            ))

            requirements.append({
                "skills": skills,
                "preferred": preferred,
                "alternative": len(skills) > 1,
            })

    # Merge repeated requirements.
    merged = {}

    for requirement in requirements:
        key = tuple(sorted(requirement["skills"]))

        if key not in merged:
            merged[key] = requirement.copy()
        else:
            merged[key]["preferred"] = (
                merged[key]["preferred"]
                and requirement["preferred"]
            )

    return list(merged.values())


# =====================================================
# 6. MATCH LEVEL
# =====================================================

def determine_match_level(percentage):
    if percentage >= 90:
        return "Excellent Match"

    if percentage >= 75:
        return "Strong Match"

    if percentage >= 60:
        return "Good Match"

    if percentage >= 40:
        return "Moderate Match"

    return "Low Match"


# =====================================================
# 7. CALCULATE JOB MATCH
# =====================================================

def calculate_job_match(
    resume_text,
    job_description
):
    resume_skills = extract_resume_skills(
        resume_text
    )

    requirements = extract_job_requirements(
        job_description
    )

    if not requirements:
        return {
            "match_percentage": 0,
            "match_level": "Unable to Determine",
            "job_skills": [],
            "matched_skills": [],
            "missing_skills": [],
            "recommendations": [
                "No recognizable technical requirements "
                "were found in the job description."
            ],
        }

    resume_skill_set = set(resume_skills)

    job_skills = list(dict.fromkeys(
        skill
        for requirement in requirements
        for skill in requirement["skills"]
    ))

    matched_skills = []
    missing_skills = []
    missing_required = []
    missing_preferred = []

    total_weight = 0.0
    earned_weight = 0.0

    for requirement in requirements:
        skills = requirement["skills"]

        weight = (
            0.5 if requirement["preferred"] else 1.0
        )

        total_weight += weight

        available = [
            skill
            for skill in skills
            if skill in resume_skill_set
        ]

        if available:
            earned_weight += weight
            matched_skills.extend(available)

        else:
            label = " or ".join(skills)

            missing_skills.append(label)

            if requirement["preferred"]:
                missing_preferred.append(label)
            else:
                missing_required.append(label)

    matched_skills = list(dict.fromkeys(
        matched_skills
    ))

    missing_skills = list(dict.fromkeys(
        missing_skills
    ))

    missing_required = list(dict.fromkeys(
        missing_required
    ))

    missing_preferred = list(dict.fromkeys(
        missing_preferred
    ))

    match_percentage = round(
        earned_weight / total_weight * 100
    ) if total_weight else 0

    match_percentage = max(
        0,
        min(match_percentage, 100)
    )

    recommendations = []

    if matched_skills:
        recommendations.append(
            "Your resume mentions these relevant skills: "
            + ", ".join(matched_skills) + "."
        )

    if missing_required:
        recommendations.append(
            "Required skills not detected: "
            + ", ".join(missing_required) + "."
        )

        recommendations.append(
            "Prioritize missing required skills before "
            "optional technologies."
        )

    if missing_preferred:
        recommendations.append(
            "Preferred skills not detected: "
            + ", ".join(missing_preferred) + "."
        )

    if match_percentage >= 90:
        recommendations.append(
            "Your resume covers nearly all recognized "
            "technical requirements."
        )
    elif match_percentage >= 75:
        recommendations.append(
            "Your resume covers most recognized technical "
            "requirements. Focus on remaining gaps."
        )
    elif match_percentage >= 60:
        recommendations.append(
            "Your resume covers several technical "
            "requirements. Strengthen missing skills."
        )
    elif match_percentage >= 40:
        recommendations.append(
            "Your resume has moderate technical skill "
            "coverage. Prioritize essential gaps."
        )
    else:
        recommendations.append(
            "Your resume has limited technical skill "
            "coverage for this job description."
        )

    if not missing_skills:
        recommendations.append(
            "All recognized technical requirements "
            "were detected. This does not guarantee "
            "qualification for the role."
        )

    return {
        "match_percentage": match_percentage,
        "match_level": determine_match_level(
            match_percentage
        ),
        "job_skills": job_skills,
        "matched_skills": matched_skills,
        "missing_skills": missing_skills,
        "recommendations": recommendations,
    }
