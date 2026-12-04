"""Opt-in integration test: the key store against the LOCAL Supabase stack (never the cloud).

Skipped unless CERTPATH_LOCAL_DB_TEST=1. Run (PowerShell, repo root) with the local stack started:
  $env:CERTPATH_LOCAL_DB_TEST='1'; $env:LOCAL_SUPABASE_URL='http://127.0.0.1:54321'
  $env:LOCAL_SUPABASE_ANON_KEY='<ANON_KEY>'; $env:LOCAL_SUPABASE_SERVICE_ROLE_KEY='<SERVICE_ROLE_KEY>'   (npx supabase status -o env)
  backend\\.venv\\Scripts\\python.exe -m pytest backend\\tests\\test_local_db_keys.py -v
The service role key only creates and deletes the two throwaway test users.
"""
import asyncio
import os
import time

import httpx
import pytest
from postgrest import AsyncPostgrestClient

from app.core.crypto import get_key_cipher, key_hint
from app.services.ai_key_store import PostgrestAiKeyStore

URL = os.environ.get("LOCAL_SUPABASE_URL", "")
ENABLED = os.environ.get("CERTPATH_LOCAL_DB_TEST") == "1" and URL.startswith(("http://127.0.0.1:", "http://localhost:"))
pytestmark = pytest.mark.skipif(not ENABLED, reason="set CERTPATH_LOCAL_DB_TEST=1 and LOCAL_SUPABASE_* (local stack only)")

API_KEY = "sk-ant-api03-LOCALtestKEYlocalTESTkeyLOCALtest-q7Z2"
PASSWORD = "local-test-Password1!"


def admin_headers():
    key = os.environ["LOCAL_SUPABASE_SERVICE_ROLE_KEY"]
    return {"apikey": key, "Authorization": f"Bearer {key}"}


def create_user(label):
    email = f"keys-{label}-{int(time.time() * 1000)}@example.test"
    response = httpx.post(f"{URL}/auth/v1/admin/users", headers=admin_headers(),
                          json={"email": email, "password": PASSWORD, "email_confirm": True})
    response.raise_for_status()
    token = httpx.post(f"{URL}/auth/v1/token?grant_type=password",
                       headers={"apikey": os.environ["LOCAL_SUPABASE_ANON_KEY"]},
                       json={"email": email, "password": PASSWORD}).json()["access_token"]
    return response.json()["id"], token


def store_for(token):
    client = AsyncPostgrestClient(f"{URL}/rest/v1", headers={"apikey": os.environ["LOCAL_SUPABASE_ANON_KEY"]})
    client.auth(token)
    return client, PostgrestAiKeyStore(client)


@pytest.fixture
def students():
    a, b = create_user("a"), create_user("b")
    yield a, b
    for user_id, _ in (a, b):
        httpx.delete(f"{URL}/auth/v1/admin/users/{user_id}", headers=admin_headers())


def test_save_read_delete_as_the_student_and_never_plaintext(students):
    (a_id, a_token), (b_id, b_token) = students

    async def run():
        a_client, a_store = store_for(a_token)
        b_client, b_store = store_for(b_token)
        try:
            cipher = get_key_cipher()
            saved = await a_store.save(a_id, "anthropic", cipher.encrypt(API_KEY), key_hint(API_KEY))
            assert saved.provider == "anthropic" and saved.key_hint == "q7Z2"
            row = (await a_client.from_("ai_credentials").select("*").execute()).data[0]
            assert API_KEY not in str(row)                       # the database only ever sees ciphertext
            assert cipher.decrypt(row["key_ciphertext"]) == API_KEY

            replaced = await a_store.save(a_id, "openai", cipher.encrypt(API_KEY + "X"), "q2ZX")
            assert replaced.provider == "openai"                  # upsert replaced, no duplicate row
            assert len((await a_client.from_("ai_credentials").select("user_id").execute()).data) == 1

            assert await b_store.get(a_id) is None                # RLS: B can't read A's key
            assert await b_store.get(b_id) is None
            await b_store.delete(a_id)                            # and can't delete it
            assert (await a_store.get(a_id)) is not None

            await a_store.delete(a_id)
            assert await a_store.get(a_id) is None
        finally:
            await a_client.aclose()
            await b_client.aclose()

    asyncio.run(run())
