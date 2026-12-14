import logging
from typing import Generator, Optional
from urllib.parse import urlsplit, urlunsplit
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from app.core.config import settings

logger = logging.getLogger("uvicorn.error")

Base = declarative_base()


def normalize_database_url(db_url: Optional[str]) -> Optional[str]:
    """Normalize managed PostgreSQL URLs to use the installed psycopg (v3) driver."""
    if not db_url:
        return db_url
    cleaned = db_url.strip()
    if cleaned.startswith("postgres://"):
        return "postgresql+psycopg://" + cleaned[len("postgres://") :]
    if cleaned.startswith("postgresql://"):
        return "postgresql+psycopg://" + cleaned[len("postgresql://") :]
    return cleaned


def _redact_db_url(db_url: str) -> str:
    try:
        parts = urlsplit(db_url)
        if parts.password:
            user = parts.username or ""
            host = parts.hostname or ""
            port = f":{parts.port}" if parts.port else ""
            netloc = f"{user}:***@{host}{port}" if user else f"{host}{port}"
            return urlunsplit((parts.scheme, netloc, parts.path, parts.query, parts.fragment))
    except Exception:
        pass
    return "<database-url>"


def get_engine():
    db_url = normalize_database_url(settings.DATABASE_URL)

    if settings.is_production:
        if not db_url or not db_url.startswith("postgresql"):
            raise RuntimeError(
                "PostgreSQL DATABASE_URL is required in production (SQLite fallback is disabled)."
            )
        try:
            engine = create_engine(db_url, pool_pre_ping=True)
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            logger.info("Connected successfully to PostgreSQL database.")
            return engine
        except Exception as e:
            logger.error(f"PostgreSQL connection to {_redact_db_url(db_url)} failed: {e}")
            raise RuntimeError(f"PostgreSQL connection failed in production: {e}") from e

    if db_url and db_url.startswith("postgres"):
        try:
            # Attempt to initialize PostgreSQL engine with pool pre-ping
            engine = create_engine(db_url, pool_pre_ping=True)
            # Test connection
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            logger.info("Connected successfully to PostgreSQL database.")
            return engine
        except Exception as e:
            logger.warning(
                f"PostgreSQL connection to {_redact_db_url(db_url)} failed ({e}). "
                "Falling back to local SQLite database for development/testing."
            )

    # SQLite fallback (development/testing only)
    sqlite_url = "sqlite:///./adaptive_learning.db"
    return create_engine(
        sqlite_url,
        connect_args={"check_same_thread": False},
    )


engine = get_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    """
    FastAPI dependency that provides a transactional database session per request.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """Create all database tables on startup if they do not exist."""
    import app.models.models  # Ensure models are registered with Base metadata
    Base.metadata.create_all(bind=engine)
    _ensure_columns()


def _ensure_columns() -> None:
    """Tiny migration: add columns introduced after the first release to an existing database."""
    insp = inspect(engine)
    if "users" in insp.get_table_names():
        cols = {c["name"] for c in insp.get_columns("users")}
        if "password_hash" not in cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE users ADD COLUMN password_hash VARCHAR(255)"))
            logger.info("Migrated: added users.password_hash")
