"""Application configuration using Pydantic Settings."""

import sys
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


def _default_data_dir() -> Path:
    """Return the default data directory (~/.claude_manager)."""
    return Path.home() / ".claude_manager"


class Settings(BaseSettings):
    """Application settings, loadable from environment variables or .env file."""

    model_config = SettingsConfigDict(env_prefix="CM_", env_file=".env", env_file_encoding="utf-8")

    # Server
    host: str = "127.0.0.1"
    port: int = 8765

    # Data
    data_dir: Path = _default_data_dir()

    @property
    def database_url(self) -> str:
        """SQLite database URL (WAL mode enabled at engine level)."""
        self.data_dir.mkdir(parents=True, exist_ok=True)
        db_path = self.data_dir / "data.db"
        return f"sqlite:///{db_path}"

    @property
    def key_file(self) -> Path:
        """Path to the Fernet key file."""
        self.data_dir.mkdir(parents=True, exist_ok=True)
        return self.data_dir / "key"

    @property
    def static_dir(self) -> Path:
        """Path to the frontend static files directory."""
        if hasattr(sys, "_MEIPASS"):
            return Path(sys._MEIPASS) / "claude_manager" / "static"
        return Path(__file__).parent / "static"


settings = Settings()
