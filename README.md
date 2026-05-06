# Claude Manager

A local desktop application to manage AI CLI providers (Claude Code, Codex, Gemini CLI, etc.) with a web-based UI and system tray integration.

[![Python 3.10+](https://img.shields.io/badge/python-3.10+-blue.svg)](https://www.python.org/downloads/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

---

## Features

- **Provider Management** — Add, edit, and organize multiple AI CLI providers with custom environment variables, working directories, and CLI arguments.
- **Instance Control** — Start and stop provider instances individually or in batch, with real-time status tracking.
- **Log Streaming** — View live logs via WebSocket for each running instance.
- **Auto-Discovery** — Automatically scan common config locations (`~/.claude/settings.json`, cc-switch databases) for existing CLI configurations.
- **Custom Directory Scan** — Scan any directory recursively for `settings.json` files containing AI CLI configs.
- **System Tray** — Minimize to tray; open the panel, start/stop all providers, or quit from the tray menu.
- **Desktop App** — Package everything into a single executable with PyInstaller (Windows `.exe` supported).

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Backend | Python 3.10+, FastAPI, SQLAlchemy, Uvicorn |
| Frontend | React 19, TypeScript, Vite |
| Desktop | PyInstaller, pystray, Pillow |
| Database | SQLite (with WAL mode) |

---

## Installation

### Prerequisites

- Python >= 3.10
- Node.js >= 18 (for frontend development)
- npm

### Clone & Setup

```bash
git clone https://github.com/zx377262372/claude_manager.git
cd claude_manager

# Install Python package in editable mode
pip install -e ".[dev]"

# Install frontend dependencies
cd frontend
npm install
```

---

## Development

### Start the Backend

```bash
# From project root
claude-manager start
```

The server starts at `http://127.0.0.1:8765` by default.

Options:
```bash
claude-manager start --host 0.0.0.0 --port 8080 --no-tray --no-browser
```

### Start the Frontend (Dev Mode)

```bash
cd frontend
npm run dev
```

The Vite dev server proxies `/api` and `/ws` to the backend automatically.

### Code Quality

```bash
# Format Python code
ruff format src/

# Type-check Python
mypy src/

# Lint frontend (optional)
cd frontend && npm run lint
```

---

## Building the Desktop App

Build a standalone executable with the frontend embedded:

```bash
python scripts/build_app.py
```

The output is placed in `dist_app/ClaudeManager/`:
```
dist_app/
└── ClaudeManager/
    ├── ClaudeManager.exe   # Main executable
    └── _internal/          # Bundled Python runtime & assets
```

**Debug mode** (keeps console window):
```bash
python scripts/build_app.py --console
```

---

## Usage

1. **Launch** the app — double-click `ClaudeManager.exe` (or run `claude-manager start`).
2. **Browser opens** automatically to the management panel.
3. **Scan for configs** — click "扫描新配置" on the Overview page to auto-detect existing Claude/cc-switch configs.
4. **Scan custom directory** — click "扫描指定目录", enter a path, and browse for `settings.json` files.
5. **Manage providers** — add, edit, start, stop, and view logs from the Providers page.
6. **System tray** — the app stays running in the tray after closing the browser window.

---

## Project Structure

```
claude_manager/
├── assets/                     # Build assets (icons)
├── frontend/                   # React + Vite frontend
│   ├── src/
│   │   ├── api/               # API client & types
│   │   ├── components/        # Reusable UI components
│   │   ├── pages/             # Route-level pages
│   │   └── App.tsx            # Root component
│   └── vite.config.ts         # Build config (output to ../src/claude_manager/static)
├── scripts/
│   └── build_app.py           # PyInstaller build script
├── src/
│   └── claude_manager/        # Python backend package
│       ├── adapters/          # Provider adapter interfaces
│       ├── models/            # SQLAlchemy ORM models
│       ├── routers/           # FastAPI API routes
│       ├── schemas/           # Pydantic request/response models
│       ├── services/          # Business logic (discovery, process management)
│       ├── static/            # Embedded frontend build output (generated)
│       ├── _frozen_main.py    # PyInstaller entry point
│       ├── app.py             # FastAPI app factory
│       ├── cli.py             # CLI commands (typer)
│       ├── config.py          # Settings (pydantic-settings)
│       ├── database.py        # DB engine & session
│       └── security.py        # Fernet encryption for API keys
├── pyproject.toml
└── README.md
```

---

## Configuration

Environment variables (all prefixed with `CM_`):

| Variable | Default | Description |
|----------|---------|-------------|
| `CM_HOST` | `127.0.0.1` | Server bind host |
| `CM_PORT` | `8765` | Server port |
| `CM_DATA_DIR` | `~/.claude_manager` | Data directory (SQLite DB + encryption key) |

You can also create a `.env` file in the project root.

---

## Security Notes

- API keys are encrypted at rest using Fernet (AES-128-CBC + HMAC) with a key stored in `~/.claude_manager/key`.
- The app runs locally; CORS is open for `localhost` development.
- **Do not** commit `.env` files or the `key` file.

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

---

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for version history.

---

## License

[MIT](LICENSE)
