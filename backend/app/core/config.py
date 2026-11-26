import os
from typing import Optional, List
from pydantic_settings import BaseSettings
from pydantic import Field

class Settings(BaseSettings):
    PROJECT_NAME: str = "ResearchDesk AI"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api"
    ENVIRONMENT: str = Field(default="development", env="ENVIRONMENT")
    LOG_LEVEL: str = Field(default="INFO", env="LOG_LEVEL")

    # Security
    SECRET_KEY: str = Field(
        default="researchdesk-super-secret-key-change-me-in-production-min-32-chars",
        env="SECRET_KEY"
    )
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=1440, env="ACCESS_TOKEN_EXPIRE_MINUTES") # 24 hours

    # Database: Default to local SQLite if PostgreSQL is not reachable, or use postgres if specified
    DATABASE_URL: str = Field(
        default="sqlite:///./researchdesk.db",
        env="DATABASE_URL"
    )

    # Qdrant Vector Store
    # In-memory by default if no URL or if set to :memory:, otherwise http://localhost:6333
    QDRANT_URL: Optional[str] = Field(default=None, env="QDRANT_URL")
    QDRANT_API_KEY: Optional[str] = Field(default=None, env="QDRANT_API_KEY")
    QDRANT_COLLECTION_NAME: str = Field(default="researchdesk_chunks", env="QDRANT_COLLECTION_NAME")

    # OpenAI API Configuration
    OPENAI_API_KEY: Optional[str] = Field(default=None, env="OPENAI_API_KEY")
    OPENAI_MODEL: str = Field(default="gpt-4o-mini", env="OPENAI_MODEL")
    EMBEDDING_MODEL: str = Field(default="text-embedding-3-small", env="EMBEDDING_MODEL")

    # RAG Settings
    CHUNK_SIZE: int = Field(default=1000, env="CHUNK_SIZE")
    CHUNK_OVERLAP: int = Field(default=150, env="CHUNK_OVERLAP")
    TOP_K_RETRIEVAL: int = Field(default=5, env="TOP_K_RETRIEVAL")
    MAX_AGENT_RETRIES: int = Field(default=2, env="MAX_AGENT_RETRIES")

    # Storage paths
    STORAGE_DIR: str = Field(default="./storage", env="STORAGE_DIR")

    # CORS
    FRONTEND_URL: str = Field(default="http://localhost:5173", env="FRONTEND_URL")
    CORS_ORIGINS: List[str] = ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000"]

    class Config:
        env_file = ".env"
        extra = "allow"

settings = Settings()
