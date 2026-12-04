
import re


# =====================================================
# 1. QUESTION-SPECIFIC TECHNICAL RUBRICS
# =====================================================

QUESTION_RUBRICS = {
    "list and tuple": {
        "concepts": {
            "list": ["list", "lists"],
            "tuple": ["tuple", "tuples"],
            "mutable": ["mutable", "can change", "can be changed"],
            "immutable": [
                "immutable", "cannot change",
                "cannot be changed", "can't change"
            ],
            "syntax": [
                "square brackets", "parentheses",
                "parenthesis", "brackets"
            ],
            "use_case": [
                "fixed data", "when to use", "use case",
                "modification", "changeable"
            ],
        },
        "example_required": False,
    },

    "decorators": {
        "concepts": {
            "decorator": ["decorator", "decorators"],
            "function": ["function", "functions"],
            "wrapper": ["wrapper", "wrapped", "wrap"],
            "modify_behavior": [
                "modify behavior", "extend behavior",
                "add behavior", "change behavior"
            ],
            "without_changing_original": [
                "without modifying", "without changing",
                "original function", "original code"
            ],
            "use_cases": [
                "logging", "authentication",
                "authorization", "caching", "validation"
            ],
        },
        "example_required": False,
    },

    "sql join": {
        "concepts": {
            "join": ["join", "joins"],
            "inner": ["inner join"],
            "left": ["left join"],
            "right": ["right join"],
            "full": ["full join", "full outer join"],
            "matching": [
                "matching rows", "matching records",
                "matched rows", "common records"
            ],
        },
        "example_required": True,
    },

    "rest api": {
        "concepts": {
            "rest": [
                "rest", "restful",
                "representational state transfer"
            ],
            "api": [
                "api", "apis",
                "application programming interface"
            ],
            "http": ["http", "https"],
            "endpoint": ["endpoint", "endpoints"],
            "methods": [
                "get", "post", "put", "patch", "delete"
            ],
            "request_response": [
                "request", "response"
            ],
            "json": ["json"],
            "client_server": ["client", "server"],
        },
        "example_required": True,
    },

    "mongodb": {
        "concepts": {
            "mongodb": ["mongodb", "mongo db"],
            "nosql": ["nosql", "non-relational"],
            "document": ["document", "documents"],
            "collection": ["collection", "collections"],
            "relational": ["relational", "relational database"],
            "tables": ["table", "tables"],
            "rows_columns": ["rows", "columns"],
            "schema": ["schema", "flexible schema"],
            "sql": ["sql"],
        },
        "example_required": True,
    },
}


CONCEPT_LABELS = {
    "list": "Python lists",
    "tuple": "Python tuples",
    "mutable": "list mutability",
    "immutable": "tuple immutability",
    "syntax": "list and tuple syntax",
    "use_case": "when to use lists and tuples",
    "decorator": "decorators",
    "function": "functions",
    "wrapper": "function wrappers",
    "modify_behavior": "how decorators extend behavior",
    "without_changing_original": "preserving original functions",
    "use_cases": "practical use cases",
    "join": "the purpose of SQL joins",
    "inner": "INNER JOIN",
    "left": "LEFT JOIN",
    "right": "RIGHT JOIN",
    "full": "FULL OUTER JOIN",
    "matching": "matching database records",
    "rest": "REST principles",
    "api": "APIs",
    "http": "HTTP communication",
    "endpoint": "API endpoints",
    "methods": "HTTP methods",
    "request_response": "request-response flow",
    "json": "JSON",
    "client_server": "client-server communication",
    "mongodb": "MongoDB",
    "nosql": "NoSQL databases",
    "document": "documents",
    "collection": "collections",
    "relational": "relational databases",
    "tables": "database tables",
    "rows_columns": "rows and columns",
    "schema": "database schemas",
    "sql": "SQL",
}


# =====================================================
# 2. TEXT HELPERS
# =====================================================

def normalize_text(text):
    return re.sub(r"\s+", " ", str(text).lower()).strip()


def contains_phrase(text, phrase):
    pattern = (
        r"(?<![a-z0-9])"
        + re.escape(normalize_text(phrase))
        + r"(?![a-z0-9])"
    )
    return bool(re.search(pattern, normalize_text(text)))


def word_count(text):
    return len(re.findall(r"\b[\w'-]+\b", str(text)))


def is_meaningful_answer(answer):
    words = re.findall(r"[a-zA-Z]+", str(answer))
    letters = "".join(words).lower()

    return (
        len(letters) >= 3
        and len(set(letters)) > 2
    )


