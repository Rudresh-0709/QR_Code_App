"""Bounded in-memory rate limiting for auth and render endpoints.

Every API worker keeps its own buckets, so this is a single-process guard: a
multi-worker or multi-instance deployment needs a shared store behind the same
interface (see docs/DEPLOYMENT.md). Limits are configurable per minute:

    QRSTUDIO_RATE_LIMIT_ENABLED  true|false (default true)
    QRSTUDIO_RATE_LIMIT_AUTH     requests/minute for auth endpoints (default 20)
    QRSTUDIO_RATE_LIMIT_RENDER   requests/minute for render endpoints (default 120)
    QRSTUDIO_RATE_LIMIT_WINDOW   window seconds (default 60)

Implemented as pure ASGI middleware: it must not require a running task group,
because the contract tests drive the application synchronously.
"""

from __future__ import annotations

import hashlib
import os
import threading
import time
from collections import deque
from typing import Deque, Dict, Optional, Tuple

from starlette.responses import JSONResponse

# Authentication: credential stuffing, account enumeration and email bombing.
AUTH_PREFIXES = (
    "/api/auth/login",
    "/api/auth/register",
    "/api/auth/resend-verification",
    "/api/auth/verify-token",
)

# Rendering: each of these decodes, re-encodes or rasterizes an uploaded image.
RENDER_PREFIXES = (
    "/api/generate",
    "/api/shape-qr",
    "/api/multi-qr-shape",
    "/api/center-logo",
    "/api/image-qr",
    "/api/card-print",
    "/api/studio",
)


class SlidingWindowLimiter:
    """Per-key sliding window counter with a bounded key set."""

    MAX_KEYS = 10_000

    def __init__(self, limit: int, window_seconds: float) -> None:
        self.limit = max(1, int(limit))
        self.window = max(1.0, float(window_seconds))
        self._hits: Dict[str, Deque[float]] = {}
        self._lock = threading.Lock()

    def hit(self, key: str) -> Tuple[bool, int]:
        """Record a request for key. Returns (allowed, retry_after_seconds)."""
        now = time.monotonic()
        cutoff = now - self.window
        with self._lock:
            bucket = self._hits.setdefault(key, deque())
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= self.limit:
                retry_after = max(1, int(self.window - (now - bucket[0])) + 1)
                return False, retry_after
            bucket.append(now)
            if len(self._hits) > self.MAX_KEYS:
                for stale in [k for k, value in self._hits.items() if not value]:
                    self._hits.pop(stale, None)
            return True, 0


def _env_int(name: str, default: int) -> int:
    try:
        return max(1, int(os.getenv(name, str(default))))
    except ValueError:
        return default


def _env_float(name: str, default: float) -> float:
    try:
        return max(1.0, float(os.getenv(name, str(default))))
    except ValueError:
        return default


def _trusted_proxies() -> set:
    raw = os.getenv("QRSTUDIO_TRUSTED_PROXY_IPS", "")
    return {item.strip() for item in raw.split(",") if item.strip()}


def _headers(scope: dict) -> Dict[str, str]:
    return {
        key.decode("latin-1").lower(): value.decode("latin-1")
        for key, value in scope.get("headers", [])
    }


def client_key(scope: dict, limit_scope: str) -> str:
    """Prefer the caller's credential, then the client IP.

    A proxy header is only trusted when the direct peer is listed in
    QRSTUDIO_TRUSTED_PROXY_IPS; otherwise deployed traffic would collapse into
    one bucket, or a spoofed header could bypass the limit.
    """
    headers = _headers(scope)
    credential = headers.get("authorization") or headers.get("x-api-key") or ""
    if credential:
        digest = hashlib.sha256(credential.encode("utf-8")).hexdigest()[:16]
        return f"{limit_scope}:cred:{digest}"
    client = scope.get("client")
    peer = client[0] if client else "unknown"
    forwarded = headers.get("x-forwarded-for", "")
    if forwarded and peer in _trusted_proxies():
        peer = forwarded.split(",")[0].strip() or peer
    return f"{limit_scope}:ip:{peer}"


class RateLimitMiddleware:
    """Return 429 with Retry-After for callers over their per-minute budget."""

    def __init__(self, app) -> None:
        self.app = app
        window = _env_float("QRSTUDIO_RATE_LIMIT_WINDOW", 60.0)
        self.enabled = os.getenv("QRSTUDIO_RATE_LIMIT_ENABLED", "true").strip().lower() not in (
            "0",
            "false",
            "no",
            "off",
        )
        self.limiters = {
            "auth": SlidingWindowLimiter(_env_int("QRSTUDIO_RATE_LIMIT_AUTH", 20), window),
            "render": SlidingWindowLimiter(_env_int("QRSTUDIO_RATE_LIMIT_RENDER", 120), window),
        }

    @staticmethod
    def classify(path: str) -> Optional[str]:
        if path.startswith(AUTH_PREFIXES):
            return "auth"
        if path.startswith(RENDER_PREFIXES):
            return "render"
        return None

    async def __call__(self, scope, receive, send) -> None:
        if scope.get("type") != "http":
            await self.app(scope, receive, send)
            return
        if self.enabled and scope.get("method") != "OPTIONS":
            limit_scope = self.classify(scope.get("path", ""))
            if limit_scope is not None:
                allowed, retry_after = self.limiters[limit_scope].hit(
                    client_key(scope, limit_scope)
                )
                if not allowed:
                    response = JSONResponse(
                        {"detail": "Too many requests. Please retry shortly."},
                        status_code=429,
                        headers={"Retry-After": str(retry_after), "Cache-Control": "no-store"},
                    )
                    await response(scope, receive, send)
                    return
        await self.app(scope, receive, send)
