"""Rate limiting: bucket behaviour, path classification and the 429 response."""
import time

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.rate_limit import RateLimitMiddleware, SlidingWindowLimiter


def test_sliding_window_allows_up_to_limit_then_blocks():
    limiter = SlidingWindowLimiter(limit=2, window_seconds=60)
    assert limiter.hit("k") == (True, 0)
    assert limiter.hit("k") == (True, 0)
    allowed, retry_after = limiter.hit("k")
    assert allowed is False
    assert retry_after >= 1


def test_limiter_keys_are_independent():
    limiter = SlidingWindowLimiter(limit=1, window_seconds=60)
    assert limiter.hit("ip-a")[0] is True
    assert limiter.hit("ip-b")[0] is True
    assert limiter.hit("ip-a")[0] is False


def test_window_expiry_allows_requests_again():
    limiter = SlidingWindowLimiter(limit=1, window_seconds=1)
    assert limiter.hit("k")[0] is True
    assert limiter.hit("k")[0] is False
    time.sleep(1.05)
    assert limiter.hit("k")[0] is True


def test_classify_covers_auth_and_render_paths():
    assert RateLimitMiddleware.classify("/api/auth/login") == "auth"
    assert RateLimitMiddleware.classify("/api/auth/register") == "auth"
    assert RateLimitMiddleware.classify("/api/auth/resend-verification") == "auth"
    assert RateLimitMiddleware.classify("/api/generate") == "render"
    assert RateLimitMiddleware.classify("/api/shape-qr/generate") == "render"
    assert RateLimitMiddleware.classify("/api/center-logo/generate") == "render"
    assert RateLimitMiddleware.classify("/api/image-qr/generate") == "render"
    assert RateLimitMiddleware.classify("/api/card-print/cmyk") == "render"
    assert RateLimitMiddleware.classify("/api/studio/export") == "render"
    # Public scan redirects and authenticated management stay unthrottled.
    assert RateLimitMiddleware.classify("/q/abc123") is None
    assert RateLimitMiddleware.classify("/api/dynamic/list") is None
    assert RateLimitMiddleware.classify("/api/health") is None


def test_middleware_returns_429_with_retry_after(monkeypatch):
    monkeypatch.setenv("QRSTUDIO_RATE_LIMIT_ENABLED", "true")
    monkeypatch.setenv("QRSTUDIO_RATE_LIMIT_RENDER", "1")
    monkeypatch.setenv("QRSTUDIO_RATE_LIMIT_WINDOW", "60")

    app = FastAPI()
    app.add_middleware(RateLimitMiddleware)

    @app.get("/api/generate")
    def generate():
        return {"ok": True}

    @app.get("/api/dynamic/list")
    def listing():
        return {"ok": True}

    client = TestClient(app)
    assert client.get("/api/generate").status_code == 200

    blocked = client.get("/api/generate")
    assert blocked.status_code == 429
    assert blocked.headers["Retry-After"].isdigit()
    assert blocked.json()["detail"].startswith("Too many requests")

    # Routes outside the limited scopes are unaffected.
    assert client.get("/api/dynamic/list").status_code == 200
