import os
from typing import List, Optional
from sqlalchemy.orm import Session

from app.models.document import Document
from app.ingestion.pdf_extractor import extract_text_from_pdf, ScannedPDFError, PDFExtractionError
from app.ingestion.text_chunker import chunk_document_pages
from app.ingestion.embedder import embedding_service
from app.ingestion.vector_store import vector_store
from app.core.config import settings

class DocumentService:
    @staticmethod
    def _get_storage_path(user_id: str, document_id: str) -> str:
        user_dir = os.path.join(settings.STORAGE_DIR, "documents", user_id)
        os.makedirs(user_dir, exist_ok=True)
        return os.path.join(user_dir, f"{document_id}.pdf")

    @classmethod
    def process_and_save_pdf(
        cls,
        db: Session,
        user_id: str,
        filename: str,
        file_bytes: bytes,
        collection_id: Optional[str] = None
    ) -> Document:
        file_size = len(file_bytes)
        
        # 1. Initialize Document Record
        document = Document(
            user_id=user_id,
            collection_id=collection_id,
            filename=filename,
            file_path="",
            file_size=file_size,
            status="Processing",
            status_message="Extracting document text..."
        )
        db.add(document)
        db.commit()
        db.refresh(document)

        # 2. Persist PDF to disk
        local_path = cls._get_storage_path(user_id, document.id)
        with open(local_path, "wb") as f:
            f.write(file_bytes)
        document.file_path = local_path
        db.commit()

        # 3. Extract text page by page
        try:
            pages_data, total_pages = extract_text_from_pdf(file_bytes, filename)
            document.page_count = total_pages
            document.status_message = "Generating semantic chunks..."
            db.commit()

            # 4. Chunk document
            chunks = chunk_document_pages(
                pages_data=pages_data,
                document_id=document.id,
                user_id=user_id,
                collection_id=collection_id,
                source_filename=filename
            )

            if not chunks:
                document.status = "Failed"
                document.status_message = "Document contained insufficient text after chunking."
                db.commit()
                return document

            document.chunk_count = len(chunks)
            document.status_message = f"Embedding {len(chunks)} chunks..."
            db.commit()

            # 5. Generate embeddings
            chunk_texts = [c.text for c in chunks]
            vectors = embedding_service.embed_texts(chunk_texts)

            # 6. Store in Qdrant
            vector_store.upsert_chunks(chunks, vectors)

            # 7. Complete
            document.status = "Completed"
            document.status_message = f"Successfully ingested {total_pages} pages and {len(chunks)} chunks."
            db.commit()
            db.refresh(document)
            return document

        except ScannedPDFError as spe:
            document.status = "Failed"
            document.status_message = str(spe)
            db.commit()
            db.refresh(document)
            return document
        except Exception as e:
            document.status = "Failed"
            document.status_message = f"Ingestion error: {str(e)}"
            db.commit()
            db.refresh(document)
            return document

    @staticmethod
    def get_documents(db: Session, user_id: str, collection_id: Optional[str] = None) -> List[Document]:
        query = db.query(Document).filter(Document.user_id == user_id)
        if collection_id:
            query = query.filter(Document.collection_id == collection_id)
        return query.order_by(Document.created_at.desc()).all()

    @staticmethod
    def get_document(db: Session, user_id: str, document_id: str) -> Optional[Document]:
        return db.query(Document).filter(Document.id == document_id, Document.user_id == user_id).first()

    @classmethod
    def delete_document(cls, db: Session, user_id: str, document_id: str) -> bool:
        doc = cls.get_document(db, user_id, document_id)
        if not doc:
            return False

        # Remove points from Qdrant
        vector_store.delete_document_chunks(user_id, document_id)

        # Remove local file if exists
        if doc.file_path and os.path.exists(doc.file_path):
            try:
                os.remove(doc.file_path)
            except Exception:
                pass

        # Delete database record
        db.delete(doc)
        db.commit()
        return True

    @classmethod
    def reprocess_document(cls, db: Session, user_id: str, document_id: str) -> Optional[Document]:
        doc = cls.get_document(db, user_id, document_id)
        if not doc or not doc.file_path or not os.path.exists(doc.file_path):
            return None

        # Clean existing Qdrant points
        vector_store.delete_document_chunks(user_id, document_id)

        with open(doc.file_path, "rb") as f:
            file_bytes = f.read()

        doc.status = "Processing"
        doc.status_message = "Reprocessing document..."
        db.commit()

        try:
            pages_data, total_pages = extract_text_from_pdf(file_bytes, doc.filename)
            chunks = chunk_document_pages(
                pages_data=pages_data,
                document_id=doc.id,
                user_id=user_id,
                collection_id=doc.collection_id,
                source_filename=doc.filename
            )
            chunk_texts = [c.text for c in chunks]
            vectors = embedding_service.embed_texts(chunk_texts)
            vector_store.upsert_chunks(chunks, vectors)

            doc.page_count = total_pages
            doc.chunk_count = len(chunks)
            doc.status = "Completed"
            doc.status_message = f"Reprocessed {total_pages} pages and {len(chunks)} chunks."
            db.commit()
            db.refresh(doc)
            return doc
        except Exception as e:
            doc.status = "Failed"
            doc.status_message = f"Reprocessing failed: {str(e)}"
            db.commit()
            db.refresh(doc)
            return doc
