"""FastAPI application factory."""

from __future__ import annotations

from contextlib import asynccontextmanager, suppress
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from .config import settings
from .database import SessionLocal, init_db


def _mounted_static(app: FastAPI) -> None:
    """Serve built static files and fallback to index.html for SPA routes."""
    static_dir = settings.static_dir
    if not (static_dir / "index.html").exists():
        return

    # Serve assets directory directly
    from fastapi.staticfiles import StaticFiles

    app.mount("/assets", StaticFiles(directory=str(static_dir / "assets")), name="assets")

    # Serve root-level static files (favicon, etc.) and SPA fallback
    @app.get("/{path:path}")
    async def serve_spa(path: str) -> FileResponse:
        if path.startswith("api/") or path.startswith("ws/"):
            raise HTTPException(status_code=404)
        file_path = static_dir / path
        if file_path.exists() and file_path.is_file():
            return FileResponse(file_path)
        return FileResponse(static_dir / "index.html")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan: initialize DB on startup."""
    init_db()
    # Scan for external Claude configs on every startup
    from .services.discovery import scan_claude_configs

    db = SessionLocal()
    try:
        scan_claude_configs(db)
    finally:
        db.close()
    yield


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    app = FastAPI(
        title="Claude Manager",
        version="0.1.0",
        description="Manage AI CLI providers with a web UI",
        lifespan=lifespan,
    )

    # CORS — open for local development
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Register API routers
    from .routers import discovery as discovery_router
    from .routers import fs as fs_router
    from .routers import instances as instances_router
    from .routers import providers as providers_router
    from .routers import ws as ws_router

    app.include_router(providers_router.router)
    app.include_router(instances_router.router)
    app.include_router(ws_router.router)
    app.include_router(discovery_router.router)
    app.include_router(fs_router.router)

    # Health check endpoint must be defined BEFORE static file mount,
    # otherwise StaticFiles mounted at / will intercept it.
    @app.get("/api/health")
    def api_health() -> dict:
        return {"service": "Claude Manager", "version": "0.1.0", "status": "ok"}

    # Mount static files (if built)
    _mounted_static(app)

    return app
