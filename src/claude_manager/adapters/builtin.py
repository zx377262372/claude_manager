"""Built-in adapters for known CLI providers."""

from __future__ import annotations

from .base import BaseAdapter, GenericAdapter, ProviderInfo


class ClaudeCodeAdapter(BaseAdapter):
    """Adapter for the Claude Code CLI."""

    def build_command(self, info: ProviderInfo) -> list[str]:
        cmd = [info.cli_command]
        if info.model:
            cmd.extend(["--model", info.model])
        cmd.extend(info.arguments)
        return cmd


class CodexAdapter(BaseAdapter):
    """Adapter for the Codex CLI."""

    def build_command(self, info: ProviderInfo) -> list[str]:
        cmd = [info.cli_command]
        if info.model:
            cmd.extend(["--model", info.model])
        cmd.extend(info.arguments)
        return cmd


class GeminiAdapter(BaseAdapter):
    """Adapter for the Gemini CLI."""

    def build_command(self, info: ProviderInfo) -> list[str]:
        cmd = [info.cli_command]
        if info.model:
            cmd.extend(["--model", info.model])
        cmd.extend(info.arguments)
        return cmd


# Registry mapping common CLI names to adapters
_adapter_registry: dict[str, type[BaseAdapter]] = {
    "claude": ClaudeCodeAdapter,
    "claude-code": ClaudeCodeAdapter,
    "codex": CodexAdapter,
    "gemini": GeminiAdapter,
    "gemini-cli": GeminiAdapter,
}


def get_adapter(cli_command: str) -> BaseAdapter:
    """Return the appropriate adapter for a CLI command, or GenericAdapter as fallback."""
    # Extract the base name (first word, with or without path)
    base_name = cli_command.split("/")[-1].split("\\")[-1].lower()
    if base_name in _adapter_registry:
        return _adapter_registry[base_name]()
    return GenericAdapter()
