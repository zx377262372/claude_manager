"""ORM model for provider configuration."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, Integer, String, Text, func
from sqlalchemy.dialects.sqlite import JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..database import Base

if TYPE_CHECKING:
    from .instance import ProviderInstance


class ProviderConfig(Base):
    """A configured AI CLI provider.

    Stores all parameters needed to launch a CLI tool: command, working
    directory, arguments, environment variables, and an optional API key.
    """

    __tablename__ = "provider_config"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    cli_command: Mapped[str] = mapped_column(String(512), nullable=False)
    working_directory: Mapped[str] = mapped_column(String(1024), nullable=False, default="")
    arguments: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    environment_vars: Mapped[dict[str, str] | None] = mapped_column(JSON, nullable=True)
    model: Mapped[str | None] = mapped_column(String(255), nullable=True)
    api_key: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    # Relationships
    instances: Mapped[list[ProviderInstance]] = relationship(
        "ProviderInstance", back_populates="config", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<ProviderConfig id={self.id} name={self.name!r}>"
