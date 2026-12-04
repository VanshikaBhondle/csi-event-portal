from fastapi import APIRouter, Depends
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from ..auth import require_admin
from ..database import get_db
from ..models import Event, Registration, User
from ..schemas import EventStat, StatsOut

router = APIRouter(prefix="/admin", tags=["admin"])


def _rate(attended: int, registered: int) -> float:
    return round(attended * 100 / registered, 1) if registered else 0.0


@router.get("/stats", response_model=StatsOut)
def stats(db: Session = Depends(get_db), _admin: User = Depends(require_admin)):
    """Registrations and attendance per event, computed in SQL with LEFT JOIN + GROUP BY."""
    attended_sum = func.coalesce(func.sum(case((Registration.attended.is_(True), 1), else_=0)), 0)
    stmt = (
        select(
            Event.id,
            Event.title,
            Event.event_date,
            Event.seat_limit,
            func.count(Registration.id).label("registrations"),
            attended_sum.label("attended"),
        )
        .outerjoin(Registration, Registration.event_id == Event.id)
        .group_by(Event.id, Event.title, Event.event_date, Event.seat_limit)
        .order_by(Event.event_date.asc())
    )
    events = [
        EventStat(
            event_id=row.id,
            title=row.title,
            event_date=row.event_date,
            seat_limit=row.seat_limit,
            registrations=int(row.registrations),
            attended=int(row.attended),
            attendance_rate=_rate(int(row.attended), int(row.registrations)),
        )
        for row in db.execute(stmt).all()
    ]
    total_reg = sum(e.registrations for e in events)
    total_att = sum(e.attended for e in events)
    return StatsOut(
        total_events=len(events),
        total_registrations=total_reg,
        total_attended=total_att,
        overall_attendance_rate=_rate(total_att, total_reg),
        events=events,
    )
