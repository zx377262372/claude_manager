"""API router for discovered external configurations."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..schemas.discovery import DiscoveryImportRequest, DiscoveryResponse, ScanRequest
from ..schemas.provider import ProviderResponse
from ..services.discovery import dismiss_discovery, import_discovery, scan_directory

router = APIRouter(prefix="/api/discovery", tags=["discovery"])


@router.post("/scan", response_model=list[DiscoveryResponse])
def scan_custom_directory(
    data: ScanRequest,
    db: Session = Depends(get_db),
) -> list:
    """Scan a user-specified directory for CLI configuration files."""
    return scan_directory(db, data.directory)


@router.get("/", response_model=list[DiscoveryResponse])
def list_pending_discoveries(db: Session = Depends(get_db)) -> list:
    """List all discovered configs that are still pending user action."""
    from ..models.discovery import DiscoveredConfig

    return (
        db.query(DiscoveredConfig)
        .filter(DiscoveredConfig.status == "pending")
        .order_by(DiscoveredConfig.created_at)
        .all()
    )


@router.post("/{discovery_id}/import", response_model=ProviderResponse)
def import_discovered_config(
    discovery_id: int,
    overrides: DiscoveryImportRequest,
    db: Session = Depends(get_db),
) -> ProviderResponse:
    """Import a discovered config as a real provider."""
    try:
        provider = import_discovery(db, discovery_id, overrides)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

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


@router.post("/{discovery_id}/dismiss")
def dismiss_discovered_config(
    discovery_id: int,
    db: Session = Depends(get_db),
) -> dict:
    """Dismiss a discovered config so it is never re-prompted (unless it changes)."""
    try:
        dismiss_discovery(db, discovery_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    return {"status": "dismissed"}
