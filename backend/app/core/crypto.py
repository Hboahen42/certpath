"""Encryption of students' AI API keys at rest (Fernet: AES-128-CBC + HMAC-SHA256, from `cryptography`).

The encryption keys come from CERTPATH_KEY_ENCRYPTION_KEYS (comma-separated, newest first). MultiFernet encrypts
with the first and decrypts with any of them, so a key can be rotated by putting a new one in front and re-saving.
Plain API keys are only ever held in memory for the request that uses them.
"""
from __future__ import annotations

from functools import lru_cache
from collections.abc import Sequence

from cryptography.fernet import Fernet, InvalidToken, MultiFernet

from app.core.config import get_settings

HINT_LENGTH = 4


class KeyDecryptError(RuntimeError):
    """Stored ciphertext can't be decrypted (wrong/rotated-out encryption key or corrupted value)."""


class KeyCipher:
    def __init__(self, keys: Sequence[str]) -> None:
        if not keys:
            raise ValueError("At least one encryption key is required")
        self._fernet = MultiFernet([Fernet(key) for key in keys])

    def encrypt(self, api_key: str) -> str:
        return self._fernet.encrypt(api_key.encode()).decode()

    def decrypt(self, ciphertext: str) -> str:
        try:
            return self._fernet.decrypt(ciphertext.encode()).decode()
        except (InvalidToken, ValueError):
            raise KeyDecryptError("Stored key could not be decrypted") from None


def key_hint(api_key: str) -> str:
    """The last 4 characters, shown as "Saved key ending in ••7Q2x". Keys are much longer, so this reveals little."""
    return api_key[-HINT_LENGTH:]


@lru_cache(maxsize=1)
def get_key_cipher() -> KeyCipher:
    return KeyCipher(get_settings().key_encryption_keys)
