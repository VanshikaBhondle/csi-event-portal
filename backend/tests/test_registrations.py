def _register(client, event_id, headers):
    return client.post(f"/events/{event_id}/registrations", headers=headers)


def test_register_reduces_seats_left(client, make_student, make_event):
    student = make_student()
    event = make_event(seat_limit=3)
    assert _register(client, event["id"], student).status_code == 201
    assert client.get(f"/events/{event['id']}", headers=student).json()["seats_left"] == 2


def test_duplicate_registration_returns_409(client, make_student, make_event):
    student = make_student()
    event = make_event()
    assert _register(client, event["id"], student).status_code == 201
    res = _register(client, event["id"], student)
    assert res.status_code == 409
    assert "already registered" in res.json()["detail"]


def test_cannot_register_when_full(client, make_student, make_event):
    event = make_event(seat_limit=1)
    assert _register(client, event["id"], make_student("a@test.com")).status_code == 201
    res = _register(client, event["id"], make_student("b@test.com"))
    assert res.status_code == 409
    assert "full" in res.json()["detail"]


def test_cannot_register_for_past_event(client, make_student, past_event):
    res = _register(client, past_event.id, make_student())
    assert res.status_code == 400


def test_admin_cannot_register_as_student(client, admin_headers, make_event):
    event = make_event()
    assert _register(client, event["id"], admin_headers).status_code == 403


def test_students_only_see_and_cancel_their_own_registrations(client, make_student, make_event):
    alice = make_student("alice@test.com")
    bob = make_student("bob@test.com")
    event = make_event()
    alice_reg = _register(client, event["id"], alice).json()

    # Bob sees nothing and cannot cancel Alice's registration.
    assert client.get("/registrations/me", headers=bob).json() == []
    assert client.delete(f"/registrations/{alice_reg['id']}", headers=bob).status_code == 404

    mine = client.get("/registrations/me", headers=alice).json()
    assert len(mine) == 1 and mine[0]["event"]["id"] == event["id"]
    assert client.delete(f"/registrations/{alice_reg['id']}", headers=alice).status_code == 204
    assert client.get("/registrations/me", headers=alice).json() == []


def test_students_cannot_use_admin_endpoints(client, make_student, make_event):
    student = make_student()
    event = make_event()
    reg = _register(client, event["id"], student).json()
    assert client.get(f"/events/{event['id']}/registrations", headers=student).status_code == 403
    assert client.get(f"/events/{event['id']}/registrations/export", headers=student).status_code == 403
    assert client.patch(f"/registrations/{reg['id']}/attendance", json={"attended": True},
                        headers=student).status_code == 403
    assert client.get("/admin/stats", headers=student).status_code == 403


def test_attendance_stats_and_csv_export(client, admin_headers, make_student, make_event):
    event = make_event(seat_limit=5)
    reg_a = _register(client, event["id"], make_student("a@test.com", "Anil")).json()
    _register(client, event["id"], make_student("b@test.com", "=cmd()"))

    res = client.patch(f"/registrations/{reg_a['id']}/attendance", json={"attended": True}, headers=admin_headers)
    assert res.status_code == 200 and res.json()["attended"] is True

    registrants = client.get(f"/events/{event['id']}/registrations", headers=admin_headers).json()
    assert len(registrants) == 2

    stats = client.get("/admin/stats", headers=admin_headers).json()
    row = stats["events"][0]
    assert (row["registrations"], row["attended"], row["attendance_rate"]) == (2, 1, 50.0)
    assert stats["overall_attendance_rate"] == 50.0

    csv_res = client.get(f"/events/{event['id']}/registrations/export", headers=admin_headers)
    assert csv_res.status_code == 200
    assert csv_res.headers["content-type"].startswith("text/csv")
    lines = csv_res.text.strip().splitlines()
    assert lines[0].startswith("Registration ID,Name,Email")
    assert len(lines) == 3
    assert "'=cmd()" in csv_res.text  # formula injection neutralised


def test_seat_limit_cannot_drop_below_registrations(client, admin_headers, make_student, make_event):
    event = make_event(seat_limit=2)
    _register(client, event["id"], make_student("a@test.com"))
    _register(client, event["id"], make_student("b@test.com"))
    res = client.patch(f"/events/{event['id']}", json={"seat_limit": 1}, headers=admin_headers)
    assert res.status_code == 409


def test_deleting_event_removes_its_registrations(client, admin_headers, make_student, make_event):
    student = make_student()
    event = make_event()
    _register(client, event["id"], student)
    assert client.delete(f"/events/{event['id']}", headers=admin_headers).status_code == 204
    assert client.get("/registrations/me", headers=student).json() == []
