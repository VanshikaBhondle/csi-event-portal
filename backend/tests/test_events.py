from datetime import timedelta

from app.models import utcnow


def _event_payload(**overrides):
    payload = {
        "title": "Hackathon",
        "description": "24 hours",
        "venue": "Main Hall",
        "event_date": (utcnow() + timedelta(days=3)).isoformat() + "Z",
        "seat_limit": 50,
    }
    payload.update(overrides)
    return payload


def test_student_cannot_create_edit_or_delete_events(client, make_student, make_event):
    student = make_student()
    event = make_event()
    assert client.post("/events", json=_event_payload(), headers=student).status_code == 403
    assert client.patch(f"/events/{event['id']}", json={"title": "Hacked"}, headers=student).status_code == 403
    assert client.delete(f"/events/{event['id']}", headers=student).status_code == 403


def test_admin_event_crud(client, admin_headers):
    res = client.post("/events", json=_event_payload(), headers=admin_headers)
    assert res.status_code == 201
    event = res.json()
    assert event["seats_left"] == 50

    res = client.patch(f"/events/{event['id']}", json={"venue": "Seminar Hall"}, headers=admin_headers)
    assert res.status_code == 200 and res.json()["venue"] == "Seminar Hall"

    assert client.delete(f"/events/{event['id']}", headers=admin_headers).status_code == 204
    assert client.get(f"/events/{event['id']}", headers=admin_headers).status_code == 404


def test_cannot_create_event_in_the_past(client, admin_headers):
    past = (utcnow() - timedelta(hours=1)).isoformat() + "Z"
    res = client.post("/events", json=_event_payload(event_date=past), headers=admin_headers)
    assert res.status_code == 400


def test_events_list_is_paginated_and_hides_past_events(client, make_student, make_event, past_event):
    for i in range(5):
        make_event(title=f"Event {i}", days_ahead=i + 1)
    student = make_student()

    res = client.get("/events?page=1&size=2", headers=student)
    body = res.json()
    assert res.status_code == 200
    assert body["total"] == 5  # the past event is not counted
    assert body["pages"] == 3
    assert len(body["items"]) == 2
    assert body["items"][0]["title"] == "Event 0"  # soonest first

    assert client.get("/events?upcoming=false&size=50", headers=student).json()["total"] == 6
