"""Service for discovering external CLI configurations on the filesystem."""

from __future__ import annotations

import hashlib
import json
import os
import sqlite3
from pathlib import Path
from typing import Any

from sqlalchemy.orm import Session

from ..models.discovery import DiscoveredConfig
from ..models.provider import ProviderConfig
from ..schemas.discovery import DiscoveryImportRequest
from ..security import key_manager


_CLAUDE_DIR = Path.home() / ".claude"
_SETTINGS_PATH = _CLAUDE_DIR / "settings.json"
_PROJECTS_DIR = _CLAUDE_DIR / "projects"

_CC_SWITCH_DB = Path.home() / ".cc-switch" / "cc-switch.db"


def _read_json(path: Path) -> dict[str, Any] | None:
    """Safely read a JSON file."""
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None


def _decode_project_dir_name(name: str) -> str:
    r"""Convert a Claude project directory name back to an absolute path.

    Claude sanitises paths by replacing ``/`` and ``\`` with ``-``.
    On Windows the drive letter is preserved (e.g. ``C--Users-...`` → ``C:\Users\...``).
    Because ``_`` is also encoded as ``-``, we try a few heuristics and fall
    back to the simple decode if the path does not exist.
    """
    # Windows drive-letter pattern: X--... → X:\...
    if len(name) >= 3 and name[1:3] == "--" and name[0].isalpha():
        drive = name[0].upper()
        rest = name[3:]
        parts = rest.split("-")
        base = f"{drive}:\\" + "\\".join(parts)
        if os.path.isdir(base):
            return base
        # Try combinations where single dashes might have been underscores
        # We limit the search to avoid combinatorial explosion.
        for idx in range(len(parts) - 1, 0, -1):
            trial = f"{drive}:\\" + "\\".join(parts[:idx] + ["_".join(parts[idx:])])
            if os.path.isdir(trial):
                return trial
            # Also try merging two adjacent parts with underscore
            if idx >= 2:
                trial2 = f"{drive}:\\" + "\\".join(
                    parts[: idx - 1] + [f"{parts[idx - 1]}_{parts[idx]}"] + parts[idx + 1 :]
                )
                if os.path.isdir(trial2):
                    return trial2
        return base

    # POSIX-style
    parts = name.split("-")
    base = "/" + "/".join(parts)
    if os.path.isdir(base):
        return base
    for idx in range(len(parts) - 1, 0, -1):
        trial = "/" + "/".join(parts[:idx] + ["_".join(parts[idx:])])
        if os.path.isdir(trial):
            return trial
        if idx >= 2:
            trial2 = "/" + "/".join(
                parts[: idx - 1] + [f"{parts[idx - 1]}_{parts[idx]}"] + parts[idx + 1 :]
            )
            if os.path.isdir(trial2):
                return trial2
    return base


