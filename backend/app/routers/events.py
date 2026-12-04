import math

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..auth import get_current_user, require_admin
from ..database import get_db
from ..models import Event, Registration, User, utcnow
from ..schemas import EventCreate, EventOut, EventPage, EventUpdate

router = APIRouter(prefix="/events", tags=["events"])


def registered_count(db: Session, event_id: int) -> int:
    return db.scalar(select(func.count(Registration.id)).where(Registration.event_id == event_id)) or 0


def to_event_out(event: Event, count: int) -> EventOut:
    return EventOut(
        id=event.id,
        title=event.title,
        description=event.description or "",
        venue=event.venue,
        event_date=event.event_date,
        seat_limit=event.seat_limit,
        created_by=event.created_by,
        created_at=event.created_at,
        registered_count=count,
        seats_left=max(event.seat_limit - count, 0),
    )


def get_event_or_404(db: Session, event_id: int) -> Event:
    event = db.get(Event, event_id)
    if event is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Event not found.")
    return event


@router.get("", response_model=EventPage)
def list_events(
    page: int = Query(1, ge=1),
    size: int = Query(9, ge=1, le=50),
    upcoming: bool = Query(True, description="true = only future events (student view); false = all events"),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    filters = [Event.event_date > utcnow()] if upcoming else []
    total = db.scalar(select(func.count(Event.id)).where(*filters)) or 0

    # One query returns each event with its registration count (LEFT JOIN + GROUP BY).
    stmt = (
        select(Event, func.count(Registration.id))
        .outerjoin(Registration, Registration.event_id == Event.id)
        .where(*filters)
        # Group by every Event column so strict MySQL/TiDB (ONLY_FULL_GROUP_BY) accepts it.
        .group_by(*Event.__table__.columns)
        .order_by(Event.event_date.asc() if upcoming else Event.event_date.desc())
        .offset((page - 1) * size)
        .limit(size)
    )
    items = [to_event_out(event, count) for event, count in db.execute(stmt).all()]
    return EventPage(items=items, total=total, page=page, size=size, pages=max(math.ceil(total / size), 1))


@router.get("/{event_id}", response_model=EventOut)
def get_event(event_id: int, db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    event = get_event_or_404(db, event_id)
    return to_event_out(event, registered_count(db, event_id))


@router.post("", response_model=EventOut, status_code=status.HTTP_201_CREATED)
def create_event(data: EventCreate, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    if data.event_date <= utcnow():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Event date must be in the future.")
    event = Event(**data.model_dump(), created_by=admin.id)
    db.add(event)
    db.commit()
    db.refresh(event)
    return to_event_out(event, 0)


@router.patch("/{event_id}", response_model=EventOut)
def update_event(
    event_id: int, data: EventUpdate, db: Session = Depends(get_db), _admin: User = Depends(require_admin)
):
    event = get_event_or_404(db, event_id)
    changes = data.model_dump(exclude_unset=True, exclude_none=True)
    count = registered_count(db, event_id)

    # Only check the date if it actually changed, so admins can still fix typos on past events.
    new_date = changes.get("event_date")
    if new_date is not None and new_date != event.event_date and new_date <= utcnow():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Event date must be in the future.")
    if "seat_limit" in changes and changes["seat_limit"] < count:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"Seat limit cannot be lower than the {count} students already registered.",
        )

    for field, value in changes.items():
        setattr(event, field, value)
    db.commit()
    db.refresh(event)
    return to_event_out(event, count)


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(event_id: int, db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    event = get_event_or_404(db, event_id)
    db.delete(event)  # registrations are removed by the cascade
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
