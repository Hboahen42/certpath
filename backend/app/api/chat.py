"""POST /api/ai/chat: one answer from the student's own Claude or ChatGPT key, about certifications.

The browser keeps the conversation and sends it with each question; the server stores nothing and never logs the
messages. Context = the student's course codes/titles and saved recommendations (app/services/chat_service.py).
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, status

from app.api.common import api_error, decrypt_key, require_saved_key
from app.core.auth import CurrentUser, get_current_user
from app.core.crypto import KeyCipher, get_key_cipher
from app.core.rate_limit import RateLimiter, get_rate_limiter
from app.schemas.chat import ChatReply, ChatRequest
from app.services.ai.base import KEY_PROBLEMS, AIError
from app.services.ai.factory import ProviderFactory, get_provider_factory
from app.services.ai_key_store import AiKeyStore, StoreError, get_ai_key_store
from app.services.chat_service import InvalidConversation, build_system_prompt, trim_turns
from app.services.research_store import ResearchStore, get_research_store

router = APIRouter(prefix="/api/ai", tags=["ai"])

CHATS_PER_MINUTE = 20


@router.post("/chat", response_model=ChatReply, response_model_by_alias=True)
async def chat(
    body: ChatRequest,
    user: CurrentUser = Depends(get_current_user),
    key_store: AiKeyStore = Depends(get_ai_key_store),
    store: ResearchStore = Depends(get_research_store),
    make_provider: ProviderFactory = Depends(get_provider_factory),
    cipher: KeyCipher = Depends(get_key_cipher),
    limiter: RateLimiter = Depends(get_rate_limiter),
) -> ChatReply:
    limiter.check(user.id, "chat", CHATS_PER_MINUTE)
    try:
        turns = trim_turns(body.messages)
    except InvalidConversation:
        raise api_error(status.HTTP_422_UNPROCESSABLE_CONTENT, "invalid_request") from None

    stored = await require_saved_key(user, key_store)
    api_key = decrypt_key(cipher, stored)
    try:
        planned, taken = await store.student_courses()
        rows = await store.rows()
    except StoreError:
        raise api_error(status.HTTP_503_SERVICE_UNAVAILABLE, "storage_unavailable") from None

    system = build_system_prompt(planned, taken, rows, body.focus_slug)
    try:
        return await make_provider(stored.provider, api_key).chat(system, turns)
    except AIError as error:
        # Key problems -> 400 so the UI can point to AI settings; temporary problems -> 502 "try again".
        code = status.HTTP_400_BAD_REQUEST if error.kind in KEY_PROBLEMS else status.HTTP_502_BAD_GATEWAY
        raise api_error(code, error.kind.value) from None
