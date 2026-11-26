import io
from pypdf import PdfWriter

def test_system_health(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "healthy"

    res_ready = client.get("/ready")
    assert res_ready.status_code == 200
    assert res_ready.json()["status"] == "ready"

def test_auth_register_and_login(client):
    email = "newresearcher@lab.org"
    password = "SecurePassword123!"

    # 1. Register
    reg_res = client.post("/api/auth/register", json={
        "name": "New Researcher",
        "email": email,
        "password": password
    })
    assert reg_res.status_code == 201
    reg_data = reg_res.json()
    assert "access_token" in reg_data
    assert reg_data["email"] == email

    # 2. Login with correct password
    login_res = client.post("/api/auth/login", json={
        "email": email,
        "password": password
    })
    assert login_res.status_code == 200
    login_data = login_res.json()
    assert "access_token" in login_data

    # 3. Login with incorrect password
    bad_res = client.post("/api/auth/login", json={
        "email": email,
        "password": "WrongPassword!"
    })
    assert bad_res.status_code == 401

def test_auth_me(client, auth_headers, test_user):
    # With token
    res = client.get("/api/auth/me", headers=auth_headers)
    assert res.status_code == 200
    assert res.json()["email"] == test_user.email

    # Without token
    res_unauth = client.get("/api/auth/me")
    assert res_unauth.status_code == 401

def test_collection_crud(client, auth_headers):
    # Create
    create_res = client.post("/api/collections", json={
        "name": "Machine Learning Papers",
        "description": "Deep learning and Transformer architecture papers"
    }, headers=auth_headers)
    assert create_res.status_code == 201
    col_id = create_res.json()["id"]

    # List
    list_res = client.get("/api/collections", headers=auth_headers)
    assert list_res.status_code == 200
    assert any(c["id"] == col_id for c in list_res.json())

    # Delete
    del_res = client.delete(f"/api/collections/{col_id}", headers=auth_headers)
    assert del_res.status_code == 200

def test_document_upload_validation(client, auth_headers):
    # Reject non-PDF
    bad_file = ("notes.txt", io.BytesIO(b"Plain text notes"), "text/plain")
    res = client.post("/api/documents/upload", files={"file": bad_file}, headers=auth_headers)
    assert res.status_code == 400
    assert "Only PDF documents (.pdf) are currently supported" in res.json()["detail"]

def test_chat_and_analytics_flow(client, auth_headers):
    # 1. Send research query
    chat_res = client.post("/api/chat", json={
        "message": "What is the computational complexity of standard self-attention?"
    }, headers=auth_headers)

    assert chat_res.status_code == 200
    chat_data = chat_res.json()
    assert "conversation_id" in chat_data
    assert "content" in chat_data
    assert "execution_trace" in chat_data
    assert len(chat_data["execution_trace"]) > 0

    conv_id = chat_data["conversation_id"]

    # 2. Verify Conversation exists in history
    convs_res = client.get("/api/conversations", headers=auth_headers)
    assert convs_res.status_code == 200
    assert any(c["id"] == conv_id for c in convs_res.json())

    # 3. Retrieve conversation detail
    detail_res = client.get(f"/api/conversations/{conv_id}", headers=auth_headers)
    assert detail_res.status_code == 200
    assert len(detail_res.json()["messages"]) >= 2

    # 4. Check Analytics Overview
    analytics_res = client.get("/api/analytics/overview", headers=auth_headers)
    assert analytics_res.status_code == 200
    overview = analytics_res.json()
    assert overview["total_queries"] >= 1
    assert overview["total_conversations"] >= 1

    # 5. Check Full Analytics Dashboard
    dashboard_res = client.get("/api/analytics/dashboard", headers=auth_headers)
    assert dashboard_res.status_code == 200
    dashboard = dashboard_res.json()
    assert len(dashboard["recent_events"]) >= 1
