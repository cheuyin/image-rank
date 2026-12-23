"""Engine + session factory construction from settings."""

from pathlib import Path

from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from evalrig.core.config import Settings
from evalrig.storage.models import Base


def make_session_factory(settings: Settings) -> sessionmaker:
    url = settings.database_url
    if url.startswith("sqlite:///./"):
        Path(url.removeprefix("sqlite:///./")).parent.mkdir(parents=True, exist_ok=True)
    kwargs: dict = (
        {"connect_args": {"check_same_thread": False}} if url.startswith("sqlite") else {}
    )
    if ":memory:" in url or url == "sqlite://":
        kwargs["poolclass"] = StaticPool
    engine = create_engine(url, **kwargs)

    @event.listens_for(engine, "connect")
    def _enable_fk(dbapi_connection, _record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine, expire_on_commit=False)
