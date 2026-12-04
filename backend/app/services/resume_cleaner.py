import re


def clean_resume_text(text: str) -> str:
    replacements = {
        "A WS": "AWS",
        "T ools": "Tools",
        "W eather": "Weather",
        "W ebsite": "Website",
        "G enerative": "Generative",
        "M achine": "Machine",
        "L earning": "Learning",
        "P rojects": "Projects",
    }

    for old, new in replacements.items():
        text = text.replace(old, new)

    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n\s*\n+", "\n\n", text)

    return text.strip()