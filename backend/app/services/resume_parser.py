
from pypdf import PdfReader
from backend.app.services.resume_cleaner import clean_resume_text


def extract_text_from_pdf(file_path: str) -> str:
    """Extract readable text from a PDF and clean it."""

    try:
        reader = PdfReader(file_path)
        extracted_pages = []

        for page in reader.pages:
            page_text = page.extract_text()

            if page_text and page_text.strip():
                extracted_pages.append(page_text.strip())

        text = "\n".join(extracted_pages).strip()

        # Return an empty string if the PDF has no extractable text.
        if not text:
            return ""

        return clean_resume_text(text)

    except Exception as exc:
        raise ValueError(
            f"Unable to read this PDF. Please upload a valid PDF. Details: {exc}"
        ) from exc
