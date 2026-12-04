"""POST /api/recommendations/refresh (queue research for the student's unresearched courses) and
GET /api/recommendations (the student's research rows). Both need the student's own saved AI key (409 no_key)."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, status

from app.api.common import api_error, decrypt_key, require_saved_key
from app.core.auth import CurrentUser, get_current_user
from app.core.crypto import KeyCipher, get_key_cipher
from app.core.rate_limit import RateLimiter, get_rate_limiter
from app.schemas.research import RecommendationsResponse, RefreshRequest, RefreshResponse
from app.services.ai.factory import ProviderFactory, get_provider_factory
from app.services.ai_key_store import AiKeyStore, StoreError, get_ai_key_store
from app.services.research_service import (
    build_response,
    needs_research,
    plan_with_sharing,
    refresh_lock,
    run_research,
)
from app.services.research_store import (
    CourseInput,
    ResearchStore,
    ResearchStoreOpener,
    get_research_store,
    get_research_store_opener,
)
from app.services.shared_research import SharedWriterOpener, get_shared_writer_opener

router = APIRouter(prefix="/api", tags=["recommendations"])

REFRESHES_PER_MINUTE = 6


@router.post("/recommendations/refresh", response_model=RefreshResponse, response_model_by_alias=True)
async def refresh_recommendations(
    background_tasks: BackgroundTasks,
    body: RefreshRequest | None = None,
    user: CurrentUser = Depends(get_current_user),
    key_store: AiKeyStore = Depends(get_ai_key_store),
    store: ResearchStore = Depends(get_research_store),
    open_store: ResearchStoreOpener = Depends(get_research_store_opener),
    make_provider: ProviderFactory = Depends(get_provider_factory),
    cipher: KeyCipher = Depends(get_key_cipher),
    limiter: RateLimiter = Depends(get_rate_limiter),
    open_shared: SharedWriterOpener = Depends(get_shared_writer_opener),
) -> RefreshResponse:
    limiter.check(user.id, "refresh", REFRESHES_PER_MINUTE)
    stored = await require_saved_key(user, key_store)
    api_key = decrypt_key(cipher, stored)

    provider = make_provider(stored.provider, api_key)
    redo = bool(body and body.redo_all)
    now = datetime.now(timezone.utc)
    async with refresh_lock(user.id):
        try:
            if redo:
                # Start over: the courses get looked up again below (8 now, the rest on the next visits).
                await store.delete_all(user.id)
            # Opted out (or not chosen yet): nothing is taken from or added to the shared pool.
            sharing = await store.shares_research()
            courses = await store.course_inputs()
            # Catalog courses are researched under their official title (and, when sharing, shared with everyone).
            catalog = await store.catalog_titles([course.code for course in courses])
            courses = [CourseInput(course.code, catalog.get(course.code, course.title),
                                   shareable=sharing and course.code in catalog)
                       for course in courses]
            rows = [] if redo else await store.rows()
            candidates = needs_research(courses, rows, now, retry_failed=True)
            use_shared = sharing and not redo
            shared = await store.shared_results([c.code for c in candidates if c.shareable]) if use_shared else {}
            plan = plan_with_sharing(
                courses, rows, now, shared,
                retry_failed=bool(body and body.retry_failed),
                use_shared=use_shared,
                confirmed=bool(body and (body.confirmed or body.redo_all)),
                approved=frozenset(body.approved_codes if body else ()),
            )
            await store.save_copies(user.id, plan.copies)
            await store.queue(user.id, plan.research, provider.name, provider.research_model)
        except StoreError:
            raise api_error(status.HTTP_503_SERVICE_UNAVAILABLE, "storage_unavailable") from None
    if plan.research:
        background_tasks.add_task(run_research, open_store, user.token, user.id, provider, plan.research, open_shared)
    return RefreshResponse(
        queued=[course.code for course in plan.research],
        copied=[course.code for course, _ in plan.copies],
        needs_confirmation=[course.code for course in plan.needs_confirmation],
    )


@router.get("/recommendations", response_model=RecommendationsResponse, response_model_by_alias=True)
async def list_recommendations(
    user: CurrentUser = Depends(get_current_user),
    key_store: AiKeyStore = Depends(get_ai_key_store),
    store: ResearchStore = Depends(get_research_store),
) -> RecommendationsResponse:
    await require_saved_key(user, key_store)
    try:
        rows = await store.rows()
    except StoreError:
        raise api_error(status.HTTP_503_SERVICE_UNAVAILABLE, "storage_unavailable") from None
    return build_response(rows, datetime.now(timezone.utc))