def get_rubric(question):
    question = normalize_text(question)

    if (
        re.search(r"\blists?\b", question)
        and re.search(r"\btuples?\b", question)
    ):
        return "list and tuple"

    if re.search(r"\bdecorators?\b", question):
        return "decorators"

    if re.search(r"\bjoins?\b", question):
        return "sql join"

    if re.search(r"\brest(?:ful)?[\s-]*apis?\b", question):
        return "rest api"

    if re.search(r"\bmongo\s?db\b", question):
        return "mongodb"

    return None


# =====================================================
# 3. CONCEPT MATCHING
# =====================================================

def find_matched_concepts(answer, rubric):
    matched = []

    for concept, aliases in rubric["concepts"].items():
        if any(
            contains_phrase(answer, alias)
            for alias in aliases
        ):
            matched.append(concept)

    return matched


def has_practical_example(answer):
    indicators = [
        "for example", "for instance",
        "such as", "suppose", "e.g.",
        "example:", "in my project"
    ]

    if any(
        contains_phrase(answer, phrase)
        for phrase in indicators
    ):
        return True

    # Detect basic Python, SQL or API examples.
    code_patterns = [
        r"\b(?:GET|POST|PUT|PATCH|DELETE)\s+/\S+",
        r"\bSELECT\b.+\bFROM\b",
        r"\bdef\s+\w+\s*\(",
        r"\b(?:list|tuple)\s*\(",
        r"\w+\s*=\s*\[[^\]]*\]",
        r"\w+\s*=\s*\([^)]*,[^)]*\)",
        r"@\w+",
    ]

    return any(
        re.search(pattern, answer, re.IGNORECASE)
        for pattern in code_patterns
    )


# =====================================================
# 4. FACTUAL CONTRADICTION CHECKS
# =====================================================

def check_list_tuple_facts(answer):
    """
    Check whether list and tuple properties are
    assigned correctly.

    Only penalize clearly detected contradictions.
    """

    errors = []
    text = normalize_text(answer)

    mutable = (
        r"(?:mutable|modifiable|changeable|"
        r"can be changed|can change|can be modified)"
    )

    immutable = (
        r"(?:immutable|unchangeable|"
        r"cannot be changed|cannot change|"
        r"can't be changed|can't change|"
        r"cannot be modified)"
    )

    # Process sentences and clauses separately.
    clauses = re.split(
        r"[.;\n]+|\b(?:while|whereas|but)\b",
        text
    )

    for clause in clauses:
        clause = clause.strip()

        if not clause:
            continue

        has_list = bool(
            re.search(r"\blists?\b", clause)
        )
        has_tuple = bool(
            re.search(r"\btuples?\b", clause)
        )

        # Avoid guessing which subject owns a property
        # when both are present in the same clause.
        if has_list == has_tuple:
            continue

        has_immutable = bool(
            re.search(immutable, clause)
        )

        has_mutable = bool(
            re.search(mutable, clause)
        )

        if has_list and has_immutable:
            errors.append(
                "Python lists are mutable, not immutable. "
                "Their elements can be changed."
            )

        elif has_tuple and has_mutable and not has_immutable:
            errors.append(
                "Python tuples are immutable, not mutable. "
                "Their elements cannot be reassigned."
            )

    return list(dict.fromkeys(errors))


def check_other_technical_facts(topic, answer):
    """
    Detect a small number of clear factual mistakes.

    These checks do not verify every technical claim.
    """

    text = normalize_text(answer)
    errors = []

    if topic == "list and tuple":
        return check_list_tuple_facts(answer)

    if topic == "mongodb":
        if re.search(
            r"\bmongodb\s+is\s+(?:a\s+)?"
            r"(?:relational|sql)\s+database\b",
            text
        ):
            errors.append(
                "MongoDB is a document-oriented NoSQL "
                "database, not a relational SQL database."
            )

    if topic == "rest api":
        if re.search(
            r"\brest\s+(?:apis?\s+)?"
            r"(?:only|always)\s+uses?\s+post\b",
            text
        ):
            errors.append(
                "REST APIs are not limited to POST. "
                "They commonly use GET, POST, PUT, "
                "PATCH and DELETE."
            )

    if topic == "sql join":
        if re.search(
            r"\binner\s+join\s+(?:always\s+)?"
            r"(?:returns?|includes?)\s+"
            r"all\s+rows\b",
            text
        ):
            errors.append(
                "INNER JOIN returns rows that satisfy "
                "the join condition, not every row."
            )

    return errors


# =====================================================
# 5. COMMUNICATION AND COVERAGE
# =====================================================

def calculate_communication(answer):
    words = word_count(answer)

    if words < 5:
        return 2

    if words < 10:
        return 4

    if words < 20:
        return 6

    if words < 40:
        return 7

    if words < 100:
        return 8

    return 9


