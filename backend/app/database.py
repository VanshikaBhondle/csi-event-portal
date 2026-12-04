from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .config import DATABASE_URL

IS_SQLITE = DATABASE_URL.startswith("sqlite")

engine = create_engine(
    DATABASE_URL,
    # SQLite connections are single-thread by default; FastAPI may use several threads.
    connect_args={"check_same_thread": False} if IS_SQLITE else {},
    pool_pre_ping=True,  # drops dead MySQL/TiDB connections instead of failing a request
    pool_recycle=280,
)

if IS_SQLITE:
    # SQLite ignores foreign keys (and ON DELETE CASCADE) unless switched on per connection.
    @event.listens_for(engine, "connect")
    def _enable_sqlite_fks(dbapi_conn, _record):
        dbapi_conn.execute("PRAGMA foreign_keys=ON")


SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    """FastAPI dependency: one session per request, always closed."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
