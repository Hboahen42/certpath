import pytest

from app.core import config


@pytest.fixture(autouse=True)
def no_env_file(monkeypatch, tmp_path):
    # Never read a developer's real backend/.env in tests.
    monkeypatch.setattr(config, "ENV_FILE", tmp_path / "missing.env")


def test_reads_required_values_and_trims_the_url(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "http://localhost:54321/")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "pk")
    monkeypatch.setenv("ALLOWED_ORIGINS", "http://localhost:5173, https://certpath.example/")
    settings = config.load_settings()
    assert settings.supabase_url == "http://localhost:54321"
    assert settings.allowed_origins == ("http://localhost:5173", "https://certpath.example")


def test_edge_case_origins_default_to_the_vite_dev_server(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "http://localhost:54321")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "pk")
    monkeypatch.delenv("ALLOWED_ORIGINS", raising=False)
    assert config.load_settings().allowed_origins == ("http://localhost:5173",)


def test_failure_missing_variable_is_named_but_no_value_is_shown(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "http://localhost:54321")
    monkeypatch.delenv("SUPABASE_PUBLISHABLE_KEY", raising=False)
    with pytest.raises(config.ConfigError, match="SUPABASE_PUBLISHABLE_KEY"):
        config.load_settings()


def test_reads_encryption_keys_and_model_defaults(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "http://localhost:54321")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "pk")
    settings = config.load_settings()
    assert len(settings.key_encryption_keys) == 1  # from conftest
    assert settings.anthropic_model == "claude-opus-5-5"
    assert settings.openai_model == "gpt-6.2-astra"


def test_failure_invalid_or_missing_encryption_key_is_named_not_shown(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "http://localhost:54321")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "pk")
    monkeypatch.setenv("CERTPATH_KEY_ENCRYPTION_KEYS", "not-a-fernet-key")
    with pytest.raises(config.ConfigError, match="CERTPATH_KEY_ENCRYPTION_KEYS entry 1") as caught:
        config.load_settings()
    assert "not-a-fernet-key" not in str(caught.value)
    monkeypatch.delenv("CERTPATH_KEY_ENCRYPTION_KEYS")
    with pytest.raises(config.ConfigError, match="CERTPATH_KEY_ENCRYPTION_KEYS"):
        config.load_settings()


def test_failure_provider_override_variables_stop_startup(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "http://localhost:54321")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "pk")
    monkeypatch.setenv("OPENAI_BASE_URL", "https://proxy.example")
    with pytest.raises(config.ConfigError, match="OPENAI_BASE_URL"):
        config.load_settings()


def test_failure_url_must_be_http(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "supabase.test")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "pk")
    with pytest.raises(config.ConfigError, match="http"):
        config.load_settings()
