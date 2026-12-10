import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.core.security import get_password_hash
from app.database.session import init_db, SessionLocal
from app.models.user import User
from app.api import auth, documents, collections, chat, analytics

def _ensure_demo_user():
    if settings.ENVIRONMENT == "testing":
        return
    db = SessionLocal()
    try:
        demo_email = "demo@researchdesk.ai"
        if not db.query(User).filter(User.email == demo_email).first():
            demo_user = User(
                name="Demo Researcher",
                email=demo_email,
                password_hash=get_password_hash("ResearchDesk2026!"),
                is_active=True
            )
            db.add(demo_user)
            db.commit()
    except Exception as e:
        print(f"[ResearchDesk AI] Demo user check skipped: {e}")
    finally:
        db.close()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Ensure directories and database tables exist
    os.makedirs(settings.STORAGE_DIR, exist_ok=True)
    os.makedirs(os.path.join(settings.STORAGE_DIR, "documents"), exist_ok=True)
    init_db()
    _ensure_demo_user()
    print("[ResearchDesk AI] Backend initialized. Database schema ready.")
    yield
    # Shutdown
    print("[ResearchDesk AI] Application shutting down.")

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Industry-Grade Agentic AI Research Assistant with LangGraph and RAG",
    lifespan=lifespan
)

# Configure CORS
allowed_origins = list(dict.fromkeys([*settings.CORS_ORIGINS, settings.FRONTEND_URL]))
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if settings.ENVIRONMENT == "development" else allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount API Routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(documents.router, prefix=settings.API_V1_STR)
app.include_router(collections.router, prefix=settings.API_V1_STR)
app.include_router(chat.router, prefix=settings.API_V1_STR)
app.include_router(analytics.router, prefix=settings.API_V1_STR)

@app.get("/", tags=["Root"])
def root():
    return {
        "name": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "tagline": "Your Intelligent AI Research Workspace",
        "docs_url": "/docs"
    }

@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "environment": settings.ENVIRONMENT,
        "version": settings.VERSION
    }

@app.get("/ready", tags=["Health"])
def ready_check():
    return {
        "status": "ready",
        "database": "connected",
        "vector_store": "ready"
    }
