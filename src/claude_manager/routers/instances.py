"""Routes for managing provider instances (start, stop, status, logs)."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..database import get_db
from ..models.instance import InstanceLog, ProviderInstance
from ..models.provider import ProviderConfig
from ..schemas.instance import InstanceResponse, LogResponse, StartRequest
from ..services.process_manager import process_manager

router = APIRouter(prefix="/api/instances", tags=["instances"])


def _instance_to_response(instance: ProviderInstance) -> InstanceResponse:
    """Convert ORM model to response schema with config details."""
    return InstanceResponse(
        id=instance.id,
        config_id=instance.config_id,
        config_name=instance.config.name if instance.config else "",
        cli_command=instance.config.cli_command if instance.config else "",
        status=instance.status,
        pid=instance.pid,
        started_at=instance.started_at,
        stopped_at=instance.stopped_at,
        exit_code=instance.exit_code,
        created_at=instance.created_at,
    )


@router.get("", response_model=list[InstanceResponse])
def list_instances(
    db: Annotated[Session, Depends(get_db)],
    config_id: int | None = Query(None, description="Filter by provider config ID"),
) -> list[InstanceResponse]:
    """List all instances, optionally filtered by provider config."""
    q = db.query(ProviderInstance).order_by(ProviderInstance.created_at.desc())
    if config_id is not None:
        q = q.filter(ProviderInstance.config_id == config_id)

    # Refresh status from live process manager
    instances = q.all()
    for inst in instances:
        live_status = process_manager.get_status(inst.id)
        if live_status and inst.status != live_status:
            inst.status = live_status

    return [_instance_to_response(i) for i in instances]


@router.get("/{instance_id}", response_model=InstanceResponse)
def get_instance(
    instance_id: int, db: Annotated[Session, Depends(get_db)]
) -> InstanceResponse:
    """Get a single instance by ID."""
    instance = db.query(ProviderInstance).filter(ProviderInstance.id == instance_id).first()
    if not instance:
        raise HTTPException(status_code=404, detail="Instance not found")
    return _instance_to_response(instance)


@router.post("/{provider_id}/start", response_model=InstanceResponse, status_code=201)
async def start_instance(
    provider_id: int,
    request: StartRequest | None = None,
    db: Session = Depends(get_db),
) -> InstanceResponse:
    """Start a provider by its config ID."""
    # Verify provider exists
    provider = db.query(ProviderConfig).filter(ProviderConfig.id == provider_id).first()
    if not provider:
        raise HTTPException(status_code=404, detail="Provider not found")

    if not provider.is_enabled:
        raise HTTPException(status_code=400, detail="Provider is disabled")

    try:
        instance_id = await process_manager.start(provider_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to start provider: {e}")

    # Fetch and return the created instance
    instance = db.query(ProviderInstance).filter(ProviderInstance.id == instance_id).first()
    if not instance:
        raise HTTPException(status_code=500, detail="Instance created but not found")
    return _instance_to_response(instance)


@router.post("/{instance_id}/stop", response_model=InstanceResponse)
async def stop_instance(
    instance_id: int, db: Annotated[Session, Depends(get_db)]
) -> InstanceResponse:
    """Stop a running instance."""
    try:
        await process_manager.stop(instance_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

    db.expire_all()  # Refresh from DB after process manager updated it
    instance = db.query(ProviderInstance).filter(ProviderInstance.id == instance_id).first()
    if not instance:
        raise HTTPException(status_code=404, detail="Instance not found")
    return _instance_to_response(instance)


@router.get("/{instance_id}/logs", response_model=list[LogResponse])
def get_instance_logs(
    instance_id: int,
    db: Annotated[Session, Depends(get_db)],
    since: str | None = Query(None, description="ISO timestamp to filter logs after"),
    limit: int = Query(200, ge=1, le=1000),
) -> list[LogResponse]:
    """Get log entries for an instance."""
    q = (
        db.query(InstanceLog)
        .filter(InstanceLog.instance_id == instance_id)
        .order_by(InstanceLog.timestamp.asc())
    )
    if since:
        from datetime import datetime

        try:
            since_dt = datetime.fromisoformat(since)
            q = q.filter(InstanceLog.timestamp > since_dt)
        except ValueError:
            pass

    logs = q.limit(limit).all()
    return [
        LogResponse(id=log.id, level=log.level, message=log.message, timestamp=log.timestamp)
        for log in logs
    ]
