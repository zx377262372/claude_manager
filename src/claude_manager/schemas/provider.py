"""Pydantic schemas for ProviderConfig request/response."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field, model_validator


class ProviderCreate(BaseModel):
    """Schema for creating a new provider."""

    name: str = Field(..., min_length=1, max_length=255)
    cli_command: str = Field(..., min_length=1, max_length=512)
    working_directory: str = Field(default="", max_length=1024)
    arguments: list[str] = Field(default_factory=list)
    environment_vars: dict[str, str] = Field(default_factory=dict)
    model: str | None = Field(default=None, max_length=255)
    api_key: str | None = Field(default=None)
    is_enabled: bool = Field(default=True)


class ProviderUpdate(BaseModel):
    """Schema for updating an existing provider. All fields optional."""

    name: str | None = Field(default=None, min_length=1, max_length=255)
    cli_command: str | None = Field(default=None, min_length=1, max_length=512)
    working_directory: str | None = Field(default=None, max_length=1024)
    arguments: list[str] | None = None
    environment_vars: dict[str, str] | None = None
    model: str | None = Field(default=None, max_length=255)
    api_key: str | None = None
    is_enabled: bool | None = None


class ProviderResponse(BaseModel):
    """Schema returned to the client (never includes the raw API key)."""

    id: int
    name: str
    cli_command: str
    working_directory: str
    arguments: list[str] | None
    environment_vars: dict[str, str] | None
    model: str | None
    is_enabled: bool
    created_at: datetime
    updated_at: datetime
    # Masked API key presence indicator
    has_api_key: bool = False

    model_config = {"from_attributes": True}


class ProviderTestResult(BaseModel):
    """Result of testing a provider's CLI command."""

    success: bool
    message: str
    command_path: str | None = None
