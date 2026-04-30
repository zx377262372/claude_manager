"""Tests for the provider CRUD API."""

from __future__ import annotations


def test_api_root(client):
    """Test the API root endpoint."""
    resp = client.get("/api")
    assert resp.status_code == 200
    data = resp.json()
    assert data["service"] == "Claude Manager"


def test_create_provider(client):
    """Test creating a new provider."""
    resp = client.post(
        "/api/providers",
        json={
            "name": "Test Provider",
            "cli_command": "echo",
            "working_directory": "/tmp",
            "arguments": ["hello"],
            "environment_vars": {"DEBUG": "1"},
            "model": "test-model",
        },
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["name"] == "Test Provider"
    assert data["cli_command"] == "echo"
    assert data["working_directory"] == "/tmp"
    assert data["arguments"] == ["hello"]
    assert data["environment_vars"] == {"DEBUG": "1"}
    assert data["model"] == "test-model"
    assert data["is_enabled"] is True
    assert data["has_api_key"] is False
    assert "id" in data


def test_list_providers(client):
    """Test listing all providers."""
    # Create two providers
    client.post("/api/providers", json={"name": "P1", "cli_command": "cmd1"})
    client.post("/api/providers", json={"name": "P2", "cli_command": "cmd2"})

    resp = client.get("/api/providers")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 2


def test_get_provider(client):
    """Test getting a single provider."""
    create_resp = client.post(
        "/api/providers", json={"name": "Unique", "cli_command": "cmd"}
    )
    pid = create_resp.json()["id"]

    resp = client.get(f"/api/providers/{pid}")
    assert resp.status_code == 200
    assert resp.json()["name"] == "Unique"


def test_get_provider_not_found(client):
    """Test getting a non-existent provider."""
    resp = client.get("/api/providers/9999")
    assert resp.status_code == 404


def test_update_provider(client):
    """Test updating a provider."""
    create_resp = client.post(
        "/api/providers", json={"name": "ToUpdate", "cli_command": "cmd"}
    )
    pid = create_resp.json()["id"]

    resp = client.put(f"/api/providers/{pid}", json={"name": "Updated"})
    assert resp.status_code == 200
    assert resp.json()["name"] == "Updated"


def test_delete_provider(client):
    """Test deleting a provider."""
    create_resp = client.post(
        "/api/providers", json={"name": "ToDelete", "cli_command": "cmd"}
    )
    pid = create_resp.json()["id"]

    resp = client.delete(f"/api/providers/{pid}")
    assert resp.status_code == 204

    resp = client.get(f"/api/providers/{pid}")
    assert resp.status_code == 404


def test_duplicate_name(client):
    """Test that creating a provider with a duplicate name returns 409."""
    client.post("/api/providers", json={"name": "Dup", "cli_command": "cmd"})
    resp = client.post("/api/providers", json={"name": "Dup", "cli_command": "cmd2"})
    assert resp.status_code == 409


def test_provider_api_key_encryption(client):
    """Test that API key is encrypted and not returned in response."""
    resp = client.post(
        "/api/providers",
        json={"name": "WithKey", "cli_command": "cmd", "api_key": "secret123"},
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["has_api_key"] is True
    # The raw API key should NOT be in the response
    assert "api_key" not in data
