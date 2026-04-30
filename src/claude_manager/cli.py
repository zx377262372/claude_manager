"""CLI entry point for Claude Manager.

Provides the `claude-manager` command with a system tray icon.
"""

from __future__ import annotations

import asyncio
import sys
import threading
import webbrowser
from pathlib import Path
from typing import Annotated, Optional

import typer

app = typer.Typer(help="Claude Manager — manage AI CLI providers")


def _create_tray_icon(host: str, port: int) -> "pystray.Icon":  # type: ignore[name-defined]  # noqa: F821
    """Create the system tray icon with context menu."""
    import pystray
    from PIL import Image, ImageDraw

    # Generate a simple icon (a colored square with "CM" text)
    icon_image = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    draw = ImageDraw.Draw(icon_image)
    draw.rounded_rectangle([2, 2, 62, 62], radius=12, fill="#3b82f6")
    draw.text((13, 14), "CM", fill="white")

    url = f"http://{host}:{port}"

    def open_panel(icon, item) -> None:
        webbrowser.open(url)

    def start_all(icon, item) -> None:
        import httpx

        try:
            resp = httpx.get(f"http://{host}:{port}/api/providers")
            for p in resp.json():
                if p.get("is_enabled"):
                    try:
                        httpx.post(f"http://{host}:{port}/api/instances/{p['id']}/start")
                    except Exception:
                        pass
        except Exception:
            pass

    def stop_all(icon, item) -> None:
        import httpx

        try:
            resp = httpx.get(f"http://{host}:{port}/api/instances")
            for inst in resp.json():
                if inst.get("status") == "running":
                    try:
                        httpx.post(f"http://{host}:{port}/api/instances/{inst['id']}/stop")
                    except Exception:
                        pass
        except Exception:
            pass

    def quit_app(icon, item) -> None:
        # Stop all running instances first
        stop_all(icon, item)
        icon.stop()
        # Give a moment for cleanup
        import os

        os._exit(0)

    menu = pystray.Menu(
        pystray.MenuItem("打开管理面板", open_panel, default=True),
        pystray.Menu.SEPARATOR,
        pystray.MenuItem("启动所有 Provider", start_all),
        pystray.MenuItem("停止所有 Provider", stop_all),
        pystray.Menu.SEPARATOR,
        pystray.MenuItem("退出", quit_app),
    )

    return pystray.Icon("claude_manager", icon_image, "Claude Manager", menu)


def _run_tray(host: str, port: int) -> None:
    """Run the system tray icon (blocking call in a separate thread)."""
    icon = _create_tray_icon(host, port)
    icon.run()


@app.command()
def start(
    host: Annotated[
        str, typer.Option("--host", help="Host to bind to")
    ] = "127.0.0.1",
    port: Annotated[
        int, typer.Option("--port", help="Port to listen on")
    ] = 8765,
    no_tray: Annotated[
        bool, typer.Option("--no-tray", help="Disable system tray icon")
    ] = False,
    no_browser: Annotated[
        bool, typer.Option("--no-browser", help="Don't open browser automatically")
    ] = False,
) -> None:
    """Start the Claude Manager server."""
    import uvicorn

    from .config import settings

    # Override config from CLI
    settings.host = host
    settings.port = port

    url = f"http://{host}:{port}"

    print(f"  Claude Manager v0.1.0")
    print(f"  Server: {url}")
    print(f"  API Docs: {url}/docs")
    print(f"  Data: {settings.data_dir}")

    # Start tray in a separate thread
    if not no_tray:
        tray_thread = threading.Thread(
            target=_run_tray, args=(host, port), daemon=True
        )
        tray_thread.start()

    # Open browser
    if not no_browser:
        webbrowser.open(url)

    # Start the server
    uvicorn.run(
        "claude_manager.app:create_app",
        host=host,
        port=port,
        factory=True,
        log_level="info",
    )


if __name__ == "__main__":
    app()
