"""ORM models for provider instances and logs."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..database import Base

if TYPE_CHECKING:
    from .provider import ProviderConfig


class ProviderInstance(Base):
    """A running (or stopped) instance of a ProviderConfig."""

    __tablename__ = "provider_instance"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    config_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("provider_config.id", ondelete="CASCADE"), nullable=False
    )
    status: Mapped[str] = mapped_column(
        String(20), default="stopped", nullable=False
    )  # running | stopped | error
    pid: Mapped[int | None] = mapped_column(Integer, nullable=True)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    stopped_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    exit_code: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    # Relationships
    config: Mapped[ProviderConfig] = relationship("ProviderConfig", back_populates="instances")
    logs: Mapped[list[InstanceLog]] = relationship(
        "InstanceLog", back_populates="instance", cascade="all, delete-orphan"
    )

    def __repr__(self) -> str:
        return f"<ProviderInstance id={self.id} status={self.status!r}>"


class InstanceLog(Base):
    """A log entry produced by a running ProviderInstance."""

    __tablename__ = "instance_log"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    instance_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("provider_instance.id", ondelete="CASCADE"), nullable=False
    )
    level: Mapped[str] = mapped_column(
        String(10), default="info", nullable=False
    )  # info | warn | error
    message: Mapped[str] = mapped_column(Text, nullable=False)
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    # Relationships
    instance: Mapped[ProviderInstance] = relationship("ProviderInstance", back_populates="logs")

    def __repr__(self) -> str:
        return f"<InstanceLog id={self.id} level={self.level!r}>"
