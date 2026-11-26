# ResearchDesk AI — Database Schema Specification

**Document Version:** 1.0.0  
**Storage Engines:** PostgreSQL 16 (Relational/Analytics) + Qdrant (Vector/Payload)  

---

## 1. Relational Entity-Relationship Diagram (PostgreSQL)

```mermaid
erDiagram
    USERS ||--o{ COLLECTIONS : "owns"
    USERS ||--o{ DOCUMENTS : "uploads"
    USERS ||--o{ CONVERSATIONS : "initiates"
    USERS ||--o{ RESEARCH_EVENTS : "triggers"
    COLLECTIONS ||--o{ DOCUMENTS : "categorizes"
    CONVERSATIONS ||--o{ MESSAGES : "contains"
    CONVERSATIONS ||--o{ RESEARCH_EVENTS : "logs"

    USERS {
        uuid id PK
        varchar email UK "Indexed"
        varchar name
        varchar password_hash
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    COLLECTIONS {
        uuid id PK
        uuid user_id FK "Indexed"
        varchar name
        text description
        timestamp created_at
        timestamp updated_at
    }

    DOCUMENTS {
        uuid id PK
        uuid user_id FK "Indexed"
        uuid collection_id FK "Nullable, Indexed"
        varchar filename
        varchar file_path
        integer file_size
        integer page_count
        integer chunk_count
        varchar status "Uploaded, Processing, Completed, Failed"
        text status_message
        timestamp created_at
        timestamp updated_at
    }

    CONVERSATIONS {
        uuid id PK
        uuid user_id FK "Indexed"
        uuid collection_id FK "Nullable, Indexed"
        varchar title
        timestamp created_at
        timestamp updated_at
    }

    MESSAGES {
        uuid id PK
        uuid conversation_id FK "Indexed"
        varchar role "user, assistant, system"
        text content
        jsonb citations "Array of chunk references"
        jsonb execution_trace "LangGraph step trace"
        timestamp created_at
    }

    RESEARCH_EVENTS {
        uuid id PK
        uuid user_id FK "Indexed"
        uuid conversation_id FK "Nullable, Indexed"
        varchar event_type "retrieval, rewrite, generation, fallback, error"
        integer latency_ms
        integer prompt_tokens
        integer completion_tokens
        numeric estimated_cost_usd
        jsonb metadata
        timestamp created_at "Indexed"
    }
```

---

## 2. Table Definitions & SQL DDL

### 2.1 `users`
Represents registered platform accounts with encrypted credentials.
```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_users_email ON users(email);
```

### 2.2 `collections`
User-defined namespaces for grouping research documents (e.g., "Transformer Research", "Q3 Financials").
```sql
CREATE TABLE collections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_user_collection_name UNIQUE (user_id, name)
);
CREATE INDEX ix_collections_user_id ON collections(user_id);
```

### 2.3 `documents`
Uploaded PDFs, parsing statuses, page counts, and chunk totals.
```sql
CREATE TABLE documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    collection_id UUID REFERENCES collections(id) ON DELETE SET NULL,
    filename VARCHAR(255) NOT NULL,
    file_path VARCHAR(1024) NOT NULL,
    file_size INTEGER NOT NULL,
    page_count INTEGER NOT NULL DEFAULT 0,
    chunk_count INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(50) NOT NULL DEFAULT 'Uploaded', -- 'Uploaded', 'Processing', 'Completed', 'Failed'
    status_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_documents_user_id ON documents(user_id);
CREATE INDEX ix_documents_collection_id ON documents(collection_id);
CREATE INDEX ix_documents_status ON documents(status);
```

### 2.4 `conversations`
Research sessions created by users.
```sql
CREATE TABLE conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    collection_id UUID REFERENCES collections(id) ON DELETE SET NULL,
    title VARCHAR(500) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_conversations_user_id ON conversations(user_id);
CREATE INDEX ix_conversations_updated_at ON conversations(updated_at DESC);
```

### 2.5 `messages`
Individual dialog turns (user queries & assistant answers) with verified citations and LangGraph traces.
```sql
CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    role VARCHAR(50) NOT NULL, -- 'user', 'assistant'
    content TEXT NOT NULL,
    citations JSONB DEFAULT '[]'::jsonb,
    execution_trace JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_messages_conversation_id ON messages(conversation_id);
CREATE INDEX ix_messages_created_at ON messages(created_at ASC);
```

### 2.6 `research_events`
Audit log and event stream for latency tracking, token usage, cost accounting, and analytics.
```sql
CREATE TABLE research_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    conversation_id UUID REFERENCES conversations(id) ON DELETE SET NULL,
    event_type VARCHAR(100) NOT NULL, -- 'query_analyzed', 'retrieval_success', 'query_rewritten', 'relevance_graded', 'answer_generated', 'fallback'
    latency_ms INTEGER NOT NULL DEFAULT 0,
    prompt_tokens INTEGER NOT NULL DEFAULT 0,
    completion_tokens INTEGER NOT NULL DEFAULT 0,
    estimated_cost_usd NUMERIC(10, 6) NOT NULL DEFAULT 0.0,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_research_events_user_id ON research_events(user_id);
CREATE INDEX ix_research_events_created_at ON research_events(created_at DESC);
CREATE INDEX ix_research_events_event_type ON research_events(event_type);
```

---

## 3. Qdrant Vector Collection Schema

### 3.1 Collection Configuration
- **Collection Name:** `researchdesk_chunks`
- **Vector Dimension:** `1536` (`text-embedding-3-small`)
- **Distance Metric:** `Cosine`
- **HNSW Parameters:** `m=16`, `ef_construct=100`

### 3.2 Point Payload Structure
Every point indexed into Qdrant corresponds to a specific chunk of an uploaded document:
```json
{
  "id": "c5f3b794-22b0-468e-bbde-f1f4baad8109",
  "vector": [0.0123, -0.0452, ..., 0.0091],
  "payload": {
    "chunk_id": "c5f3b794-22b0-468e-bbde-f1f4baad8109",
    "document_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
    "user_id": "e2a3c751-2e6b-4e12-b5e1-8f83ab4f86d1",
    "collection_id": "402e6044-8898-4dc8-9e53-cf2281a8f6d5",
    "source_filename": "deepseek_r1_technical_report.pdf",
    "page_number": 7,
    "chunk_index": 14,
    "text": "DeepSeek-R1-Zero adopts large-scale reinforcement learning without prior supervised fine-tuning...",
    "created_at": "2026-11-26T16:00:00Z"
  }
}
```

### 3.3 Payload Indices
To support rapid sub-10ms filtered semantic search per tenant, payload indexes are created for:
1. `user_id` (keyword index)
2. `document_id` (keyword index)
3. `collection_id` (keyword index)
