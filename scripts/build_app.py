#!/usr/bin/env python3
"""Build Claude Manager into a desktop app using PyInstaller."""

from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FRONTEND = ROOT / "frontend"
STATIC = ROOT / "src" / "claude_manager" / "static"
ENTRY = ROOT / "src" / "claude_manager" / "_frozen_main.py"
DIST = ROOT / "dist_app"
BUILD = ROOT / "build"


def build_frontend() -> None:
    """Run npm build for the frontend."""
    print(">>> Building frontend...")
    npm = "npm.cmd" if sys.platform == "win32" else "npm"
    if not (FRONTEND / "node_modules").exists():
        subprocess.run([npm, "install"], cwd=FRONTEND, check=True, shell=sys.platform == "win32")
    subprocess.run([npm, "run", "build"], cwd=FRONTEND, check=True, shell=sys.platform == "win32")
    print(">>> Frontend build complete.")


def ensure_icon() -> Path:
    """Generate a simple ICO if none exists."""
    icon_path = ROOT / "assets" / "icon.ico"
    if icon_path.exists():
        return icon_path
    icon_path.parent.mkdir(parents=True, exist_ok=True)
    from PIL import Image, ImageDraw

    img = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle([8, 8, 248, 248], radius=48, fill="#3b82f6")
    draw.text((52, 56), "CM", fill="white")
    img.save(icon_path, format="ICO", sizes=[(16, 16), (32, 32), (48, 48), (256, 256)])
    return icon_path


def build_app(console: bool = False) -> None:
    """Run the full PyInstaller build."""
    # Ensure package is importable by PyInstaller analysis
    print(">>> Installing package in editable mode...")
    subprocess.run(
        [sys.executable, "-m", "pip", "install", "-e", str(ROOT)],
        cwd=ROOT,
        check=True,
    )

    build_frontend()
    icon = ensure_icon()

    # Clean previous artefacts
    if DIST.exists():
        shutil.rmtree(DIST)
    if (ROOT / "ClaudeManager.spec").exists():
        os.remove(ROOT / "ClaudeManager.spec")

    sep = os.pathsep  # ';' on Windows, ':' on Unix
    cmd: list[str] = [
        sys.executable,
        "-m",
        "PyInstaller",
        "--name",
        "ClaudeManager",
        "--onedir",
        f"--icon={icon}",
        f"--distpath={DIST}",
        f"--workpath={BUILD}",
        f"--specpath={ROOT}",
        f"--paths={ROOT / 'src'}",
        str(ENTRY),
        # Embed built frontend
        f"--add-data={STATIC}{sep}claude_manager/static",
        # Ensure all package modules are pulled in
        "--collect-all",
        "claude_manager",
        # Uvicorn / FastAPI hidden imports
        "--hidden-import",
        "uvicorn.logging",
        "--hidden-import",
        "uvicorn.loops.auto",
        "--hidden-import",
        "uvicorn.loops.asyncio",
        "--hidden-import",
        "uvicorn.protocols.http.auto",
        "--hidden-import",
        "uvicorn.protocols.http.h11_impl",
        "--hidden-import",
        "uvicorn.protocols.websockets.auto",
        "--hidden-import",
        "uvicorn.protocols.websockets.websockets_impl",
        # DB + others
        "--hidden-import",
        "sqlalchemy.dialects.sqlite",
        "--hidden-import",
        "sqlalchemy.ext.baked",
        "--hidden-import",
        "httpx",
        "--hidden-import",
        "websockets",
        "--collect-all",
        "pystray",
        "--collect-all",
        "PIL",
    ]

    if not console:
        cmd.append("--windowed")

    # Exclude Qt bindings (not needed, and PyInstaller rejects multiple)
    cmd.extend(["--exclude-module", "PyQt5"])
    cmd.extend(["--exclude-module", "PySide6"])
    cmd.extend(["--exclude-module", "PyQt6"])

    print(">>> Running PyInstaller...")
    print(" ".join(cmd))
    subprocess.run(cmd, check=True)

    exe_name = "ClaudeManager.exe" if sys.platform == "win32" else "ClaudeManager"
    print(f">>> Build complete: {DIST / 'ClaudeManager' / exe_name}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Build Claude Manager desktop app")
    parser.add_argument(
        "--console",
        action="store_true",
        help="Keep the console window (useful for debugging)",
    )
    args = parser.parse_args()
    build_app(console=args.console)
