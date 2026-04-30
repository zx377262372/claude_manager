"""Base adapter interface for CLI providers."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field


@dataclass
class ProviderInfo:
    """Structured representation of a provider's launch configuration."""

    name: str
    cli_command: str
    working_directory: str
    arguments: list[str] = field(default_factory=list)
    environment_vars: dict[str, str] = field(default_factory=dict)
    model: str | None = None
    api_key: str | None = None


class BaseAdapter(ABC):
    """Abstract base for CLI provider adapters.

    Adapters translate provider configurations into actual shell commands
    and environment variables. Subclass this to add built-in support for
    specific CLI tools (e.g., claude, codex, gemini).
    """

    @abstractmethod
    def build_command(self, info: ProviderInfo) -> list[str]:
        """Build the command line argument list for subprocess execution."""
        ...

    def build_env(self, info: ProviderInfo) -> dict[str, str]:
        """Build the environment variables for the subprocess."""
        import os

        env = os.environ.copy()
        env.update(info.environment_vars)
        if info.api_key:
            # Common API key env var patterns
            env.setdefault("ANTHROPIC_API_KEY", info.api_key)
            env.setdefault("OPENAI_API_KEY", info.api_key)
            env.setdefault("GEMINI_API_KEY", info.api_key)
        return env


class GenericAdapter(BaseAdapter):
    """Default adapter for any CLI command.

    Simply passes through the command and arguments as-is, adding --model
    if specified.
    """

    def build_command(self, info: ProviderInfo) -> list[str]:
        cmd = [info.cli_command]
        if info.model:
            cmd.extend(["--model", info.model])
        cmd.extend(info.arguments)
        return cmd
