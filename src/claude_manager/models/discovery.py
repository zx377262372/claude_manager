"""ORM model for discovered external configurations."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, Integer, String, Text, func
from sqlalchemy.dialects.sqlite import JSON
from sqlalchemy.orm import Mapped, mapped_column

from ..database import Base

if TYPE_CHECKING:
    pass


class DiscoveredConfig(Base):
    """An external configuration discovered on the filesystem (e.g. Claude Code settings).

    Tracks import state so unchanged configs are not re-prompted across restarts.
    """

    __tablename__ = "discovered_config"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    source_type: Mapped[str] = mapped_column(String(64), nullable=False)
    source_path: Mapped[str] = mapped_column(String(1024), nullable=False, unique=True)
    source_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    proposed_name: Mapped[str] = mapped_column(String(255), nullable=False)
    proposed_cli_command: Mapped[str] = mapped_column(String(512), nullable=False, default="claude")
    proposed_working_directory: Mapped[str] = mapped_column(
        String(1024), nullable=False, default=""
    )
    proposed_model: Mapped[str | None] = mapped_column(String(255), nullable=True)
    proposed_api_key: Mapped[str | None] = mapped_column(Text, nullable=True)
    proposed_environment_vars: Mapped[dict[str, str] | None] = mapped_column(JSON, nullable=True)
    proposed_arguments: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending")
    imported_provider_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    def __repr__(self) -> str:
        return f"<DiscoveredConfig id={self.id} source={self.source_path!r} status={self.status}>"
