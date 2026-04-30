"""WebSocket route for real-time log streaming."""

from __future__ import annotations

import asyncio
import json

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from ..database import SessionLocal
from ..models.instance import ProviderInstance
from ..services.process_manager import process_manager

router = APIRouter()


def _log_callback_factory(ws: WebSocket, instance_id: int):
    """Create a callback that sends log messages to a specific WebSocket."""

    async def on_log(msg_instance_id: int, level: str, message: str) -> None:
        if msg_instance_id != instance_id:
            return
        try:
            await ws.send_json(
                {
                    "type": "log",
                    "instance_id": msg_instance_id,
                    "level": level,
                    "message": message,
                }
            )
        except Exception:
            pass

    return on_log


@router.websocket("/ws/{instance_id}")
async def websocket_logs(websocket: WebSocket, instance_id: int) -> None:
    """WebSocket endpoint for real-time log streaming.

    Connects to ws://localhost:8765/ws/{instance_id} to receive
    live stdout/stderr output from a running provider instance.
    Sends an "exit" message when the process terminates.
    """
    await websocket.accept()

    # Verify instance exists
    db = SessionLocal()
    instance = db.query(ProviderInstance).filter(ProviderInstance.id == instance_id).first()
    db.close()

    if not instance:
        await websocket.send_json({"type": "error", "message": "Instance not found"})
        await websocket.close()
        return

    # Send initial status
    await websocket.send_json(
        {
            "type": "status",
            "instance_id": instance_id,
            "status": instance.status,
        }
    )

    # Register log callback
    callback = _log_callback_factory(websocket, instance_id)
    process_manager.register_log_callback(callback)

    try:
        # Keep connection alive and monitor instance
        while True:
            # Check if the instance is still running
            status = process_manager.get_status(instance_id)
            if status is None:
                # Instance is no longer tracked — it has stopped
                db2 = SessionLocal()
                inst = (
                    db2.query(ProviderInstance)
                    .filter(ProviderInstance.id == instance_id)
                    .first()
                )
                if inst:
                    await websocket.send_json(
                        {
                            "type": "exit",
                            "instance_id": instance_id,
                            "exit_code": inst.exit_code,
                            "status": inst.status,
                        }
                    )
                db2.close()
                break

            # Heartbeat
            await websocket.send_json({"type": "heartbeat"})
            await asyncio.sleep(3)

    except WebSocketDisconnect:
        pass
    finally:
        process_manager.unregister_log_callback(callback)