def _compute_hash(payload: dict[str, Any]) -> str:
    """Compute a stable SHA-256 hash of a JSON-serialisable dict."""
    canonical = json.dumps(payload, sort_keys=True, ensure_ascii=True, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def _build_cc_switch_candidates() -> list[dict[str, Any]]:
    """Scan cc-switch database and return candidate discovery payloads."""
    candidates: list[dict[str, Any]] = []
    if not _CC_SWITCH_DB.is_file():
        return candidates

    try:
        conn = sqlite3.connect(str(_CC_SWITCH_DB), timeout=5)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        cursor.execute(
            "SELECT id, app_type, name, settings_config FROM providers ORDER BY sort_index, name"
        )
        for row in cursor.fetchall():
            settings_config = json.loads(row["settings_config"] or "{}")
            env = settings_config.get("env") or {}
            app_type = row["app_type"]

            # Map app_type to CLI command
            cli_command = app_type
            # Derive model from env
            model = env.get("ANTHROPIC_MODEL") or env.get("OPENAI_MODEL") or env.get("GOOGLE_MODEL")
            # Derive API key from common env vars
            api_key = (
                env.get("ANTHROPIC_API_KEY")
                or env.get("ANTHROPIC_AUTH_TOKEN")
                or env.get("OPENAI_API_KEY")
                or env.get("GOOGLE_API_KEY")
            )

            payload = {
                "source_type": "cc_switch",
                "source_path": f"cc-switch:{row['app_type']}:{row['id']}",
                "proposed_name": f"{row['name']} ({app_type})",
                "proposed_cli_command": cli_command,
                "proposed_working_directory": "",
                "proposed_model": model,
                "proposed_api_key": api_key,
                "proposed_environment_vars": env,
                "proposed_arguments": [],
            }
            payload["source_hash"] = _compute_hash(payload)
            candidates.append(payload)
        conn.close()
    except Exception:
        # Silently ignore if DB is locked or corrupted
        pass

    return candidates


def _build_candidates() -> list[dict[str, Any]]:
    """Scan the filesystem and return a list of candidate discovery payloads."""
    candidates: list[dict[str, Any]] = []

    settings = _read_json(_SETTINGS_PATH)
    if settings is None:
        return candidates

    env = settings.get("env") or {}

    # Global settings candidate
    global_payload = {
        "source_type": "claude_settings",
        "source_path": str(_SETTINGS_PATH),
        "proposed_name": "Claude Code (global)",
        "proposed_cli_command": "claude",
        "proposed_working_directory": "",
        "proposed_model": env.get("ANTHROPIC_MODEL") or env.get("ANTHROPIC_DEFAULT_SONNET_MODEL"),
        "proposed_api_key": env.get("ANTHROPIC_API_KEY"),
        "proposed_environment_vars": env,
        "proposed_arguments": [],
    }
    global_payload["source_hash"] = _compute_hash(global_payload)
    candidates.append(global_payload)

    # Project candidates
    if _PROJECTS_DIR.is_dir():
        for project_entry in sorted(_PROJECTS_DIR.iterdir()):
            if not project_entry.is_dir():
                continue
            # Skip internal Claude worktrees / sessions that are not real project paths
            if "worktrees-agent-" in project_entry.name:
                continue
            # Skip paths with excessive dashes (usually indicate non-ASCII chars that were stripped)
            if "------" in project_entry.name:
                continue
            project_path = _decode_project_dir_name(project_entry.name)
            project_settings = _read_json(project_entry / "settings.json")
            if project_settings is not None and isinstance(project_settings, dict):
                project_env = project_settings.get("env") or {}
                merged_env = {**env, **project_env}
            else:
                merged_env = dict(env)

            payload = {
                "source_type": "claude_project",
                "source_path": str(project_entry),
                "proposed_name": Path(project_path).name or project_entry.name,
                "proposed_cli_command": "claude",
                "proposed_working_directory": project_path,
                "proposed_model": merged_env.get("ANTHROPIC_MODEL")
                or merged_env.get("ANTHROPIC_DEFAULT_SONNET_MODEL"),
                "proposed_api_key": merged_env.get("ANTHROPIC_API_KEY"),
                "proposed_environment_vars": merged_env,
                "proposed_arguments": [],
            }
            payload["source_hash"] = _compute_hash(payload)
            candidates.append(payload)

    return candidates


def _build_custom_scan_candidates(directory: str) -> list[dict[str, Any]]:
    """Recursively scan a user-specified directory for settings.json files."""
    candidates: list[dict[str, Any]] = []
    root = Path(directory)
    if not root.is_dir():
        return candidates

    # Common env keys that indicate an AI CLI config
    _AI_ENV_KEYS = {
        "ANTHROPIC_API_KEY",
        "ANTHROPIC_AUTH_TOKEN",
        "OPENAI_API_KEY",
        "DEEPSEEK_API_KEY",
        "KIMI_API_KEY",
        "GEMINI_API_KEY",
        "GOOGLE_API_KEY",
        "ANTHROPIC_MODEL",
        "OPENAI_MODEL",
        "GOOGLE_MODEL",
    }

    # Recursively find settings.json
    for path in root.rglob("settings.json"):
        data = _read_json(path)
        if not isinstance(data, dict):
            continue
        env = data.get("env") or {}
        if not isinstance(env, dict):
            continue
        # Only treat as candidate if it looks like an AI CLI config
        if not any(k in env for k in _AI_ENV_KEYS):
            continue

        parent = path.parent
        name = parent.name or path.name
        # Try to derive CLI command from nearby context or env
        cli_command = "claude"  # default guess
        if env.get("OPENAI_API_KEY") and not env.get("ANTHROPIC_API_KEY"):
            cli_command = "codex"
        if env.get("GOOGLE_API_KEY") or env.get("GEMINI_API_KEY"):
            cli_command = "gemini"

        model = env.get("ANTHROPIC_MODEL") or env.get("OPENAI_MODEL") or env.get("GOOGLE_MODEL")
        api_key = (
            env.get("ANTHROPIC_API_KEY")
            or env.get("ANTHROPIC_AUTH_TOKEN")
            or env.get("OPENAI_API_KEY")
            or env.get("GOOGLE_API_KEY")
        )

        payload = {
            "source_type": "custom_scan",
            "source_path": str(path),
            "proposed_name": name,
            "proposed_cli_command": cli_command,
            "proposed_working_directory": str(parent),
            "proposed_model": model,
            "proposed_api_key": api_key,
            "proposed_environment_vars": env,
            "proposed_arguments": [],
        }
        payload["source_hash"] = _compute_hash(payload)
        candidates.append(payload)

    # Also look for cc-switch databases
    for db_path in root.rglob("cc-switch.db"):
        try:
            conn = sqlite3.connect(str(db_path), timeout=5)
            conn.row_factory = sqlite3.Row
            cursor = conn.cursor()
            cursor.execute(
                "SELECT id, app_type, name, settings_config FROM providers ORDER BY sort_index, name"
            )
            for row in cursor.fetchall():
                settings_config = json.loads(row["settings_config"] or "{}")
                env = settings_config.get("env") or {}
                app_type = row["app_type"]
                cli_command = app_type
                model = (
                    env.get("ANTHROPIC_MODEL") or env.get("OPENAI_MODEL") or env.get("GOOGLE_MODEL")
                )
                api_key = (
                    env.get("ANTHROPIC_API_KEY")
                    or env.get("ANTHROPIC_AUTH_TOKEN")
                    or env.get("OPENAI_API_KEY")
                    or env.get("GOOGLE_API_KEY")
                )
                payload = {
                    "source_type": "custom_scan",
                    "source_path": f"cc-switch:{app_type}:{row['id']}:{db_path}",
                    "proposed_name": f"{row['name']} ({app_type})",
                    "proposed_cli_command": cli_command,
                    "proposed_working_directory": str(db_path.parent),
                    "proposed_model": model,
                    "proposed_api_key": api_key,
                    "proposed_environment_vars": env,
                    "proposed_arguments": [],
                }
                payload["source_hash"] = _compute_hash(payload)
                candidates.append(payload)
            conn.close()
        except Exception:
            pass

    return candidates


def scan_directory(db: Session, directory: str) -> list[DiscoveredConfig]:
    """Scan a user-specified directory and upsert discovery records."""
    candidates = _build_custom_scan_candidates(directory)
    newly_pending: list[DiscoveredConfig] = []

    for cand in candidates:
        existing = (
            db.query(DiscoveredConfig)
            .filter(DiscoveredConfig.source_path == cand["source_path"])
            .first()
        )
        if existing is None:
            record = DiscoveredConfig(
                source_type=cand["source_type"],
                source_path=cand["source_path"],
                source_hash=cand["source_hash"],
                proposed_name=cand["proposed_name"],
                proposed_cli_command=cand["proposed_cli_command"],
                proposed_working_directory=cand["proposed_working_directory"],
                proposed_model=cand["proposed_model"],
                proposed_api_key=key_manager.encrypt(cand["proposed_api_key"])
                if cand["proposed_api_key"]
                else None,
                proposed_environment_vars=cand["proposed_environment_vars"],
                proposed_arguments=cand["proposed_arguments"],
                status="pending",
            )
            db.add(record)
            db.commit()
            db.refresh(record)
            newly_pending.append(record)
        elif existing.source_hash != cand["source_hash"]:
            existing.source_hash = cand["source_hash"]
            existing.proposed_name = cand["proposed_name"]
            existing.proposed_cli_command = cand["proposed_cli_command"]
            existing.proposed_working_directory = cand["proposed_working_directory"]
            existing.proposed_model = cand["proposed_model"]
            existing.proposed_api_key = (
                key_manager.encrypt(cand["proposed_api_key"]) if cand["proposed_api_key"] else None
            )
            existing.proposed_environment_vars = cand["proposed_environment_vars"]
            existing.proposed_arguments = cand["proposed_arguments"]
            existing.status = "pending"
            existing.imported_provider_id = None
            db.commit()
            db.refresh(existing)
            newly_pending.append(existing)

    return newly_pending


def scan_claude_configs(db: Session) -> list[DiscoveredConfig]:
    """Scan filesystem for Claude configs and upsert discovery records.

    Returns the list of *newly pending* discoveries (excluding unchanged imported/dismissed).
    """
    candidates = _build_candidates() + _build_cc_switch_candidates()
    newly_pending: list[DiscoveredConfig] = []

    for cand in candidates:
        existing = (
            db.query(DiscoveredConfig)
            .filter(DiscoveredConfig.source_path == cand["source_path"])
            .first()
        )
        if existing is None:
            record = DiscoveredConfig(
                source_type=cand["source_type"],
                source_path=cand["source_path"],
                source_hash=cand["source_hash"],
                proposed_name=cand["proposed_name"],
                proposed_cli_command=cand["proposed_cli_command"],
                proposed_working_directory=cand["proposed_working_directory"],
                proposed_model=cand["proposed_model"],
                proposed_api_key=key_manager.encrypt(cand["proposed_api_key"])
                if cand["proposed_api_key"]
                else None,
                proposed_environment_vars=cand["proposed_environment_vars"],
                proposed_arguments=cand["proposed_arguments"],
                status="pending",
            )
            db.add(record)
            db.commit()
            db.refresh(record)
            newly_pending.append(record)
        elif existing.source_hash != cand["source_hash"]:
            existing.source_hash = cand["source_hash"]
            existing.proposed_name = cand["proposed_name"]
            existing.proposed_cli_command = cand["proposed_cli_command"]
            existing.proposed_working_directory = cand["proposed_working_directory"]
            existing.proposed_model = cand["proposed_model"]
            existing.proposed_api_key = (
                key_manager.encrypt(cand["proposed_api_key"]) if cand["proposed_api_key"] else None
            )
            existing.proposed_environment_vars = cand["proposed_environment_vars"]
            existing.proposed_arguments = cand["proposed_arguments"]
            existing.status = "pending"
            existing.imported_provider_id = None
            db.commit()
            db.refresh(existing)
            newly_pending.append(existing)

    # Auto-dismiss stale / internal records that should no longer appear
    stale = (
        db.query(DiscoveredConfig)
        .filter(
            DiscoveredConfig.status == "pending",
            (
                DiscoveredConfig.source_path.like("%worktrees-agent-%")
                | DiscoveredConfig.source_path.like("%------%")
            ),
        )
        .all()
    )
    for record in stale:
        record.status = "dismissed"
    if stale:
        db.commit()

    return newly_pending


def import_discovery(
    db: Session, discovery_id: int, overrides: DiscoveryImportRequest
) -> ProviderConfig:
    """Import a discovered config as a real ProviderConfig."""
    discovered = db.query(DiscoveredConfig).filter(DiscoveredConfig.id == discovery_id).first()
    if discovered is None:
        raise ValueError("Discovery record not found")

    name = overrides.name if overrides.name is not None else discovered.proposed_name
    cli_command = (
        overrides.cli_command
        if overrides.cli_command is not None
        else discovered.proposed_cli_command
    )
    working_directory = (
        overrides.working_directory
        if overrides.working_directory is not None
        else discovered.proposed_working_directory
    )
    arguments = (
        overrides.arguments if overrides.arguments is not None else discovered.proposed_arguments
    )
    environment_vars = (
        overrides.environment_vars
        if overrides.environment_vars is not None
        else discovered.proposed_environment_vars
    )
    model = overrides.model if overrides.model is not None else discovered.proposed_model
    api_key = (
        overrides.api_key
        if overrides.api_key is not None
        else (
            key_manager.decrypt(discovered.proposed_api_key)
            if discovered.proposed_api_key
            else None
        )
    )
    is_enabled = overrides.is_enabled if overrides.is_enabled is not None else True

    provider = ProviderConfig(
        name=name,
        cli_command=cli_command,
        working_directory=working_directory,
        arguments=arguments,
        environment_vars=environment_vars,
        model=model,
        api_key=key_manager.encrypt(api_key) if api_key else None,
        is_enabled=is_enabled,
    )
    db.add(provider)
    db.commit()
    db.refresh(provider)

    discovered.status = "imported"
    discovered.imported_provider_id = provider.id
    db.commit()

    return provider


def dismiss_discovery(db: Session, discovery_id: int) -> None:
    """Dismiss a discovered config so it is not re-prompted."""
    discovered = db.query(DiscoveredConfig).filter(DiscoveredConfig.id == discovery_id).first()
    if discovered is None:
        raise ValueError("Discovery record not found")
    discovered.status = "dismissed"
    db.commit()
