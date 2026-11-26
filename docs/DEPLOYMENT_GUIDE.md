# ResearchDesk AI — Production Deployment & DevOps Guide

**Target Environments:** Local Docker Compose / Cloud Kubernetes / Managed PaaS  
**Document Version:** 1.0.0  

---

## 1. Quick Local Multi-Container Deployment (Docker Compose)

The fastest and most reliable way to run the entire enterprise stack locally is using Docker Compose:

### 1.1 Prerequisites
- Docker Engine $\ge 24.0.0$
- Docker Compose $\ge v2.20.0$
- OpenAI API Key (optional for testing, required for production LLM synthesis)

### 1.2 Configuration
1. Clone the repository and navigate to root:
   ```bash
   cd researchdesk-ai
   ```
2. Copy environment template:
   ```bash
   cp .env.example .env
   ```
3. Set your `OPENAI_API_KEY` and change `SECRET_KEY` in `.env`.

### 1.3 Start Services
```bash
docker compose up --build -d
```

### 1.4 Verification
Once launched, the following services will be available:
- **Frontend SPA:** `http://localhost:5173`
- **Backend API & Swagger Docs:** `http://localhost:8000/docs`
- **Qdrant Vector Web UI:** `http://localhost:6333/dashboard`
- **PostgreSQL Database:** `localhost:5432`

---

## 2. Cloud Architecture Options

```mermaid
flowchart LR
    subgraph ClientEdge ["Edge & CDN"]
        CDN["Cloudflare / AWS CloudFront\n(React SPA Static Assets)"]
    end

    subgraph AppTier ["Application Tier"]
        Backend["FastAPI Container\n(AWS ECS Fargate / Render / GCP Cloud Run)"]
    end

    subgraph DataTier ["Managed Data Persistence"]
        Postgres[(Managed PostgreSQL 16\nAWS RDS / Supabase / Neon)]
        Qdrant[(Managed Qdrant Cloud Cluster\nDedicated Vector Nodes)]
    end

    subgraph AIEndpoints ["External Intelligence"]
        OpenAI["OpenAI API\ngpt-4o-mini & text-embedding-3-small"]
    end

    CDN <-->|REST API / JWT| Backend
    Backend <-->|SQLAlchemy ORM| Postgres
    Backend <-->|1536-dim HNSW Cosine Search| Qdrant
    Backend <-->|Embeddings & Chat Completions| OpenAI
```

---

## 3. Production Environment Variables Reference

| Variable | Description | Example / Recommended Value |
|---|---|---|
| `ENVIRONMENT` | Deployment environment mode | `production` |
| `SECRET_KEY` | Cryptographic secret for signing JWTs | `openssl rand -hex 32` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql+psycopg2://user:pass@host:5432/dbname` |
| `QDRANT_URL` | URL of Qdrant Cloud or remote cluster | `https://xyz-cluster.qdrant.tech:6333` |
| `QDRANT_API_KEY` | Qdrant Cloud API Key | `your-qdrant-api-key` |
| `OPENAI_API_KEY` | OpenAI API access key | `sk-proj-...` |
| `OPENAI_MODEL` | Foundation model for LangGraph agent | `gpt-4o-mini` |
| `EMBEDDING_MODEL`| Vector embedding model | `text-embedding-3-small` |
| `FRONTEND_URL` | CORS origin for production client | `https://researchdesk.ai` |

---

## 4. Zero-Downtime Deployment Steps

### 4.1 Backend (e.g. AWS ECS / GCP Cloud Run)
1. Build and push backend image:
   ```bash
   docker build -t your-org/researchdesk-backend:latest -f backend/Dockerfile backend/
   docker push your-org/researchdesk-backend:latest
   ```
2. Run database migrations:
   ```bash
   docker run --rm -e DATABASE_URL=$DATABASE_URL your-org/researchdesk-backend:latest alembic upgrade head
   ```
3. Trigger rolling deployment with health check probe:
   - Path: `/health`
   - Port: `8000`
   - Timeout: `5s`
   - Interval: `15s`

### 4.2 Frontend (e.g. Vercel / Cloudflare Pages / AWS S3 + CloudFront)
1. Build static output:
   ```bash
   cd frontend
   npm ci
   npm run build
   ```
2. Deploy the `dist/` directory to your static host. Configure SPA fallback rule routing all non-file paths to `index.html`.
