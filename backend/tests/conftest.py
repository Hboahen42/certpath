import base64
import os
import sys
from pathlib import Path

# Make `app` importable as a package when pytest runs from the repo root or backend/.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

# `main.py` reads settings when imported. Tests use fixed fake values and never a real Supabase project or AI
# provider; set them before any test module imports `main` (backend/.env is not read for these).
TEST_ENCRYPTION_KEY = base64.urlsafe_b64encode(b"certpath-tests-only-encryption!!").decode()
os.environ["SUPABASE_URL"] = "http://supabase.test"
os.environ["SUPABASE_PUBLISHABLE_KEY"] = "test-publishable-key"
os.environ["ALLOWED_ORIGINS"] = "http://localhost:5173"
os.environ["CERTPATH_KEY_ENCRYPTION_KEYS"] = TEST_ENCRYPTION_KEY
for name in ("ANTHROPIC_BASE_URL", "ANTHROPIC_CUSTOM_HEADERS", "OPENAI_BASE_URL", "OPENAI_ORG_ID", "OPENAI_PROJECT_ID"):
    os.environ.pop(name, None)
