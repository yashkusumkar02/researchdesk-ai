import io
from typing import List, Dict, Any, Tuple
from pypdf import PdfReader

class PDFExtractionError(Exception):
    pass

class ScannedPDFError(PDFExtractionError):
    """Raised when PDF contains no extractable text layer (requires OCR)."""
    pass

def extract_text_from_pdf(file_bytes: bytes, filename: str) -> Tuple[List[Dict[str, Any]], int]:
    """
    Extracts text page-by-page from PDF bytes.
    Returns:
        (pages_data, total_pages)
        pages_data is a list of dicts:
        [
            {"page_number": 1, "text": "..."},
            ...
        ]
    Raises ScannedPDFError if no text could be extracted.
    """
    try:
        reader = PdfReader(io.BytesIO(file_bytes))
        total_pages = len(reader.pages)
        if total_pages == 0:
            raise PDFExtractionError(f"PDF '{filename}' contains 0 pages.")

        pages_data = []
        total_char_count = 0

        for page_idx, page in enumerate(reader.pages):
            page_num = page_idx + 1
            page_text = page.extract_text() or ""
            # Clean text: normalize whitespace while retaining sentence breaks
            cleaned_text = " ".join(page_text.split())
            total_char_count += len(cleaned_text)
            pages_data.append({
                "page_number": page_num,
                "text": cleaned_text
            })

        # Detect scanned PDF: If average characters per page is less than 30, it is likely scanned or image-only
        if total_char_count < 30:
            raise ScannedPDFError(
                f"No extractable text found in '{filename}'. This appears to be a scanned or image-only document that requires an OCR extension."
            )

        return pages_data, total_pages

    except ScannedPDFError:
        raise
    except Exception as e:
        raise PDFExtractionError(f"Failed to extract text from '{filename}': {str(e)}")
