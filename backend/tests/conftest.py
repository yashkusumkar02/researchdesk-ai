import os
import pytest
import io
from pypdf import PdfWriter
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from fastapi.testclient import TestClient

# Set test environment
os.environ["DATABASE_URL"] = "sqlite:///./test_researchdesk.db"
os.environ["ENVIRONMENT"] = "testing"
os.environ["STORAGE_DIR"] = "./test_storage"

from app.core.config import settings
settings.ENVIRONMENT = "testing"
settings.DATABASE_URL = "sqlite:///./test_researchdesk.db"
settings.STORAGE_DIR = "./test_storage"

from app.ingestion.vector_store import vector_store
from qdrant_client import QdrantClient
vector_store.client = QdrantClient(location=":memory:")
vector_store._ensure_collection()

from app.database.session import Base, get_db
from app.main import app
from app.models.user import User
from app.core.security import get_password_hash, create_access_token

TEST_ENGINE = create_engine("sqlite:///./test_researchdesk.db", connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=TEST_ENGINE)

@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    Base.metadata.drop_all(bind=TEST_ENGINE)
    Base.metadata.create_all(bind=TEST_ENGINE)
    yield
    Base.metadata.drop_all(bind=TEST_ENGINE)
    if os.path.exists("./test_researchdesk.db"):
        try:
            os.remove("./test_researchdesk.db")
        except Exception:
            pass

@pytest.fixture
def db_session():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()

@pytest.fixture
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()

@pytest.fixture
def test_user(db_session):
    user = db_session.query(User).filter(User.email == "test@researchdesk.ai").first()
    if not user:
        user = User(
            name="Test Researcher",
            email="test@researchdesk.ai",
            password_hash=get_password_hash("Password123!"),
            is_active=True
        )
        db_session.add(user)
        db_session.commit()
        db_session.refresh(user)
    return user

@pytest.fixture
def auth_headers(test_user):
    token = create_access_token(subject=test_user.id)
    return {"Authorization": f"Bearer {token}"}

@pytest.fixture
def sample_pdf_bytes():
    """Generates an in-memory PDF with blank pages."""
    writer = PdfWriter()
    writer.add_blank_page(width=612, height=792)
    writer.add_blank_page(width=612, height=792)
    stream = io.BytesIO()
    writer.write(stream)
    return stream.getvalue()