def calculate_completeness(
    matched_count,
    total_concepts,
    answer
):
    if total_concepts == 0:
        return 0

    coverage = matched_count / total_concepts

    if coverage >= 0.85:
        score = 9
    elif coverage >= 0.70:
        score = 8
    elif coverage >= 0.55:
        score = 7
    elif coverage >= 0.40:
        score = 6
    elif coverage >= 0.25:
        score = 5
    elif coverage > 0:
        score = 4
    else:
        score = 1

    if word_count(answer) < 10:
        score = min(score, 5)

    return score


def calculate_technical_accuracy(
    matched_count,
    total_concepts
):
    """
    Estimate technical concept coverage.
    This is not full factual verification.
    """

    if total_concepts == 0:
        return 0

    coverage = matched_count / total_concepts

    if coverage >= 0.85:
        return 10
    if coverage >= 0.70:
        return 9
    if coverage >= 0.55:
        return 8
    if coverage >= 0.40:
        return 7
    if coverage >= 0.25:
        return 6
    if coverage > 0:
        return 4

    return 0


# =====================================================
# 6. HR QUESTION RELEVANCE
# =====================================================

HR_TOPICS = {
    "introduction": {
        "question": [
            "tell me about yourself",
            "introduce yourself"
        ],
        "answer": [
            "student", "graduate", "degree",
            "college", "experience", "project",
            "skills", "developer", "engineering"
        ],
    },
    "strengths": {
        "question": ["strength", "strengths"],
        "answer": [
            "problem solving", "communication",
            "teamwork", "adaptable", "learning",
            "responsible", "organized", "leadership"
        ],
    },
    "weaknesses": {
        "question": ["weakness", "weaknesses"],
        "answer": [
            "improving", "working on", "feedback",
            "practice", "time management",
            "nervous", "perfectionism"
        ],
    },
    "motivation": {
        "question": [
            "why should we hire you",
            "why do you want",
            "why this company"
        ],
        "answer": [
            "skills", "contribute", "company",
            "team", "learn", "experience",
            "role", "opportunity", "value"
        ],
    },
    "teamwork": {
        "question": [
            "teamwork", "team conflict",
            "working in a team"
        ],
        "answer": [
            "team", "collaborate", "discuss",
            "communicate", "resolve",
            "listen", "together"
        ],
    },
}


def evaluate_hr_relevance(question, answer):
    question_lower = normalize_text(question)

    for topic in HR_TOPICS.values():
        if any(
            phrase in question_lower
            for phrase in topic["question"]
        ):
            matches = sum(
                contains_phrase(answer, keyword)
                for keyword in topic["answer"]
            )

            if matches >= 3:
                return 9

            if matches == 2:
                return 7

            if matches == 1:
                return 5

            return 2

    # Unknown HR questions cannot be reliably
    # evaluated for relevance by this rubric.
    return None


# =====================================================
# 7. RESULT BUILDER
# =====================================================

def build_result(
    score,
    technical_accuracy,
    completeness,
    communication,
    strengths,
    improvements,
    matched_concepts,
    role,
    interview_type,
    question
):
    return {
        "score": int(max(0, min(10, score))),
        "technical_accuracy": int(
            max(0, min(10, technical_accuracy))
        ),
        "completeness": int(
            max(0, min(10, completeness))
        ),
        "communication": int(
            max(0, min(10, communication))
        ),
        "strengths": list(dict.fromkeys(strengths)),
        "improvements": list(dict.fromkeys(improvements)),
        "matched_concepts": matched_concepts,
        "role": role,
        "interview_type": interview_type,
        "question": question,
    }


# =====================================================
# 8. MAIN EVALUATION FUNCTION
# =====================================================

