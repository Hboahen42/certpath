"""A small per-user rate limiter for expensive endpoints (AI calls are billed to the student's own key).

Sliding one-minute window kept in memory. Limits apply per process: they reset when the server restarts and are
not shared between several workers. That is enough for a single-process deployment; a shared store (e.g. Redis)
would be needed beyond that.
"""
from __future__ import annotations

import time
from collections import deque
from collections.abc import Callable

from fastapi import HTTPException, status

WINDOW_SECONDS = 60.0


class RateLimiter:
    def __init__(self, clock: Callable[[], float] = time.monotonic) -> None:
        self._clock = clock
        self._hits: dict[tuple[str, str], deque[float]] = {}

    def check(self, user_id: str, bucket: str, per_minute: int) -> None:
        """Records one request; raises 429 {"kind": "too_many_requests"} when over `per_minute` in the last minute."""
        now = self._clock()
        hits = self._hits.setdefault((user_id, bucket), deque())
        while hits and now - hits[0] >= WINDOW_SECONDS:
            hits.popleft()
        if len(hits) >= per_minute:
            retry_after = max(1, int(WINDOW_SECONDS - (now - hits[0])) + 1)
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={"kind": "too_many_requests"},
                headers={"Retry-After": str(retry_after)},
            )
        hits.append(now)


rate_limiter = RateLimiter()


def get_rate_limiter() -> RateLimiter:
    """FastAPI dependency for the shared limiter; tests override it with a fresh one."""
    return rate_limiter
