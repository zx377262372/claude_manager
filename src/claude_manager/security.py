"""API Key encryption using Fernet symmetric encryption."""

import base64
import os
from pathlib import Path

from cryptography.fernet import Fernet
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC


class KeyManager:
    """Manages encryption keys for securing API keys at rest.

    Uses a master key file (~/.claude_manager/key). If the file does not exist,
    a new Fernet key is generated automatically on first use.
    """

    def __init__(self, key_file: Path) -> None:
        self._key_file = key_file
        self._fernet: Fernet | None = None

    @property
    def fernet(self) -> Fernet:
        """Lazy-loaded Fernet instance."""
        if self._fernet is None:
            self._fernet = Fernet(self._load_or_create_key())
        return self._fernet

    def _load_or_create_key(self) -> bytes:
        """Load the key from file, or create a new one."""
        if self._key_file.exists():
            return self._key_file.read_bytes()
        key = Fernet.generate_key()
        self._key_file.parent.mkdir(parents=True, exist_ok=True)
        self._key_file.write_bytes(key)
        # Restrict permissions on Unix
        if os.name != "nt":
            self._key_file.chmod(0o600)
        return key

    def encrypt(self, plaintext: str) -> str:
        """Encrypt a plaintext string. Returns a base64-encoded ciphertext."""
        if not plaintext:
            return ""
        return self.fernet.encrypt(plaintext.encode()).decode()

    def decrypt(self, ciphertext: str) -> str:
        """Decrypt a base64-encoded ciphertext back to plaintext."""
        if not ciphertext:
            return ""
        return self.fernet.decrypt(ciphertext.encode()).decode()


# Singleton — instantiated at module level
from .config import settings  # noqa: E402

key_manager = KeyManager(settings.key_file)
