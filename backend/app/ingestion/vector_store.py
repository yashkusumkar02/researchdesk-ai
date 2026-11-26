import os
from typing import List, Dict, Any, Optional
from qdrant_client import QdrantClient
from qdrant_client.models import (
    Distance,
    VectorParams,
    PointStruct,
    Filter,
    FieldCondition,
    MatchValue,
    PayloadSchemaType
)
from app.core.config import settings
from app.ingestion.text_chunker import DocumentChunk

class QdrantVectorStore:
    def __init__(self):
        self.collection_name = settings.QDRANT_COLLECTION_NAME
        self.client = self._init_client()
        self._ensure_collection()

    def _init_client(self) -> QdrantClient:
        """Initialize Qdrant client with automatic fallback to persistent local directory or in-memory."""
        if settings.ENVIRONMENT == "testing" or settings.QDRANT_URL == ":memory:":
            return QdrantClient(location=":memory:")

        if settings.QDRANT_URL and settings.QDRANT_URL.startswith("http"):
            try:
                client = QdrantClient(
                    url=settings.QDRANT_URL,
                    api_key=settings.QDRANT_API_KEY,
                    timeout=5.0
                )
                # Verify connectivity
                client.get_collections()
                return client
            except Exception as e:
                print(f"[QdrantVectorStore] Connection to Qdrant at {settings.QDRANT_URL} failed ({e}). Falling back to local storage.")
        
        # Local persistent fallback
        storage_path = os.path.join(settings.STORAGE_DIR, "qdrant_data")
        os.makedirs(storage_path, exist_ok=True)
        return QdrantClient(path=storage_path)

    def _ensure_collection(self):
        """Ensure vector collection and payload indices exist."""
        try:
            collections = self.client.get_collections().collections
            exists = any(c.name == self.collection_name for c in collections)
            if not exists:
                self.client.create_collection(
                    collection_name=self.collection_name,
                    vectors_config=VectorParams(size=1536, distance=Distance.COSINE)
                )
                # Create payload indexes for fast filtered searches per tenant if remote Qdrant
                if settings.QDRANT_URL and settings.QDRANT_URL.startswith("http"):
                    for field in ["user_id", "document_id", "collection_id"]:
                        try:
                            self.client.create_payload_index(
                                collection_name=self.collection_name,
                                field_name=field,
                                field_schema=PayloadSchemaType.KEYWORD
                            )
                        except Exception:
                            pass
        except Exception as e:
            print(f"[QdrantVectorStore] Error ensuring collection: {e}")

    def upsert_chunks(self, chunks: List[DocumentChunk], vectors: List[List[float]]) -> int:
        """Upsert document chunks and their vector embeddings to Qdrant."""
        if not chunks or not vectors or len(chunks) != len(vectors):
            return 0

        points = []
        for chunk, vector in zip(chunks, vectors):
            points.append(
                PointStruct(
                    id=chunk.chunk_id,
                    vector=vector,
                    payload=chunk.to_dict()
                )
            )

        # Batch upsert in chunks of 100
        batch_size = 100
        total_upserted = 0
        for i in range(0, len(points), batch_size):
            batch = points[i:i + batch_size]
            self.client.upsert(
                collection_name=self.collection_name,
                points=batch
            )
            total_upserted += len(batch)

        return total_upserted

    def delete_document_chunks(self, user_id: str, document_id: str) -> None:
        """Delete all vectors belonging to a specific document for a user."""
        try:
            self.client.delete(
                collection_name=self.collection_name,
                points_selector=Filter(
                    must=[
                        FieldCondition(key="user_id", match=MatchValue(value=user_id)),
                        FieldCondition(key="document_id", match=MatchValue(value=document_id))
                    ]
                )
            )
        except Exception as e:
            print(f"[QdrantVectorStore] Error deleting document chunks: {e}")

    def search(
        self,
        query_vector: List[float],
        user_id: str,
        collection_id: Optional[str] = None,
        limit: int = 5,
        score_threshold: Optional[float] = None
    ) -> List[Dict[str, Any]]:
        """
        Execute filtered semantic search strictly scoped to user_id.
        Optionally filter by collection_id.
        """
        must_conditions = [
            FieldCondition(key="user_id", match=MatchValue(value=user_id))
        ]
        if collection_id:
            must_conditions.append(
                FieldCondition(key="collection_id", match=MatchValue(value=collection_id))
            )

        query_filter = Filter(must=must_conditions)

        try:
            if hasattr(self.client, "query_points"):
                results = self.client.query_points(
                    collection_name=self.collection_name,
                    query=query_vector,
                    query_filter=query_filter,
                    limit=limit,
                    score_threshold=score_threshold
                )
                raw_hits = results.points
            else:
                raw_hits = self.client.search(
                    collection_name=self.collection_name,
                    query_vector=query_vector,
                    query_filter=query_filter,
                    limit=limit,
                    score_threshold=score_threshold
                )

            hits = []
            for hit in raw_hits:
                hits.append({
                    "chunk_id": hit.payload.get("chunk_id", str(hit.id)),
                    "document_id": hit.payload.get("document_id", ""),
                    "source_filename": hit.payload.get("source_filename", "Document"),
                    "page_number": hit.payload.get("page_number", 1),
                    "chunk_index": hit.payload.get("chunk_index", 0),
                    "text": hit.payload.get("text", ""),
                    "score": float(hit.score)
                })
            return hits
        except Exception as e:
            print(f"[QdrantVectorStore] Search query failed: {e}")
            return []

vector_store = QdrantVectorStore()
