import os
from datetime import timedelta

# Settings must exist before the app is imported.
os.environ.setdefault("JWT_SECRET", "test-only-secret-key-that-is-long-enough-for-hs256")
os.environ.setdefault("DATABASE_URL", "sqlite://")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app.auth import hash_password  # noqa: E402
from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Event, User, utcnow  # noqa: E402

# One in-memory database shared by every connection in a test (StaticPool), fresh for each test.
engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
TestingSession = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


@pytest.fixture()
def db():
    Base.metadata.create_all(engine)
    session = TestingSession()
    yield session
    session.close()
    Base.metadata.drop_all(engine)


@pytest.fixture()
def client(db):
    def override_get_db():
        yield db

    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()


def auth_header(client, email, password="password123"):
    res = client.post("/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


@pytest.fixture()
def make_student(client):
    def _make(email="student@test.com", name="Test Student"):
        res = client.post("/auth/register", json={"name": name, "email": email, "password": "password123"})
        assert res.status_code == 201, res.text
        return auth_header(client, email)

    return _make


@pytest.fixture()
def admin_headers(client, db):
    db.add(User(name="Admin", email="admin@test.com", password_hash=hash_password("password123"), role="admin"))
    db.commit()
    return auth_header(client, "admin@test.com")


@pytest.fixture()
def make_event(client, admin_headers):
    def _make(seat_limit=10, days_ahead=7, title="Intro to Git"):
        payload = {
            "title": title,
            "description": "Hands-on workshop",
            "venue": "Lab 3",
            "event_date": (utcnow() + timedelta(days=days_ahead)).isoformat() + "Z",
            "seat_limit": seat_limit,
        }
        res = client.post("/events", json=payload, headers=admin_headers)
        assert res.status_code == 201, res.text
        return res.json()

    return _make


@pytest.fixture()
def past_event(db, admin_headers):
    """Inserted directly because the API (correctly) refuses to create past events."""
    admin = db.query(User).filter_by(email="admin@test.com").one()
    event = Event(
        title="Old Meetup", description="", venue="Hall", seat_limit=5,
        event_date=utcnow() - timedelta(days=1), created_by=admin.id,
    )
    db.add(event)
    db.commit()
    return event
