# ResearchDesk AI — API Specification & Reference

**Base URL:** `http://localhost:8000/api`  
**Authentication Scheme:** Bearer Token (JWT in `Authorization: Bearer <token>` header)  
**Content-Type:** `application/json` (or `multipart/form-data` for file uploads)  

---

## 1. Authentication Endpoints

### 1.1 Register New Account
`POST /api/auth/register`

Creates a new user profile with bcrypt-hashed credentials and issues a JWT token.

**Request Body:**
```json
{
  "name": "Dr. Jane Doe",
  "email": "jane.doe@researchlab.org",
  "password": "StrongPassword2026!"
}
```

**Response (`201 Created`):**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsIn...",
  "token_type": "bearer",
  "user_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "name": "Dr. Jane Doe",
  "email": "jane.doe@researchlab.org"
}
```

---

### 1.2 User Login
`POST /api/auth/login`

Authenticates credentials and returns a signed access token.

**Request Body:**
```json
{
  "email": "jane.doe@researchlab.org",
  "password": "StrongPassword2026!"
}
```

**Response (`200 OK`):**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsIn...",
  "token_type": "bearer",
  "user_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "name": "Dr. Jane Doe",
  "email": "jane.doe@researchlab.org"
}
```

---

### 1.3 Get Current User Profile
`GET /api/auth/me`

**Headers:**
`Authorization: Bearer <token>`

**Response (`200 OK`):**
```json
{
  "id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "name": "Dr. Jane Doe",
  "email": "jane.doe@researchlab.org",
  "is_active": true,
  "created_at": "2026-11-26T16:00:00Z",
  "updated_at": "2026-11-26T16:00:00Z"
}
```

---

## 2. Document Management Endpoints

### 2.1 Upload and Ingest Document
`POST /api/documents/upload`

**Headers:**
`Authorization: Bearer <token>`  
`Content-Type: multipart/form-data`

**Form Data:**
- `file`: PDF file binary (`.pdf`, max 50MB)
- `collection_id`: (Optional) UUID string of target collection

**Response (`201 Created`):**
```json
{
  "id": "c1f7a230-b99f-4318-8f8d-d79040ffef9e",
  "user_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "collection_id": null,
  "filename": "deepseek_r1_technical_report.pdf",
  "file_size": 2489120,
  "page_count": 24,
  "chunk_count": 48,
  "status": "Completed",
  "status_message": "Successfully ingested 24 pages and 48 chunks.",
  "created_at": "2026-11-26T16:05:00Z",
  "updated_at": "2026-11-26T16:05:05Z"
}
```

---

### 2.2 List Documents
`GET /api/documents?collection_id=<optional_uuid>`

**Response (`200 OK`):**
```json
[
  {
    "id": "c1f7a230-b99f-4318-8f8d-d79040ffef9e",
    "user_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "collection_id": null,
    "filename": "deepseek_r1_technical_report.pdf",
    "file_size": 2489120,
    "page_count": 24,
    "chunk_count": 48,
    "status": "Completed",
    "status_message": "Successfully ingested 24 pages and 48 chunks.",
    "created_at": "2026-11-26T16:05:00Z",
    "updated_at": "2026-11-26T16:05:05Z"
  }
]
```

---

### 2.3 Delete Document
`DELETE /api/documents/{document_id}`

Purges document record, physical file, and corresponding points in Qdrant.

**Response (`200 OK`):**
```json
{
  "message": "Document and associated vector chunks deleted successfully."
}
```

---

### 2.4 Reprocess Document
`POST /api/documents/{document_id}/reprocess`

Re-extracts, re-chunks, re-embeds, and updates Qdrant vector index.

---

## 3. Knowledge Collections Endpoints

### 3.1 Create Collection
`POST /api/collections`

```json
{
  "name": "Transformer Architectures",
  "description": "Foundational literature and attention mechanisms"
}
```

---

### 3.2 List Collections
`GET /api/collections`

Returns all user collections with document counts.

---

## 4. AI Research Chat Endpoints

### 4.1 Execute Research Query
`POST /api/chat`

Executes the 7-Node LangGraph State Machine (Question Analyzer $\rightarrow$ Document Retriever $\rightarrow$ Relevance Grader $\rightarrow$ Query Rewriter $\rightarrow$ Answer Generator $\rightarrow$ Answer Verifier $\rightarrow$ Fallback Handler).

**Request Body:**
```json
{
  "message": "What is the computational complexity per layer of self-attention?",
  "conversation_id": null,
  "collection_id": null
}
```

**Response (`200 OK`):**
```json
{
  "conversation_id": "7f8b9a10-4c2d-4e3f-8a1b-9c8d7e6f5a4b",
  "message_id": "3a2b1c0d-5e4f-4a3b-8c2d-1e0f9a8b7c6d",
  "role": "assistant",
  "content": "### Research Findings on: *Computational Complexity*\n\nBased on the analysis of **transformer_architecture.pdf**, here is the synthesized evidence:\n\n- **Key Evidence [1]**: The computational complexity per layer of self-attention is O(n^2 * d), where n is the sequence length and d is the representation dimension. *([Source: transformer_architecture.pdf, Page 4])*",
  "citations": [
    {
      "chunk_id": "chunk_9941a...",
      "document_id": "c1f7a230...",
      "source_filename": "transformer_architecture.pdf",
      "page_number": 4,
      "text_snippet": "The computational complexity per layer of self-attention is O(n^2 * d)...",
      "relevance_score": 0.8841
    }
  ],
  "execution_trace": [
    {
      "step_name": "Question Analyzer",
      "description": "Analyzed query. Extracted topic: 'computational complexity...'",
      "duration_ms": 12,
      "details": { "search_query": "computational complexity self-attention" }
    },
    {
      "step_name": "Document Retriever",
      "description": "Retrieved 5 passages from vector store",
      "duration_ms": 8,
      "details": { "hits_count": 5 }
    },
    {
      "step_name": "Relevance Grader",
      "description": "Relevance assessment: Relevant (Confidence: 0.92)",
      "duration_ms": 6,
      "details": { "is_relevant": true, "confidence": 0.92 }
    },
    {
      "step_name": "Answer Generator",
      "description": "Generated grounded answer with 1 verified source citations.",
      "duration_ms": 24,
      "details": { "citations_count": 1 }
    },
    {
      "step_name": "Answer Verifier",
      "description": "Verification status: Audited & Grounded (Hallucination: False)",
      "duration_ms": 5,
      "details": { "is_grounded": true, "hallucination_detected": false }
    }
  ],
  "is_fallback": false,
  "created_at": "2026-11-26T16:10:00Z"
}
```

---

### 4.2 List Conversations
`GET /api/conversations`

Returns previous research sessions with message count and updated timestamp.

---

### 4.3 Get Conversation Detail
`GET /api/conversations/{conversation_id}`

Returns complete chronological thread with all user questions, assistant responses, citations, and execution traces.

---

## 5. Analytics Endpoints

### 5.1 Get Dashboard Telemetry
`GET /api/analytics/dashboard`

Returns real aggregate telemetry computed from `research_events` table (total queries, avg latency, token consumption, cost in USD, daily trend points, and latency distribution buckets).

---

### 5.2 Get Overview KPIs
`GET /api/analytics/overview`

Returns headline counters for the dashboard summary cards.
