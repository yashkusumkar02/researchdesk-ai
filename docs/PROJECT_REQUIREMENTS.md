# ResearchDesk AI — Project Requirements Document (PRD)

**Product Name:** ResearchDesk AI  
**Tagline:** Your Intelligent AI Research Workspace  
**Document Version:** 1.0.0  
**Status:** Approved for Implementation  

---

## 1. Executive Summary

ResearchDesk AI is an enterprise-grade agentic research assistant that bridges the gap between raw document archives (PDFs, scientific papers, technical reports, financial filings) and high-fidelity intelligence synthesis. Unlike conventional naive RAG chatbots that simply feed top-$k$ retrieved chunks into a prompt, ResearchDesk AI incorporates an autonomous LangGraph decision loop featuring query analysis, iterative multi-hop retrieval, LLM-based relevance grading, query reformulation, hallucination verification, and strict citation grounding.

---

## 2. Target Personas & Use Cases

1. **AI & ML Researchers**: Synthesize literature across multi-page research papers, identify experimental baselines, and cross-reference citations.
2. **Financial & Business Analysts**: Query quarterly 10-K/10-Q filings, audit disclosure statements, and extract comparative metrics with strict provenance.
3. **Legal & Compliance Officers**: Inspect contract terms, detect policy violations, and demand zero-hallucination verification with exact page-level citations.
4. **Engineering Teams**: Parse architectural design records, RFCs, and API documentation with verifiable technical answers.

---

## 3. Functional Requirements

### 3.1 Authentication & Multi-Tenant Isolation
- **FR-AUTH-01**: Secure registration and login using email/password with bcrypt hashing (work factor $\ge 12$).
- **FR-AUTH-02**: Stateless JWT authentication with access token validation and HTTP-only cookie support.
- **FR-AUTH-03**: Strict per-user isolation across all relational records (PostgreSQL) and vector namespaces/payload filters (Qdrant).
- **FR-AUTH-04**: Role-based scoping and session management with seamless logout.

### 3.2 Document Ingestion Pipeline
- **FR-ING-01**: Multi-file PDF upload with client-side drag-and-drop, progress indication, and MIME-type validation.
- **FR-ING-02**: Page-by-page text extraction retaining exact page metadata (`page_number`, `source_filename`, `document_id`).
- **FR-ING-03**: Empty / scanned PDF detection with descriptive user alerts indicating OCR prerequisites.
- **FR-ING-04**: Configurable text chunking (default: 1,000 characters, 150 character overlap) using recursive character splitting.
- **FR-ING-05**: High-dimensional vector embedding generation (`text-embedding-3-small`, 1536 dimensions) with batching and rate-limit backoff.
- **FR-ING-06**: Vector indexing in Qdrant with payload indexing on `user_id`, `document_id`, and `collection_id`.
- **FR-ING-07**: Document deletion cascading to both relational records and vector points in Qdrant.
- **FR-ING-08**: Document reprocessing capabilities for failed or updated ingestion jobs.

### 3.3 Agentic RAG Workflow (LangGraph)
- **FR-RAG-01 (Question Analyzer)**: Deconstructs user query into semantic intents, extracted keywords, comparison flags, and complexity indicators.
- **FR-RAG-02 (Document Retriever)**: Executes user-isolated dense vector retrieval (top-$k=5$) against Qdrant.
- **FR-RAG-03 (Relevance Grader)**: Evaluates candidate chunks via structured LLM output (`is_relevant: bool`, `confidence: float`, `reasoning: str`).
- **FR-RAG-04 (Query Rewriter)**: Triggers when retrieved chunks are deemed insufficient; reformulates queries based on missing semantic aspects.
- **FR-RAG-05 (Answer Generator)**: Synthesizes responses strictly grounded in verified evidence, producing markdown output with bracketed citation markers (e.g., `[Doc1, p. 4]`).
- **FR-RAG-06 (Answer Verifier)**: Audits synthesized answer against source context to eliminate hallucinations, ensuring every assertion is supported by retrieved evidence.
- **FR-RAG-07 (Fallback Handler)**: Gracefully triggers when retry limit (bounded at 2 retries) is exceeded without sufficient evidence, returning an honest disclaimer without confabulation.

### 3.4 Interactive UI/UX & Research Workspace
- **FR-UI-01 (App Layout)**: Responsive sidebar navigation (Dashboard, AI Research Chat, Knowledge Base, Research History, Analytics, Settings), header breadcrumbs, and dark/light theme toggle.
- **FR-UI-02 (Dashboard)**: KPI counters (Total Documents, Total Queries, Knowledge Chunks, Active Sessions), Recent Uploads, Recent Research, Quick Actions. No fabricated numbers—honest zero-state onboarding.
- **FR-UI-03 (Knowledge Base)**: Document table with file size, page count, chunk count, upload timestamp, live ingestion status (`Uploaded`, `Processing`, `Completed`, `Failed`), text preview modal, and delete/reprocess actions.
- **FR-UI-04 (Research Chat)**: Perplexity/ChatGPT hybrid interface with streaming or responsive bubble rendering, markdown formatting (tables, code, lists), suggested starter prompts, inline citations, and dedicated right-side Evidence & Source Drawer.
- **FR-UI-05 (Research History)**: Persistent search, view, rename, continue, and delete conversation threads.
- **FR-UI-06 (Analytics Dashboard)**: Real metrics derived from `research_events` table (queries over time, upload trends, latency distributions, token consumption, estimated LLM cost).

---

## 4. Non-Functional Requirements

- **NFR-SEC-01 (Security)**: Defense against prompt injection embedded in uploaded PDFs by strictly delimiting context from system instructions.
- **NFR-SEC-02 (Data Isolation)**: Strict Qdrant payload filters (`Must(FieldCondition(key="user_id", match=MatchValue(value=current_user.id)))`) preventing cross-tenant leakage.
- **NFR-PERF-01 (Latency)**: Vector search queries execute in $< 150\text{ ms}$; end-to-end agentic synthesis completes in $< 6\text{ s}$.
- **NFR-REL-01 (Reliability)**: Graceful degradation with fallback responses when OpenAI or external endpoints experience throttling or network interruption.
- **NFR-MAINT-01 (Modularity)**: Decoupled service layer, typed Pydantic models, and strict separation between LangGraph state machine, database models, and API endpoints.

---

## 5. Technology Stack Summary

| Layer | Technologies |
|---|---|
| **Frontend** | React 18/19, TypeScript, Vite, Tailwind CSS, Lucide React, React Router v6, TanStack Query v5, Recharts, React Markdown |
| **Backend** | Python 3.10+, FastAPI, Pydantic v2, SQLAlchemy 2.0 (async/sync), Alembic, Uvicorn |
| **Agent & AI** | LangGraph, LangChain Core, OpenAI API (`gpt-4o-mini` / `gpt-4o`, `text-embedding-3-small`), Pydantic Structured Output |
| **Vector DB** | Qdrant (local file/memory client for dev + Qdrant Cloud / Docker for prod) |
| **Relational DB** | PostgreSQL 16 (local SQLite support for standalone zero-dependency run) |
| **Testing** | Pytest, HTTPX, Vitest, React Testing Library |
| **Containerization** | Docker, Docker Compose |
