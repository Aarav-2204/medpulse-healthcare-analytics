import logging
from typing import Generator
from urllib.parse import urlparse

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import declarative_base, sessionmaker, Session

from .config import settings

logger = logging.getLogger("medpulse.database")

Base = declarative_base()

active_db_backend = "mysql"
active_db_note = "Connected to MySQL"


def _ensure_mysql_database(db_url: str) -> None:
    """Create the target MySQL database if it does not already exist."""
    parsed = urlparse(db_url)
    db_name = parsed.path.lstrip("/")
    if not db_name:
        return
    base_url = db_url.rsplit("/", 1)[0] + "/"
    tmp_engine = create_engine(base_url, pool_pre_ping=True, connect_args={"connect_timeout": 4})
    try:
        with tmp_engine.connect() as conn:
            conn.execute(
                text(
                    f"CREATE DATABASE IF NOT EXISTS `{db_name}` "
                    "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
                )
            )
            conn.commit()
    finally:
        tmp_engine.dispose()


def _create_app_engine() -> Engine:
    global active_db_backend, active_db_note

    db_url = settings.DATABASE_URL
    if db_url.startswith("mysql"):
        try:
            _ensure_mysql_database(db_url)
            mysql_engine = create_engine(
                db_url,
                pool_pre_ping=True,
                pool_recycle=1800,
                connect_args={"connect_timeout": 4},
            )
            with mysql_engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            active_db_backend = "mysql"
            active_db_note = "Connected to MySQL 8.0"
            logger.info("Using primary MySQL database.")
            return mysql_engine
        except Exception as exc:
            if not settings.USE_SQLITE_FALLBACK:
                raise RuntimeError(
                    f"MySQL connection failed and USE_SQLITE_FALLBACK=false: {exc}"
                ) from exc
            logger.warning(
                "MySQL unavailable (%s). Falling back to SQLite at %s",
                exc,
                settings.SQLITE_PATH,
            )
            active_db_backend = "sqlite"
            active_db_note = (
                "Local SQLite fallback active (configure MySQL password in backend/.env to switch)"
            )

    sqlite_url = (
        db_url
        if db_url.startswith("sqlite")
        else f"sqlite:///{settings.SQLITE_PATH}"
    )
    active_db_backend = "sqlite"
    if active_db_note == "Connected to MySQL":
        active_db_note = "SQLite database active"
    return create_engine(
        sqlite_url,
        connect_args={"check_same_thread": False},
    )


engine = _create_app_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a SQLAlchemy session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
