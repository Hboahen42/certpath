"""Backend configuration from environment variables (and `backend/.env` for local development).

Values are never printed or logged; a missing or invalid setting fails with an error that names the variable only.
"""
from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from cryptography.fernet import Fernet
from dotenv import load_dotenv

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"
DEFAULT_ALLOWED_ORIGINS = ("http://localhost:5173",)
DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-5"
DEFAULT_OPENAI_MODEL = "gpt-6.2-astra"
# Course lookups run on cheaper models (chat keeps the ones above): verified 2026-12-03, both support web search and
# structured outputs. Claude Sonnet 5.5 is $2/$10 per MTok vs Opus 5.5 $4/$20; gpt-5.4-mini $0.75/$4.50 vs
# gpt-6.2-astra $8/$40.
DEFAULT_ANTHROPIC_RESEARCH_MODEL = "claude-sonnet-5-5"
DEFAULT_OPENAI_RESEARCH_MODEL = "gpt-5.4-mini"

# Students bring their own API keys. These variables would make the provider SDKs send students' keys somewhere
# else or attach the server's own account to their requests, so the backend refuses to start with any of them set.
FORBIDDEN_PROVIDER_VARIABLES = (
    "ANTHROPIC_BASE_URL",
    "ANTHROPIC_CUSTOM_HEADERS",
    "OPENAI_BASE_URL",
    "OPENAI_ORG_ID",
    "OPENAI_PROJECT_ID",
)


class ConfigError(RuntimeError):
    """The backend can't start because a setting is missing or invalid."""


@dataclass(frozen=True)
class Settings:
    supabase_url: str
    supabase_publishable_key: str
    allowed_origins: tuple[str, ...]
    key_encryption_keys: tuple[str, ...] = ()
    anthropic_model: str = DEFAULT_ANTHROPIC_MODEL
    openai_model: str = DEFAULT_OPENAI_MODEL
    anthropic_research_model: str = DEFAULT_ANTHROPIC_RESEARCH_MODEL
    openai_research_model: str = DEFAULT_OPENAI_RESEARCH_MODEL
    # Optional. Lets the backend (never a student) save course research that all students share. Server-only: never
    # sent to the browser or used for a student's own data. Without it, shared results are read but not added to.
    supabase_secret_key: str | None = None


def _required(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise ConfigError(f"Missing required environment variable {name} (see backend/.env.example)")
    return value


def _origins(raw: str | None) -> tuple[str, ...]:
    if not raw or not raw.strip():
        return DEFAULT_ALLOWED_ORIGINS
    return tuple(origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip())


def _encryption_keys(raw: str) -> tuple[str, ...]:
    """Comma-separated Fernet keys, newest first (older ones still decrypt, for rotation)."""
    keys = tuple(key.strip() for key in raw.split(",") if key.strip())
    for index, key in enumerate(keys, start=1):
        try:
            Fernet(key)
        except ValueError:
            raise ConfigError(
                f"CERTPATH_KEY_ENCRYPTION_KEYS entry {index} is not a valid Fernet key (see backend/.env.example)"
            ) from None
    return keys


def _optional(name: str, default: str) -> str:
    value = os.environ.get(name, "").strip()
    return value or default


def load_settings() -> Settings:
    """Reads the environment. Real environment variables win over `backend/.env`."""
    load_dotenv(ENV_FILE, override=False)
    present = [name for name in FORBIDDEN_PROVIDER_VARIABLES if os.environ.get(name, "").strip()]
    if present:
        raise ConfigError(f"Unset {', '.join(present)}: CertPath uses each student's own AI key and provider defaults")

    url = _required("SUPABASE_URL").rstrip("/")
    if not url.startswith(("http://", "https://")):
        raise ConfigError("SUPABASE_URL must start with http:// or https://")
    return Settings(
        supabase_url=url,
        supabase_publishable_key=_required("SUPABASE_PUBLISHABLE_KEY"),
        allowed_origins=_origins(os.environ.get("ALLOWED_ORIGINS")),
        key_encryption_keys=_encryption_keys(_required("CERTPATH_KEY_ENCRYPTION_KEYS")),
        anthropic_model=_optional("ANTHROPIC_MODEL", DEFAULT_ANTHROPIC_MODEL),
        openai_model=_optional("OPENAI_MODEL", DEFAULT_OPENAI_MODEL),
        anthropic_research_model=_optional("ANTHROPIC_RESEARCH_MODEL", DEFAULT_ANTHROPIC_RESEARCH_MODEL),
        openai_research_model=_optional("OPENAI_RESEARCH_MODEL", DEFAULT_OPENAI_RESEARCH_MODEL),
        supabase_secret_key=os.environ.get("SUPABASE_SECRET_KEY", "").strip() or None,
    )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Settings for the running app, read once. Tests call `get_settings.cache_clear()` after changing env."""
    return load_settings()
