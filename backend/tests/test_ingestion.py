import pytest
from app.ingestion.text_chunker import chunk_document_pages, DocumentChunk
from app.ingestion.pdf_extractor import extract_text_from_pdf, ScannedPDFError
from app.ingestion.embedder import embedding_service
from app.ingestion.vector_store import vector_store

def test_chunk_document_pages_metadata_retention():
    pages_data = [
        {"page_number": 1, "text": "The Transformer architecture relies entirely on an attention mechanism to draw global dependencies between input and output."},
        {"page_number": 2, "text": "Self-attention, sometimes called intra-attention, is an attention mechanism relating different positions of a single sequence in order to compute a representation of the sequence."}
    ]

    doc_id = "doc-test-123"
    user_id = "user-test-456"
    filename = "attention_is_all_you_need.pdf"

    chunks = chunk_document_pages(
        pages_data=pages_data,
        document_id=doc_id,
        user_id=user_id,
        collection_id=None,
        source_filename=filename,
        chunk_size=100,
        chunk_overlap=20
    )

    assert len(chunks) >= 2
    for idx, c in enumerate(chunks):
        assert isinstance(c, DocumentChunk)
        assert c.document_id == doc_id
        assert c.user_id == user_id
        assert c.source_filename == filename
        assert c.page_number in [1, 2]
        assert c.chunk_index == idx
        assert len(c.text) > 0

def test_chunk_document_pages_custom_size():
    long_text = "Word " * 200
    pages_data = [{"page_number": 1, "text": long_text}]

    chunks = chunk_document_pages(
        pages_data=pages_data,
        document_id="doc-1",
        user_id="user-1",
        collection_id=None,
        source_filename="test.pdf",
        chunk_size=300,
        chunk_overlap=50
    )

    assert len(chunks) > 1
    for c in chunks:
        assert len(c.text) <= 350

def test_scanned_pdf_error_detection(sample_pdf_bytes):
    # Blank PDF has no text layer, should raise ScannedPDFError
    with pytest.raises(ScannedPDFError):
        extract_text_from_pdf(sample_pdf_bytes, "blank_scanned.pdf")

def test_deterministic_embedding_service():
    text1 = "Deep neural networks achieve high accuracy on natural language tasks."
    text2 = "Deep neural networks achieve high accuracy on natural language tasks."
    text3 = "Photosynthesis converts light energy into chemical energy in plants."

    v1 = embedding_service.embed_query(text1)
    v2 = embedding_service.embed_query(text2)
    v3 = embedding_service.embed_query(text3)

    assert len(v1) == 1536
    assert len(v2) == 1536
    assert len(v3) == 1536

    # Identical texts yield identical vectors
    assert v1 == v2

    # L2 Normalized length should be approximately 1.0
    norm = sum(x * x for x in v1) ** 0.5
    assert abs(norm - 1.0) < 1e-4

def test_vector_store_isolation_and_search():
    user_a = "user-alice-001"
    user_b = "user-bob-002"
    doc_id = "doc-transformer-999"

    pages = [{"page_number": 1, "text": "Reinforcement learning from human feedback aligns large language models with user intent."}]
    chunks = chunk_document_pages(pages, doc_id, user_a, None, "alignment.pdf")
    vectors = [embedding_service.embed_query(c.text) for c in chunks]

    # Upsert for User A
    vector_store.upsert_chunks(chunks, vectors)

    query_vec = embedding_service.embed_query("reinforcement learning alignment")

    # Search as User A -> Should return result
    hits_a = vector_store.search(query_vec, user_id=user_a, limit=5)
    assert len(hits_a) > 0
    assert hits_a[0]["document_id"] == doc_id
    assert "Reinforcement learning" in hits_a[0]["text"]

    # Search as User B -> Zero results (Tenant Isolation)
    hits_b = vector_store.search(query_vec, user_id=user_b, limit=5)
    assert len(hits_b) == 0

    # Cleanup
    vector_store.delete_document_chunks(user_a, doc_id)
    hits_after_delete = vector_store.search(query_vec, user_id=user_a, limit=5)
    assert len(hits_after_delete) == 0
