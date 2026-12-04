from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import models  # noqa: F401  (registers the tables on Base.metadata)
from .config import FRONTEND_ORIGINS
from .database import Base, engine
from .routers import admin, auth, events, registrations


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Small project, so tables are created on startup instead of using Alembic migrations.
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="CSI Event Registration & Attendance API",
    version="1.0.0",
    description="Students register for chapter events; admins manage events, attendance and reports.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_credentials=False,  # we send the JWT in a header, not a cookie
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],  # lets the browser read the CSV filename
)


@app.exception_handler(RequestValidationError)
async def readable_validation_errors(_request: Request, exc: RequestValidationError):
    """Turn Pydantic's error list into one sentence the frontend can show as-is."""
    messages = []
    for err in exc.errors():
        field = ".".join(str(p) for p in err["loc"] if p not in ("body", "query", "path"))
        msg = err["msg"].removeprefix("Value error, ")
        messages.append(f"{field}: {msg}" if field else msg)
    return JSONResponse(status_code=422, content={"detail": "; ".join(messages)})


app.include_router(auth.router)
app.include_router(events.router)
app.include_router(registrations.router)
app.include_router(admin.router)


@app.get("/health", tags=["health"])
def health():
    return {"status": "ok"}
