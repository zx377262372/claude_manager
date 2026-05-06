"""Frozen entry point for PyInstaller (windowed-safe)."""

import os
import sys


def _fix_stdio() -> None:
    """Redirect None stdio to devnull so uvicorn/Typer don't crash."""
    if sys.stdout is None:
        sys.stdout = open(os.devnull, "w", encoding="utf-8")
    if sys.stderr is None:
        sys.stderr = open(os.devnull, "w", encoding="utf-8")


def main() -> None:
    _fix_stdio()

    # Ensure PyInstaller _internal dir is on sys.path so direct imports work
    if hasattr(sys, "_MEIPASS"):
        meipass = sys._MEIPASS
        if meipass not in sys.path:
            sys.path.insert(0, meipass)

    import threading
    import webbrowser

    import uvicorn

    from claude_manager.app import create_app
    from claude_manager.cli import _run_tray

    host, port = "127.0.0.1", 8765
    url = f"http://{host}:{port}"

    # System tray
    tray_thread = threading.Thread(target=_run_tray, args=(host, port), daemon=True)
    tray_thread.start()

    # Open browser
    webbrowser.open(url)

    # Start server with app instance (avoids uvicorn string-import issues in frozen builds)
    uvicorn.run(create_app(), host=host, port=port, log_level="info")


if __name__ == "__main__":
    main()
