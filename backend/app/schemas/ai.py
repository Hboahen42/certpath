"""Request/response models for the AI endpoints. JSON uses camelCase (keyHint, verifiedAt) for the frontend."""
from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, SecretStr
from pydantic.alias_generators import to_camel

from app.services.ai.base import ProviderName


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")


class SaveKeyRequest(CamelModel):
    provider: ProviderName
    # SecretStr keeps the key out of repr(), logs and error output.
    api_key: SecretStr


class KeyStatus(CamelModel):
    """What the browser may know about the saved key: never the key or its ciphertext."""

    provider: ProviderName | None = None
    key_hint: str | None = None
    verified_at: datetime | None = None
