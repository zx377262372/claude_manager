# Changelog

All notable changes to this project will be documented in this file.

## [0.1.0] — 2026-05-06

### Added
- Initial release of Claude Manager.
- FastAPI backend with SQLite persistence and Fernet-encrypted API keys.
- React + Vite frontend with route-based navigation.
- Provider CRUD: create, edit, delete, test CLI path, and manage environment variables.
- Instance lifecycle: start, stop, and real-time status tracking.
- WebSocket-based log streaming per instance.
- Auto-discovery of Claude Code configs (`~/.claude/settings.json`, project-level configs).
- Auto-discovery of cc-switch database entries.
- Custom directory scan for `settings.json` files containing AI CLI configurations.
- Directory browser component for picking paths on the filesystem.
- System tray integration with pystray (open panel, start/stop all, quit).
- PyInstaller build script (`scripts/build_app.py`) for packaging into a desktop executable.
- Windowed-safe frozen entry point (`src/claude_manager/_frozen_main.py`).

### Fixed
- DiscoveryModal no longer hides when there are zero pending discoveries, allowing custom directory scans at any time.
- Fixed `uvicorn` string-import failure in PyInstaller builds by passing the app instance directly.

### Changed
- Improved `.gitignore` to exclude build artifacts, `__pycache__`, and generated static assets.

---

## Release Tag Format

Tags follow `v{major}.{minor}.{patch}`, e.g. `v0.1.0`.
