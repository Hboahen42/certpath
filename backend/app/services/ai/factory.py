"""Builds the provider for a student's saved choice and key. A FastAPI dependency so tests can swap in fakes."""
from __future__ import annotations

from collections.abc import Callable

from fastapi import Depends

from app.core.config import Settings, get_settings
from app.services.ai.anthropic_provider import AnthropicProvider
from app.services.ai.base import AIProvider, ProviderName
from app.services.ai.openai_provider import OpenAIProvider

ProviderFactory = Callable[[ProviderName, str], AIProvider]


def build_provider(name: ProviderName, api_key: str, settings: Settings) -> AIProvider:
    if name == "anthropic":
        return AnthropicProvider(api_key, settings.anthropic_model, research_model=settings.anthropic_research_model)
    if name == "openai":
        return OpenAIProvider(api_key, settings.openai_model, research_model=settings.openai_research_model)
    raise ValueError(f"Unknown provider {name!r}")


def get_provider_factory(settings: Settings = Depends(get_settings)) -> ProviderFactory:
    return lambda name, api_key: build_provider(name, api_key, settings)
