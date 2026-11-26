# ResearchDesk AI — Implementation Plan & Engineering Roadmap

**Document Version:** 1.0.0  
**Status:** In Progress  

---

## 1. Phase Breakdown & Milestones

### Phase 1: Planning & Architectural Foundations (Completed)
- [x] Workspace inspection and tooling verification.
- [x] Creation of core architectural documentation:
  - `docs/PROJECT_REQUIREMENTS.md`
  - `docs/ARCHITECTURE.md`
  - `docs/DATABASE_SCHEMA.md`
  - `docs/IMPLEMENTATION_PLAN.md`

### Phase 2: Foundation & Infrastructure Setup
- [ ] Initialize project monorepo structure (`backend/`, `frontend/`, `docker/`, `docs/`, `evaluation/`).
- [ ] Backend foundation:
  - Python project environment (`requirements.txt` with pinned, mutually compatible packages).
  - FastAPI application structure (`app/core`, `app/database`, `app/models`, `app/schemas`, `app/api`).
  - SQLAlchemy models, database session management (PostgreSQL with SQLite fallback for frictionless local testing).
  - Security module: Password hashing (bcrypt) and JWT token generation/validation.
  - Core configuration via Pydantic `BaseSettings`.
- [ ] Frontend foundation:
  - Vite + React + TypeScript scaffold.
  - Tailwind CSS configuration with design system tokens (deep navy text, subtle blue/violet accents, clean slate surfaces).
  - React Router routes (`/`, `/login`, `/register`, `/chat`, `/knowledge`, `/history`, `/analytics`, `/settings`).
  - TanStack Query client & API client wrapper.
- [ ] Docker containerization configuration (`backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`, `.env.example`).

### Phase 3: Core AI & Agentic RAG Implementation
- [ ] Ingestion engine:
  - PyPDF page-by-page text extractor with page numbering and metadata preservation.
  - Empty/scanned PDF detection (OCR prerequisite warning).
  - Recursive text splitter (1000 char chunks, 150 char overlap).
  - Embedding service (OpenAI `text-embedding-3-small` with local/mock fallback for non-API environments).
  - Qdrant client manager with payload indexing (`user_id`, `document_id`, `collection_id`).
- [ ] LangGraph Agentic RAG Pipeline:
  - Define state schema (`AgenticRAGState`).
  - Node 1: `question_analyzer` (query deconstruction, intent identification).
  - Node 2: `document_retriever` (Qdrant vector similarity with user tenant filters).
  - Node 3: `relevance_grader` (LLM structured evaluation of context relevance).
  - Node 4: `query_rewriter` (reformulation of query when relevance is insufficient).
  - Node 5: `answer_generator` (grounded answer generation with bracketed citations).
  - Node 6: `answer_verifier` (hallucination detection & citation verification against retrieved chunks).
  - Node 7: `fallback_handler` (graceful insufficiency messaging without hallucination).
  - State graph compilation with conditional edges, retry counter, and cycle termination.

### Phase 4: Full-Stack UI Implementation & Integration
- [ ] Main Layout: Persistent sidebar, breadcrumb header, theme toggle (dark/light), user profile footer.
- [ ] Dashboard Page: Real metrics KPI cards, recent uploads table, recent research sessions, quick actions.
- [ ] Knowledge Base Page: Drag-and-drop PDF uploader, upload progress bar, document status list, preview modal, delete & reprocess buttons.
- [ ] AI Research Chat Page:
  - Split-pane interface with responsive chat stream and right-hand Evidence & Source Drawer.
  - Suggested starter prompts.
  - Formatted markdown response rendering (headings, tables, code blocks).
  - Interactive citation badges linking directly to chunks in the evidence drawer.
  - Action buttons: Copy response, regenerate, feedback (helpful/not helpful).
- [ ] Research History Page: List and search past conversations, rename, delete, and resume sessions.
- [ ] Analytics Page: Visual charts (Recharts) powered by real data from `research_events` table (query volume, upload trends, latency distributions, token usage).
- [ ] Authentication Pages: Polished Login and Sign-up interfaces with validation and error toasts.

### Phase 5: Testing & RAG Evaluation
- [ ] Unit & Integration Tests:
  - Pytest suite for document parsing, chunking, and metadata retention.
  - Ingestion pipeline tests with mock embeddings.
  - Fast API endpoint tests (auth, document uploads, chat, history, analytics).
  - LangGraph node and edge transition tests.
- [ ] RAG Evaluation Benchmark:
  - Test dataset of synthetic/real research queries and ground-truth contexts.
  - Metrics calculation: Context Recall, Context Precision, Answer Faithfulness, Citation Accuracy.
  - Evaluation report generator.

### Phase 6: Deployment & Packaging
- [ ] Production Dockerfile optimization (multi-stage builds for frontend and backend).
- [ ] Complete `docker-compose.yml` linking FastAPI, PostgreSQL, Qdrant, and Vite/Nginx frontend.
- [ ] Configuration guide for cloud deployment (e.g. Render, Railway, AWS ECS, Qdrant Cloud).

### Phase 7: Final Documentation & Presentation
- [ ] Comprehensive `README.md` with visual architecture, setup instructions, and feature highlights.
- [ ] API documentation (`docs/API_DOCUMENTATION.md`).
- [ ] Verification and walkthrough report.
