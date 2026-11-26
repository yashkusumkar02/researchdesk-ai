# ResearchDesk AI — System Architecture & Design Specification

**Document Version:** 1.0.0  
**Target Systems:** Enterprise AI Research Platform  

---

## 1. High-Level System Architecture

ResearchDesk AI follows a modern, decoupled three-tier microservice architecture consisting of a React/TypeScript SPA frontend, a high-performance FastAPI backend, a relational database (PostgreSQL) for transactional state and analytics, and a vector database (Qdrant) for high-dimensional semantic search.

```mermaid
flowchart TB
    subgraph ClientLayer ["Client Layer (React + TypeScript SPA)"]
        UI["Tailwind CSS + Lucide Icons UI"]
        State["TanStack Query + React Router"]
        UI --> State
    end

    subgraph APILayer ["API & Business Logic (FastAPI + Uvicorn)"]
        Gateway["FastAPI Gateway / Security Middleware"]
        AuthRouter["/api/auth Router"]
        DocRouter["/api/documents Router"]
        ChatRouter["/api/chat Router"]
        AnalyticsRouter["/api/analytics Router"]
        
        Gateway --> AuthRouter
        Gateway --> DocRouter
        Gateway --> ChatRouter
        Gateway --> AnalyticsRouter
    end

    subgraph AgenticRAGLayer ["Agentic RAG Core (LangGraph)"]
        QAnalyzer["1. Question Analyzer"]
        RetrieverNode["2. Document Retriever"]
        GraderNode["3. Relevance Grader"]
        RewriterNode["4. Query Rewriter"]
        GenNode["5. Answer Generator"]
        VerifierNode["6. Answer Verifier"]
        FallbackNode["7. Fallback Handler"]
    end

    subgraph IngestionLayer ["Document Ingestion Pipeline"]
        PDFParser["PyPDF Text Extractor"]
        Cleaner["Text Cleaner & Normalizer"]
        Chunker["Recursive Character Chunker"]
        Embedder["OpenAI text-embedding-3-small"]
    end

    subgraph DataStorageLayer ["Data Persistence Layer"]
        Postgres[(PostgreSQL 16\nUsers, Documents, Chats, Events)]
        QdrantDB[(Qdrant Vector DB\nVectors + Payload Filters)]
        LocalFS[("Secure Local File Storage\nUploaded PDFs")]
    end

    ClientLayer <-->|RESTful APIs / JWT Auth| Gateway
    DocRouter --> IngestionLayer
    IngestionLayer --> LocalFS
    IngestionLayer --> Embedder
    Embedder --> QdrantDB
    IngestionLayer --> Postgres

    ChatRouter --> AgenticRAGLayer
    RetrieverNode <-->|Vector Similarity + user_id Filter| QdrantDB
    AgenticRAGLayer -->|Structured Events & Logs| Postgres
    AuthRouter <--> Postgres
    AnalyticsRouter <--> Postgres
```

---

## 2. LangGraph Agentic RAG State Machine

The core intelligence workflow is orchestrated using a deterministic yet adaptive finite state machine implemented in **LangGraph**.

```mermaid
stateDiagram-v2
    [*] --> QuestionAnalyzer: User submits research question
    
    QuestionAnalyzer --> DocumentRetriever: Query deconstructed & keywords extracted
    
    DocumentRetriever --> RelevanceGrader: Dense vectors retrieved from Qdrant
    
    state RelevanceEvaluation <<choice>>
    RelevanceGrader --> RelevanceEvaluation: LLM evaluates chunk quality
    
    RelevanceEvaluation --> AnswerGenerator: Sufficient relevant context found
    RelevanceEvaluation --> QueryRewriter: Insufficient or low-confidence context
    
    state RetryCheck <<choice>>
    QueryRewriter --> RetryCheck: Check retry count <= max_retries (2)
    
    RetryCheck --> DocumentRetriever: Retries remaining; reformulated search query
    RetryCheck --> FallbackHandler: Retries exhausted without valid evidence
    
    AnswerGenerator --> AnswerVerifier: Grounded answer & citations generated
    
    state VerificationCheck <<choice>>
    AnswerVerifier --> VerificationCheck: Audit claims against retrieved chunks
    
    VerificationCheck --> FinalResponse: Claims verified & hallucination-free
    VerificationCheck --> FallbackHandler: Unsubstantiated claims detected
    
    FallbackHandler --> FinalResponse: Honest evidence insufficiency response
    FinalResponse --> [*]
```

