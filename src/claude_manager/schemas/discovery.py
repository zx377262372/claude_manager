"""Pydantic schemas for discovered external configurations."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field


class DiscoveryResponse(BaseModel):
    """A discovered external configuration awaiting user confirmation."""

    id: int
    source_type: str
    source_path: str
    source_hash: str
    proposed_name: str
    proposed_cli_command: str
    proposed_working_directory: str
    proposed_model: str | None
    proposed_api_key: str | None
    proposed_environment_vars: dict[str, str] | None
    proposed_arguments: list[str] | None
    status: str
    imported_provider_id: int | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ScanRequest(BaseModel):
    """Request to scan a custom directory for CLI configurations."""

    directory: str = Field(min_length=1, max_length=2048)


class DiscoveryImportRequest(BaseModel):
    """User overrides when importing a discovered config as a provider."""

    name: str | None = Field(default=None, min_length=1, max_length=255)
    cli_command: str | None = Field(default=None, min_length=1, max_length=512)
    working_directory: str | None = Field(default=None, max_length=1024)
    arguments: list[str] | None = None
    environment_vars: dict[str, str] | None = None
    model: str | None = Field(default=None, max_length=255)
    api_key: str | None = None
    is_enabled: bool | None = None
