import re


def analyze_resume(text: str) -> dict:

    skills = {
        "programming_languages": [],
        "python_libraries": [],
        "machine_learning": [],
        "generative_ai": [],
        "databases": [],
        "tools_and_platforms": [],
    }

    skill_keywords = {
        "programming_languages": [
            "HTML",
            "CSS",
            "JavaScript",
            "Python",
            "C",
            "React",
        ],
        "python_libraries": [
            "Pandas",
            "NumPy",
            "Matplotlib",
        ],
        "machine_learning": [
            "Scikit-learn",
            "Classification",
            "Regression",
            "Data Preprocessing",
            "Model Evaluation",
        ],
        "generative_ai": [
            "Prompt Engineering",
            "Large Language Models",
            "LLMs",
            "ChatGPT",
        ],
        "databases": [
            "SQL",
            "MongoDB",
        ],
        "tools_and_platforms": [
            "Git",
            "GitHub",
            "AWS",
            "EC2",
            "S3",
            "Microsoft Excel",
            "Power BI",
            "Tableau",
        ],
    }

    # Find skills in resume
    for category, keywords in skill_keywords.items():
        for keyword in keywords:
            if re.search(re.escape(keyword), text, re.IGNORECASE):
                skills[category].append(keyword)

    # Extract name from the first line
    lines = [line.strip() for line in text.split("\n") if line.strip()]

    name = lines[0] if lines else ""

    # Extract email
    email_match = re.search(
        r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}",
        text
    )

    email = email_match.group(0) if email_match else ""

    # Extract phone number
    phone_match = re.search(
        r"\+?\d[\d\s-]{9,14}\d",
        text
    )

    phone = phone_match.group(0).strip() if phone_match else ""

    # Extract CGPA
    cgpa_match = re.search(
        r"CGPA[:\s]+(\d+(?:\.\d+)?)",
        text,
        re.IGNORECASE
    )

    cgpa = cgpa_match.group(1) if cgpa_match else ""

    return {
        "name": name,
        "email": email,
        "phone": phone,
        "cgpa": cgpa,
        "skills": skills,
    }