### 2.1 LangGraph Typed State Definition

```python
class AgenticRAGState(TypedDict):
    question: str
    original_query: str
    current_search_query: str
    user_id: str
    collection_id: Optional[str]
    retrieved_chunks: List[RetrievedChunk]
    is_relevant: Optional[bool]
    relevance_confidence: float
    relevance_reasoning: str
    retry_count: int
    max_retries: int
    generated_answer: Optional[str]
    citations: List[Citation]
    verification_status: Optional[str]
    is_fallback: bool
    execution_trace: List[AgentStepTrace]
```

---

## 3. Document Ingestion Architecture

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant WebUI as Frontend (React)
    participant API as FastAPI Ingestion Router
    participant Engine as PyPDF Extractor
    participant Splitter as Text Splitter
    participant OpenAI as OpenAI Embeddings
    participant Qdrant as Qdrant Vector Store
    participant DB as PostgreSQL

    User->>WebUI: Drag-and-drop PDF file(s)
    WebUI->>API: POST /api/documents/upload (multipart/form-data)
    API->>DB: Create Document record (Status: 'Uploaded')
    API->>Engine: Stream file bytes, extract text page-by-page
    alt Scanned / No Text Extracted
        Engine-->>API: 0 characters extracted
        API->>DB: Update status 'Failed' (Reason: 'Scanned PDF requires OCR')
        API-->>WebUI: Warning alert with actionable error
    else Text Extracted Successfully
        Engine->>Splitter: Cleaned text with page numbers
        Splitter->>Splitter: Split into 1,000 char chunks (150 overlap)
        Splitter->>OpenAI: Batch generate 1536-dim embeddings
        OpenAI-->>Splitter: Vector representations
        Splitter->>Qdrant: Upsert Points (Vector + Payload: user_id, doc_id, chunk_id, page_no)
        Splitter->>DB: Update Document record (Status: 'Completed', page_count, chunk_count)
        API-->>WebUI: HTTP 201 Created (Document details)
    end
```

---

## 4. Multi-Tenant Security & Vector Isolation

To ensure complete multi-tenant security and zero data leakage:
1. Every vector upserted to Qdrant contains a mandatory payload:
   ```json
   {
     "user_id": "usr_94a28f...",
     "document_id": "doc_84b39a...",
     "collection_id": "col_11c42e...",
     "page_number": 3,
     "source_filename": "attention_is_all_you_need.pdf",
     "chunk_text": "The dominant sequence transduction models are based..."
   }
   ```
2. Every vector search operation enforces an immutable filter at the Qdrant query engine level:
   ```python
   Filter(
       must=[
           FieldCondition(key="user_id", match=MatchValue(value=current_user.id)),
           # Optional collection scope
           FieldCondition(key="collection_id", match=MatchValue(value=collection_id)) if collection_id else None
       ]
   )
   ```
3. Even if an adversary manipulates document IDs or injection vectors, Qdrant physically prunes candidates outside the authenticated user's ownership before similarity calculation.

---

## 5. Observability & Real-Time Event Tracking

Every agentic research query captures an immutable audit record in the `research_events` table:
- **`latency_ms`**: Total latency broken down by retrieval, grading, rewriting, and generation.
- **`token_usage`**: Total prompt tokens, completion tokens, and estimated cost calculated using current OpenAI pricing schedules.
- **`event_type`**: `retrieval_success`, `query_rewrite`, `relevance_rejected`, `hallucination_detected`, `fallback_invoked`.
- These raw event telemetry records directly power the Analytics Dashboard without fabricated metrics.
