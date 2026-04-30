"""Application service for provider business logic."""

from __future__ import annotations

from sqlalchemy.orm import Session

from ..models.provider import ProviderConfig
from ..schemas.provider import ProviderCreate
from ..security import key_manager


def create_provider(db: Session, data: ProviderCreate) -> ProviderConfig:
    """Create a new provider in the database."""
    provider = ProviderConfig(
        name=data.name,
        cli_command=data.cli_command,
        working_directory=data.working_directory,
        arguments=data.arguments,
        environment_vars=data.environment_vars,
        model=data.model,
        api_key=key_manager.encrypt(data.api_key) if data.api_key else None,
        is_enabled=data.is_enabled,
    )
    db.add(provider)
    db.commit()
    db.refresh(provider)
    return provider
