"""Process lifecycle manager for AI CLI providers.

Manages starting, stopping, and monitoring CLI processes using asyncio
subprocess. Also handles real-time log distribution via WebSocket.
"""

from __future__ import annotations

import asyncio
import os
import shutil
import signal
import subprocess
import sys
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Callable

from sqlalchemy.orm import Session

from ..adapters.base import GenericAdapter, ProviderInfo
from ..adapters.builtin import get_adapter
from ..database import SessionLocal
from ..models.instance import InstanceLog, ProviderInstance
from ..models.provider import ProviderConfig
from ..security import key_manager


@dataclass
class RunningProcess:
    """Tracks a running subprocess and its metadata."""

    instance_id: int
    process: asyncio.subprocess.Process
    stdout_task: asyncio.Task | None = None
    stderr_task: asyncio.Task | None = None


# Type for log callbacks: (instance_id, level, message)
LogCallback = Callable[[int, str, str], Any]


class ProcessManager:
    """Singleton manager for CLI subprocesses.

    Maintains an in-memory registry of running processes and provides
    methods to start, stop, and monitor them. Log messages are written
    to the database and optionally pushed to WebSocket listeners.
    """

    def __init__(self) -> None:
        self._processes: dict[int, RunningProcess] = {}
        self._log_callbacks: list[LogCallback] = []
        self._shutdown_flag = False

    def register_log_callback(self, callback: LogCallback) -> None:
        """Register a callback for log messages (used by WebSocket)."""
        self._log_callbacks.append(callback)

    def unregister_log_callback(self, callback: LogCallback) -> None:
        """Remove a log callback."""
        try:
            self._log_callbacks.remove(callback)
        except ValueError:
            pass

    # --- Logging ---

    def _emit_log(self, instance_id: int, level: str, message: str) -> None:
        """Emit a log entry: persist to DB + notify callbacks."""
        # Persist to database
        db = SessionLocal()
        try:
            log_entry = InstanceLog(
                instance_id=instance_id,
                level=level,
                message=message,
            )
            db.add(log_entry)
            db.commit()
        except Exception:
            pass  # Don't crash on logging errors
        finally:
            db.close()

        # Notify WebSocket callbacks
        for cb in self._log_callbacks:
            try:
                cb(instance_id, level, message)
            except Exception:
                pass

    # --- Process Lifecycle ---

    async def start(self, provider_id: int) -> int:
        """Start a provider by its config ID. Returns the new instance ID."""
        db = SessionLocal()
        try:
            config = db.query(ProviderConfig).filter(ProviderConfig.id == provider_id).first()
            if not config:
                raise ValueError(f"Provider config {provider_id} not found")

            # Decrypt API key if set
            api_key = key_manager.decrypt(config.api_key) if config.api_key else None

            # Require working directory at runtime if not set
            if not config.working_directory:
                raise ValueError("请先设置项目地址（工作目录）后再启动")

            info = ProviderInfo(
                name=config.name,
                cli_command=config.cli_command,
                working_directory=config.working_directory,
                arguments=config.arguments or [],
                environment_vars=config.environment_vars or {},
                model=config.model,
                api_key=api_key,
            )

            # Build command and environment
            adapter = get_adapter(config.cli_command)
            cmd = adapter.build_command(info)
            env = adapter.build_env(info)

            # Resolve command path (needed on Windows where asyncio.create_subprocess_exec
            # does not automatically check PATHEXT like subprocess.run does)
            if cmd:
                resolved = shutil.which(cmd[0])
                if resolved:
                    cmd[0] = resolved
                else:
                    raise FileNotFoundError(
                        f"CLI command '{cmd[0]}' not found in PATH. "
                        "Please install it or check your system PATH."
                    )

            # Create instance record
            instance = ProviderInstance(
                config_id=config.id,
                status="running",
                started_at=datetime.now(timezone.utc),
            )
            db.add(instance)
            db.commit()
            db.refresh(instance)

            self._emit_log(instance.id, "info", f"Starting: {' '.join(cmd)}")
            self._emit_log(instance.id, "info", f"Working directory: {info.working_directory}")

            # Determine working directory
            cwd = info.working_directory if info.working_directory else None
            if cwd and not os.path.isdir(cwd):
                cwd = None
                self._emit_log(instance.id, "warn", "Working directory not found, using current")

            # Spawn subprocess
            # On Windows, interactive CLI tools need a visible console window.
            # We use CREATE_NEW_CONSOLE so the user can interact with the process.
            if sys.platform == "win32":
                process = await asyncio.create_subprocess_exec(
                    *cmd,
                    stdin=None,
                    stdout=None,
                    stderr=None,
                    env=env,
                    cwd=cwd,
                    creationflags=subprocess.CREATE_NEW_CONSOLE,
                )
            else:
                process = await asyncio.create_subprocess_exec(
                    *cmd,
                    stdout=asyncio.subprocess.PIPE,
                    stderr=asyncio.subprocess.PIPE,
                    env=env,
                    cwd=cwd,
                )

            instance.pid = process.pid
            db.commit()

            # Track the running process
            running = RunningProcess(instance_id=instance.id, process=process)
            if sys.platform != "win32":
                running.stdout_task = asyncio.create_task(
                    self._read_stream(instance.id, process.stdout, "info")
                )
                running.stderr_task = asyncio.create_task(
                    self._read_stream(instance.id, process.stderr, "error")
                )
            self._processes[instance.id] = running

            # Monitor process exit
            asyncio.create_task(self._monitor_exit(instance.id, process))

            return instance.id

        except Exception as e:
            db.rollback()
            raise e
        finally:
            db.close()

    async def stop(self, instance_id: int) -> None:
        """Stop a running instance gracefully, then forcefully."""
        running = self._processes.get(instance_id)
        if not running:
            raise ValueError(f"Instance {instance_id} is not running")

        process = running.process
        self._emit_log(instance_id, "info", "Stopping process...")

        try:
            if sys.platform == "win32":
                process.terminate()
            else:
                process.send_signal(signal.SIGTERM)

            # Wait up to 5 seconds for graceful shutdown
            try:
                await asyncio.wait_for(process.wait(), timeout=5.0)
            except asyncio.TimeoutError:
                self._emit_log(instance_id, "warn", "Process didn't stop, force killing...")
                if sys.platform == "win32":
                    process.kill()
                else:
                    process.send_signal(signal.SIGKILL)
                await process.wait()

            self._emit_log(
                instance_id, "info", f"Process stopped (exit code: {process.returncode})"
            )

        except ProcessLookupError:
            self._emit_log(instance_id, "warn", "Process already exited")

        # Update database
        db = SessionLocal()
        try:
            instance = db.query(ProviderInstance).filter(ProviderInstance.id == instance_id).first()
            if instance:
                instance.status = "stopped"
                instance.stopped_at = datetime.now(timezone.utc)
                instance.exit_code = process.returncode
                db.commit()
        finally:
            db.close()

        # Clean up
        self._cleanup(instance_id)

    def get_status(self, instance_id: int) -> str | None:
        """Return the status of an instance, or None if not tracked."""
        running = self._processes.get(instance_id)
        if running:
            return "running"
        return None

    def list_instances(self) -> list[int]:
        """Return IDs of all tracked running instances."""
        return list(self._processes.keys())

    # --- Internal ---

    async def _read_stream(
        self, instance_id: int, stream: asyncio.StreamReader | None, level: str
    ) -> None:
        """Read lines from a process stream and emit them as logs."""
        if stream is None:
            return
        try:
            while True:
                line = await stream.readline()
                if not line:
                    break
                text = line.decode("utf-8", errors="replace").rstrip("\n").rstrip("\r")
                if text:
                    self._emit_log(instance_id, level, text)
        except Exception:
            pass

    async def _monitor_exit(self, instance_id: int, process: asyncio.subprocess.Process) -> None:
        """Wait for a process to exit and update its status."""
        try:
            await process.wait()
        except Exception:
            pass

        exit_code = process.returncode
        self._emit_log(instance_id, "info", f"Process exited with code {exit_code}")

        db = SessionLocal()
        try:
            instance = db.query(ProviderInstance).filter(ProviderInstance.id == instance_id).first()
            if instance:
                instance.status = "stopped" if exit_code == 0 else "error"
                instance.stopped_at = datetime.now(timezone.utc)
                instance.exit_code = exit_code
                db.commit()
        finally:
            db.close()

        self._cleanup(instance_id)

    def _cleanup(self, instance_id: int) -> None:
        """Remove a process from tracking and cancel its reader tasks."""
        running = self._processes.pop(instance_id, None)
        if running:
            for task in (running.stdout_task, running.stderr_task):
                if task and not task.done():
                    task.cancel()

    async def shutdown(self) -> None:
        """Stop all running processes and clean up."""
        self._shutdown_flag = True
        for instance_id in list(self._processes.keys()):
            try:
                await self.stop(instance_id)
            except Exception:
                pass


# Global singleton
process_manager = ProcessManager()
