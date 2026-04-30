"""Test fixtures and configuration."""

from __future__ import annotations

import os
import tempfile
from collections.abc import Generator
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from claude_manager.database import Base, get_db

# Import models to ensure they are registered with Base.metadata
import claude_manager.models.instance  # noqa: F401
import claude_manager.models.provider  # noqa: F401


@pytest.fixture(scope="session")
def test_engine():
    """Create a test SQLite engine."""
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def _set_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(bind=engine)
    return engine


@pytest.fixture
def db_session(test_engine) -> Generator[Session, None, None]:
    """Create a test database session with clean tables."""
    connection = test_engine.connect()
    transaction = connection.begin()
    session = Session(bind=connection)

    yield session

    session.close()
    transaction.rollback()
    connection.close()


@pytest.fixture
def client(db_session: Session) -> Generator[TestClient, None, None]:
    """Create a FastAPI test client with the test database."""
    from claude_manager.app import create_app

    app = create_app()

    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db

    with TestClient(app) as client:
        yield client


@pytest.fixture
def temp_key_file():
    """Create a temporary key file for encryption testing."""
    with tempfile.NamedTemporaryFile(delete=False) as f:
        from cryptography.fernet import Fernet

        f.write(Fernet.generate_key())
        key_path = Path(f.name)

    yield key_path

    key_path.unlink(missing_ok=True)
