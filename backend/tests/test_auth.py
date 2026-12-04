def test_register_creates_student_and_hides_password(client):
    res = client.post("/auth/register", json={"name": "Asha", "email": "Asha@Test.com", "password": "password123"})
    assert res.status_code == 201
    body = res.json()
    assert body["role"] == "student"
    assert body["email"] == "asha@test.com"  # emails are normalised to lowercase
    assert "password" not in body and "password_hash" not in body


def test_short_password_rejected_with_clear_message(client):
    res = client.post("/auth/register", json={"name": "Asha", "email": "a@test.com", "password": "short"})
    assert res.status_code == 422
    assert "password" in res.json()["detail"]
    assert "8 characters" in res.json()["detail"]


def test_duplicate_email_returns_409(client):
    payload = {"name": "Asha", "email": "a@test.com", "password": "password123"}
    assert client.post("/auth/register", json=payload).status_code == 201
    res = client.post("/auth/register", json=payload)
    assert res.status_code == 409


def test_login_wrong_password_returns_401(client, make_student):
    make_student(email="s@test.com")
    res = client.post("/auth/login", json={"email": "s@test.com", "password": "wrongpass1"})
    assert res.status_code == 401
    assert res.json()["detail"] == "Incorrect email or password."


def test_login_returns_token_and_me_works(client, make_student):
    headers = make_student(email="s@test.com")
    res = client.get("/auth/me", headers=headers)
    assert res.status_code == 200
    assert res.json()["email"] == "s@test.com"


def test_protected_route_without_token_returns_401(client):
    assert client.get("/events").status_code == 401
    assert client.get("/auth/me", headers={"Authorization": "Bearer not-a-real-token"}).status_code == 401
