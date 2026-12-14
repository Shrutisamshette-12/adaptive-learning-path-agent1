def reg(client, email="stud@example.com", pw="secret123", name="Gauri"):
    return client.post("/api/v1/auth/register", json={"name": name, "email": email, "password": pw})


def test_register_login_me_flow(client):
    r = reg(client)
    assert r.status_code == 201
    token = r.json()["access_token"]
    assert r.json()["user"]["email"] == "stud@example.com"

    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200 and me.json()["user"]["name"] == "Gauri"

    login = client.post("/api/v1/auth/login", json={"email": "STUD@example.com", "password": "secret123"})
    assert login.status_code == 200 and login.json()["access_token"]


def test_duplicate_email_rejected(client):
    reg(client, email="dup@example.com")
    assert reg(client, email="dup@example.com").status_code == 409


def test_wrong_password_and_unknown_email(client):
    reg(client, email="pw@example.com")
    assert client.post("/api/v1/auth/login", json={"email": "pw@example.com", "password": "nope"}).status_code == 401
    assert client.post("/api/v1/auth/login", json={"email": "ghost@example.com", "password": "x"}).status_code == 401


def test_weak_password_and_bad_email_rejected(client):
    assert reg(client, email="w@example.com", pw="short").status_code == 422
    assert reg(client, email="not-an-email").status_code == 422


def test_me_requires_valid_token(client):
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/auth/me", headers={"Authorization": "Bearer garbage"}).status_code == 401


def test_state_is_saved_per_student(client):
    a = reg(client, email="a@example.com").json()["access_token"]
    b = reg(client, email="b@example.com").json()["access_token"]
    ha, hb = {"Authorization": f"Bearer {a}"}, {"Authorization": f"Bearer {b}"}

    assert client.put("/api/v1/auth/me/state", headers=ha, json={"state": {"selectedGoal": "ai-engineer", "n": 1}}).json()["saved"]
    assert client.get("/api/v1/auth/me", headers=ha).json()["state"]["selectedGoal"] == "ai-engineer"
    assert client.get("/api/v1/auth/me", headers=hb).json()["state"] is None  # B cannot see A's data

    client.put("/api/v1/auth/me/state", headers=ha, json={"state": {"selectedGoal": "data-scientist"}})
    login = client.post("/api/v1/auth/login", json={"email": "a@example.com", "password": "secret123"}).json()
    assert login["state"]["selectedGoal"] == "data-scientist"  # restored after logging in again


def test_password_is_hashed_not_stored_plain(client):
    from app.core.security import hash_password, verify_password
    h = hash_password("secret123")
    assert "secret123" not in h and verify_password("secret123", h) and not verify_password("x", h)
