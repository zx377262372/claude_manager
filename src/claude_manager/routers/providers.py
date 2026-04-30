"""Provider CRUD routes."""

from __future__ import annotations

import shutil
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models.provider import ProviderConfig
from ..schemas.provider import ProviderCreate, ProviderResponse, ProviderTestResult, ProviderUpdate
from ..security import key_manager

router = APIRouter(prefix="/api/providers", tags=["providers"])


def _model_to_response(provider: ProviderConfig) -> ProviderResponse:
    """Convert ORM model to response schema, masking API key."""
    return ProviderResponse(
        id=provider.id,
        name=provider.name,
        cli_command=provider.cli_command,
        working_directory=provider.working_directory,
        arguments=provider.arguments,
        environment_vars=provider.environment_vars,
        model=provider.model,
        is_enabled=provider.is_enabled,
        created_at=provider.created_at,
        updated_at=provider.updated_at,
        has_api_key=bool(provider.api_key),
    )


@router.get("", response_model=list[ProviderResponse])
def list_providers(db: Annotated[Session, Depends(get_db)]) -> list[ProviderResponse]:
    """List all configured providers."""
    providers = db.query(ProviderConfig).order_by(ProviderConfig.name).all()
    return [_model_to_response(p) for p in providers]


@router.get("/{provider_id}", response_model=ProviderResponse)
def get_provider(
    provider_id: int, db: Annotated[Session, Depends(get_db)]
) -> ProviderResponse:
    """Get a single provider by ID."""
    provider = db.query(ProviderConfig).filter(ProviderConfig.id == provider_id).first()
    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")
    return _model_to_response(provider)


@router.post("", response_model=ProviderResponse, status_code=status.HTTP_201_CREATED)
def create_provider(
    data: ProviderCreate, db: Annotated[Session, Depends(get_db)]
) -> ProviderResponse:
    """Create a new provider configuration."""
    # Check for duplicate name
    existing = db.query(ProviderConfig).filter(ProviderConfig.name == data.name).first()
    if existing:
        raise HTTPException(status_code=409, detail="Provider with this name already exists")

    provider = ProviderConfig(
        name=data.name,
        cli_command=data.cli_command,
        working_directory=data.working_directory,
        arguments=data.arguments or [],
        environment_vars=data.environment_vars or {},
        model=data.model,
        api_key=key_manager.encrypt(data.api_key) if data.api_key else None,
        is_enabled=data.is_enabled,
    )
    db.add(provider)
    db.commit()
    db.refresh(provider)
    return _model_to_response(provider)


@router.put("/{provider_id}", response_model=ProviderResponse)
def update_provider(
    provider_id: int,
    data: ProviderUpdate,
    db: Annotated[Session, Depends(get_db)],
) -> ProviderResponse:
    """Update an existing provider configuration."""
    provider = db.query(ProviderConfig).filter(ProviderConfig.id == provider_id).first()
    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")

    update_data = data.model_dump(exclude_unset=True)

    # Handle API key encryption separately
    if "api_key" in update_data:
        raw_key = update_data.pop("api_key")
        provider.api_key = key_manager.encrypt(raw_key) if raw_key else None

    # Handle name uniqueness
    if "name" in update_data and update_data["name"] != provider.name:
        existing = (
            db.query(ProviderConfig)
            .filter(ProviderConfig.name == update_data["name"])
            .first()
        )
        if existing:
            raise HTTPException(status_code=409, detail="Provider with this name already exists")

    for field, value in update_data.items():
        setattr(provider, field, value)

    db.commit()
    db.refresh(provider)
    return _model_to_response(provider)


@router.delete("/{provider_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_provider(
    provider_id: int, db: Annotated[Session, Depends(get_db)]
) -> None:
    """Delete a provider configuration."""
    provider = db.query(ProviderConfig).filter(ProviderConfig.id == provider_id).first()
    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")
    db.delete(provider)
    db.commit()


@router.post("/{provider_id}/test", response_model=ProviderTestResult)
def test_provider(
    provider_id: int, db: Annotated[Session, Depends(get_db)]
) -> ProviderTestResult:
    """Test whether a provider's CLI command is executable on the system."""
    provider = db.query(ProviderConfig).filter(ProviderConfig.id == provider_id).first()
    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")

    # Check if the command is a full path or just a name
    command = provider.cli_command.strip()

    # Try to locate the command
    found_path = shutil.which(command)
    if found_path:
        return ProviderTestResult(
            success=True,
            message=f"Command '{command}' found at {found_path}",
            command_path=found_path,
        )
    else:
        return ProviderTestResult(
            success=False,
            message=f"Command '{command}' not found in PATH. Make sure it is installed.",
        )
