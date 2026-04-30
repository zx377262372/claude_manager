"""Pydantic schemas for ProviderInstance request/response."""

from __future__ import annotations

from datetime import datetime


from pydantic import BaseModel, ConfigDict


class InstanceResponse(BaseModel):
    """Schema returned for a provider instance."""

    id: int
    config_id: int
    config_name: str = ""
    cli_command: str = ""
    status: str  # running | stopped | error
    pid: int | None = None
    started_at: datetime | None = None
    stopped_at: datetime | None = None
    exit_code: int | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class LogResponse(BaseModel):
    """Schema for a single log entry."""

    id: int
    level: str
    message: str
    timestamp: datetime

    model_config = ConfigDict(from_attributes=True)


class StartRequest(BaseModel):
    """Request to start a provider instance with an optional working directory override."""

    working_directory: str | None = None
