"""Pydantic v2 schemas for every request body and response."""
from datetime import datetime, timezone
from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    PlainSerializer,
    field_validator,
)


def _to_utc_naive(value: datetime) -> datetime:
    """Accept any timezone from the client; store naive UTC. A naive input is treated as UTC."""
    if value.tzinfo is not None:
        value = value.astimezone(timezone.utc).replace(tzinfo=None)
    return value


def _as_utc_string(value: datetime) -> str:
    """Send datetimes back with an explicit 'Z' so the browser converts them to local time."""
    return value.replace(tzinfo=timezone.utc).isoformat().replace("+00:00", "Z")


UTCDateTimeIn = Annotated[datetime, AfterValidator(_to_utc_naive)]
UTCDateTimeOut = Annotated[datetime, PlainSerializer(_as_utc_string, return_type=str)]

Role = Literal["student", "admin"]


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------- Auth ----------
class UserCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100, examples=["Asha Verma"])
    email: EmailStr
    # bcrypt only uses the first 72 bytes, so longer passwords are rejected instead of silently cut.
    password: str = Field(min_length=8, max_length=72, examples=["password123"])

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 2:
            raise ValueError("Name must be at least 2 characters")
        return v

    @field_validator("email")
    @classmethod
    def lower_email(cls, v: str) -> str:
        return v.lower()


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)

    @field_validator("email")
    @classmethod
    def lower_email(cls, v: str) -> str:
        return v.lower()


class UserOut(ORMModel):
    id: int
    name: str
    email: EmailStr
    role: Role
    created_at: UTCDateTimeOut


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---------- Events ----------
class EventBase(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(default="", max_length=2000)
    venue: str = Field(min_length=2, max_length=200)
    event_date: UTCDateTimeIn
    seat_limit: int = Field(ge=1, le=10000)


class EventCreate(EventBase):
    pass


class EventUpdate(BaseModel):
    """Partial update (PATCH): only the fields you send are changed."""
    title: str | None = Field(default=None, min_length=3, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    venue: str | None = Field(default=None, min_length=2, max_length=200)
    event_date: UTCDateTimeIn | None = None
    seat_limit: int | None = Field(default=None, ge=1, le=10000)


class EventOut(BaseModel):
    id: int
    title: str
    description: str
    venue: str
    event_date: UTCDateTimeOut
    seat_limit: int
    created_by: int
    created_at: UTCDateTimeOut
    registered_count: int
    seats_left: int


class EventPage(BaseModel):
    items: list[EventOut]
    total: int
    page: int
    size: int
    pages: int


# ---------- Registrations ----------
class RegistrationOut(ORMModel):
    id: int
    user_id: int
    event_id: int
    attended: bool
    registered_at: UTCDateTimeOut


class EventSummary(ORMModel):
    id: int
    title: str
    venue: str
    event_date: UTCDateTimeOut


class MyRegistrationOut(ORMModel):
    id: int
    attended: bool
    registered_at: UTCDateTimeOut
    event: EventSummary


class RegistrantOut(BaseModel):
    registration_id: int
    user_id: int
    name: str
    email: str
    attended: bool
    registered_at: UTCDateTimeOut


class AttendanceUpdate(BaseModel):
    attended: bool


# ---------- Stats ----------
class EventStat(BaseModel):
    event_id: int
    title: str
    event_date: UTCDateTimeOut
    seat_limit: int
    registrations: int
    attended: int
    attendance_rate: float  # percentage, 0-100


class StatsOut(BaseModel):
    total_events: int
    total_registrations: int
    total_attended: int
    overall_attendance_rate: float
    events: list[EventStat]
