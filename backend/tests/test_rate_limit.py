import pytest
from fastapi import HTTPException

from app.core.rate_limit import RateLimiter


class FakeClock:
    def __init__(self) -> None:
        self.now = 0.0

    def __call__(self) -> float:
        return self.now


def test_allows_up_to_the_limit_then_blocks_with_retry_after():
    limiter = RateLimiter(FakeClock())
    for _ in range(3):
        limiter.check("user-a", "chat", per_minute=3)
    with pytest.raises(HTTPException) as caught:
        limiter.check("user-a", "chat", per_minute=3)
    assert caught.value.status_code == 429
    assert caught.value.detail == {"kind": "too_many_requests"}
    assert int(caught.value.headers["Retry-After"]) >= 1


def test_edge_case_users_and_buckets_are_counted_separately():
    limiter = RateLimiter(FakeClock())
    limiter.check("user-a", "chat", per_minute=1)
    limiter.check("user-b", "chat", per_minute=1)
    limiter.check("user-a", "refresh", per_minute=1)


def test_window_slides_after_a_minute():
    clock = FakeClock()
    limiter = RateLimiter(clock)
    limiter.check("user-a", "chat", per_minute=1)
    clock.now = 59.0
    with pytest.raises(HTTPException):
        limiter.check("user-a", "chat", per_minute=1)
    clock.now = 60.0
    limiter.check("user-a", "chat", per_minute=1)
