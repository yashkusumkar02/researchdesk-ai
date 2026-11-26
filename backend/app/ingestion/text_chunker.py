import uuid
from typing import List, Dict, Any, Optional
from langchain_text_splitters import RecursiveCharacterTextSplitter
from app.core.config import settings

class DocumentChunk:
    def __init__(
        self,
        chunk_id: str,
        document_id: str,
        user_id: str,
        collection_id: Optional[str],
        source_filename: str,
        page_number: int,
        chunk_index: int,
        text: str
    ):
        self.chunk_id = chunk_id
        self.document_id = document_id
        self.user_id = user_id
        self.collection_id = collection_id
        self.source_filename = source_filename
        self.page_number = page_number
        self.chunk_index = chunk_index
        self.text = text

    def to_dict(self) -> Dict[str, Any]:
        return {
            "chunk_id": self.chunk_id,
            "document_id": self.document_id,
            "user_id": self.user_id,
            "collection_id": self.collection_id,
            "source_filename": self.source_filename,
            "page_number": self.page_number,
            "chunk_index": self.chunk_index,
            "text": self.text
        }

def chunk_document_pages(
    pages_data: List[Dict[str, Any]],
    document_id: str,
    user_id: str,
    collection_id: Optional[str],
    source_filename: str,
    chunk_size: Optional[int] = None,
    chunk_overlap: Optional[int] = None
) -> List[DocumentChunk]:
    """
    Chunks document pages using recursive character splitting.
    Preserves exact page number, document ID, and user ID for every chunk.
    """
    size = chunk_size or settings.CHUNK_SIZE
    overlap = chunk_overlap or settings.CHUNK_OVERLAP

    text_splitter = RecursiveCharacterTextSplitter(
        chunk_size=size,
        chunk_overlap=overlap,
        separators=["\n\n", "\n", ". ", " ", ""]
    )

    chunks: List[DocumentChunk] = []
    global_chunk_idx = 0

    for page in pages_data:
        page_number = page["page_number"]
        page_text = page["text"].strip()
        if not page_text:
            continue

        split_texts = text_splitter.split_text(page_text)
        for text_part in split_texts:
            if not text_part.strip():
                continue
            chunk = DocumentChunk(
                chunk_id=str(uuid.uuid4()),
                document_id=document_id,
                user_id=user_id,
                collection_id=collection_id,
                source_filename=source_filename,
                page_number=page_number,
                chunk_index=global_chunk_idx,
                text=text_part.strip()
            )
            chunks.append(chunk)
            global_chunk_idx += 1

    return chunks