def evaluate_interview_answer(
    question,
    answer,
    role="Python Developer",
    interview_type="Technical"
):
    question = str(question).strip()
    answer = str(answer).strip()

    def result(
        score,
        technical_accuracy,
        completeness,
        communication,
        strengths,
        improvements,
        matched_concepts
    ):
        return build_result(
            score,
            technical_accuracy,
            completeness,
            communication,
            strengths,
            improvements,
            matched_concepts,
            role,
            interview_type,
            question,
        )

    if not question:
        return result(
            0, 0, 0, 0, [],
            ["Please provide an interview question."],
            []
        )

    if not is_meaningful_answer(answer):
        return result(
            0, 0, 0, 0, [],
            ["Please provide a meaningful answer."],
            []
        )

    words = word_count(answer)
    communication = calculate_communication(answer)

    # -----------------------------------------------
    # HR INTERVIEW
    # -----------------------------------------------

    if normalize_text(interview_type) == "hr":

        relevance = evaluate_hr_relevance(
            question, answer
        )

        if relevance is None:
            return result(
                0, 0, 0, communication, [],
                [
                    "This HR question is not supported "
                    "by the current relevance rubric.",
                    "The answer cannot be scored "
                    "reliably yet."
                ],
                []
            )

        if words >= 60:
            completeness = 9
        elif words >= 30:
            completeness = 8
        elif words >= 15:
            completeness = 7
        elif words >= 8:
            completeness = 5
        else:
            completeness = 3

        if relevance <= 2:
            completeness = min(completeness, 3)

        score = round(
            relevance * 0.50
            + completeness * 0.30
            + communication * 0.20
        )

        strengths = []
        improvements = []

        if relevance >= 7:
            strengths.append(
                "Your answer includes relevant "
                "points for the interview question."
            )
        else:
            improvements.append(
                "Focus more directly on the "
                "question being asked."
            )

        if communication >= 8:
            strengths.append(
                "Your answer is clearly communicated."
            )

        if completeness < 8:
            improvements.append(
                "Add a specific personal example "
                "or experience."
            )

        return result(
            score,
            0,
            completeness,
            communication,
            strengths,
            improvements,
            []
        )

    # -----------------------------------------------
    # TECHNICAL INTERVIEW
    # -----------------------------------------------

    topic = get_rubric(question)

    if topic is None:
        return result(
            0, 0, 0, communication, [],
            [
                "This technical question is not "
                "supported by the current rubrics.",
                "Technical correctness could not "
                "be evaluated. Add a question-specific "
                "rubric before scoring."
            ],
            []
        )

    rubric = QUESTION_RUBRICS[topic]

    matched_concepts = find_matched_concepts(
        answer, rubric
    )

    matched_count = len(matched_concepts)
    total_concepts = len(rubric["concepts"])

    technical_accuracy = calculate_technical_accuracy(
        matched_count,
        total_concepts
    )

    completeness = calculate_completeness(
        matched_count,
        total_concepts,
        answer
    )

    example_present = has_practical_example(answer)

    if rubric["example_required"] and example_present:
        completeness = min(10, completeness + 1)

    # Detect known factual errors.
    factual_errors = check_other_technical_facts(
        topic,
        answer
    )

    if factual_errors:
        # A detected contradiction takes precedence
        # over keyword coverage.
        technical_accuracy = min(
            technical_accuracy, 2
        )

        completeness = min(completeness, 4)

    score = round(
        technical_accuracy * 0.50
        + completeness * 0.30
        + communication * 0.20
    )

    if words < 10:
        score = min(score, 5)

    if matched_count == 0:
        score = min(score, 2)

    if factual_errors:
        score = min(score, 3)

    # -----------------------------------------------
    # STRENGTHS
    # -----------------------------------------------

    strengths = []

    if not factual_errors:
        if technical_accuracy >= 8:
            strengths.append(
                "Your answer covers most expected "
                "technical concepts."
            )
        elif technical_accuracy >= 6:
            strengths.append(
                "Your answer includes several "
                "relevant technical concepts."
            )

        if completeness >= 8:
            strengths.append(
                "Your answer covers the main "
                "expected points."
            )

    if communication >= 8:
        strengths.append(
            "Your answer is clearly communicated."
        )

    if example_present:
        strengths.append(
            "Your answer includes an example."
        )

    # -----------------------------------------------
    # IMPROVEMENTS
    # -----------------------------------------------

    improvements = []

    # Specific factual feedback comes first.
    improvements.extend(factual_errors)

    if not factual_errors and technical_accuracy < 8:

        missing = [
            concept
            for concept in rubric["concepts"]
            if concept not in matched_concepts
        ]

        if missing:
            readable = [
                CONCEPT_LABELS.get(
                    concept,
                    concept.replace("_", " ")
                )
                for concept in missing[:2]
            ]

            improvements.append(
                "Explain "
                + " and ".join(readable)
                + " more clearly."
            )

    if completeness < 8:
        improvements.append(
            "Add more relevant technical details "
            "to make your answer complete."
        )

    if communication < 8:
        improvements.append(
            "Use clear sentences and organize "
            "your explanation."
        )

    if (
        rubric["example_required"]
        and not example_present
    ):
        improvements.append(
            "Add a practical example to support "
            "your explanation."
        )

    if factual_errors:
        improvements.append(
            "Review the underlying concept before "
            "your next interview attempt."
        )

    return result(
        score,
        technical_accuracy,
        completeness,
        communication,
        strengths,
        improvements,
        matched_concepts
    )
