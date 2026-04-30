"""Tests for process manager — integration tests requiring real DB."""

from __future__ import annotations

import pytest


@pytest.mark.asyncio
@pytest.mark.skip(reason="Process manager tests require a shared database connection")
async def test_start_stop():
    """Test starting and stopping a process (requires real DB setup)."""
    pass


@pytest.mark.skip(reason="Process manager tests require a shared database connection")
@pytest.mark.asyncio
async def test_start_nonexistent_provider():
    """Test starting a non-existent provider raises error."""
    pass
