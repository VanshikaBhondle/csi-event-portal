import csv
import io

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from ..auth import get_current_user, require_admin, require_student
from ..database import get_db
from ..models import Event, Registration, User, utcnow
from ..schemas import (
    AttendanceUpdate,
    MyRegistrationOut,
    RegistrantOut,
    RegistrationOut,
)
from .events import get_event_or_404

router = APIRouter(tags=["registrations"])


# ---------- Student actions ----------
@router.post(
    "/events/{event_id}/registrations",
    response_model=RegistrationOut,
    status_code=status.HTTP_201_CREATED,
)
def register_for_event(event_id: int, db: Session = Depends(get_db), student: User = Depends(require_student)):
    # Lock the event row (MySQL/TiDB) so two students can't take the last seat at the same time.
    # SQLite ignores FOR UPDATE but serialises writes anyway.
    event = db.scalar(select(Event).where(Event.id == event_id).with_for_update())
    if event is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Event not found.")
    if event.event_date <= utcnow():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "This event has already taken place.")

    already = db.scalar(
        select(Registration.id).where(Registration.event_id == event_id, Registration.user_id == student.id)
    )
    if already:
        raise HTTPException(status.HTTP_409_CONFLICT, "You are already registered for this event.")

    taken = db.scalar(select(func.count(Registration.id)).where(Registration.event_id == event_id)) or 0
    if taken >= event.seat_limit:
        raise HTTPException(status.HTTP_409_CONFLICT, "Sorry, this event is full.")

    registration = Registration(user_id=student.id, event_id=event_id)
    db.add(registration)
    try:
        db.commit()
    except IntegrityError:  # unique (user_id, event_id) caught a double-click race
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "You are already registered for this event.")
    db.refresh(registration)
    return registration


@router.get("/registrations/me", response_model=list[MyRegistrationOut])
def my_registrations(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    # Filtering by the logged-in user's id is what enforces data isolation.
    stmt = (
        select(Registration)
        .join(Event)
        .where(Registration.user_id == user.id)
        .options(selectinload(Registration.event))
        .order_by(Event.event_date.asc())
    )
    return db.scalars(stmt).all()


@router.delete("/registrations/{registration_id}", status_code=status.HTTP_204_NO_CONTENT)
def cancel_registration(registration_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    registration = db.get(Registration, registration_id)
    # Someone else's registration returns 404 (not 403) so ids of other students aren't revealed.
    if registration is None or registration.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Registration not found.")
    if registration.event.event_date <= utcnow():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "You can't cancel after the event has started.")
    db.delete(registration)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------- Admin actions ----------
def _registrants(db: Session, event_id: int) -> list[RegistrantOut]:
    stmt = (
        select(Registration, User)
        .join(User, User.id == Registration.user_id)
        .where(Registration.event_id == event_id)
        .order_by(User.name.asc())
    )
    return [
        RegistrantOut(
            registration_id=reg.id,
            user_id=u.id,
            name=u.name,
            email=u.email,
            attended=reg.attended,
            registered_at=reg.registered_at,
        )
        for reg, u in db.execute(stmt).all()
    ]


@router.get("/events/{event_id}/registrations", response_model=list[RegistrantOut])
def list_registrants(event_id: int, db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    get_event_or_404(db, event_id)
    return _registrants(db, event_id)


@router.patch("/registrations/{registration_id}/attendance", response_model=RegistrationOut)
def set_attendance(
    registration_id: int,
    data: AttendanceUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    registration = db.get(Registration, registration_id)
    if registration is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Registration not found.")
    registration.attended = data.attended
    db.commit()
    db.refresh(registration)
    return registration


def _safe_cell(value: str) -> str:
    """Stop CSV formula injection: Excel would execute a name like '=HYPERLINK(...)'."""
    return "'" + value if value[:1] in ("=", "+", "-", "@") else value


@router.get(
    "/events/{event_id}/registrations/export",
    response_class=Response,
    responses={200: {"content": {"text/csv": {}}, "description": "CSV file of registrants"}},
)
def export_registrants(event_id: int, db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    event = get_event_or_404(db, event_id)
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(["Registration ID", "Name", "Email", "Registered At (UTC)", "Attended"])
    for r in _registrants(db, event_id):
        writer.writerow([
            r.registration_id,
            _safe_cell(r.name),
            _safe_cell(r.email),
            r.registered_at.strftime("%Y-%m-%d %H:%M"),
            "Yes" if r.attended else "No",
        ])
    filename = f"event-{event.id}-registrants.csv"
    return Response(
        content=buffer.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
