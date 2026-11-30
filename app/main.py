"""Main FastAPI application entrypoint."""

import os
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.staticfiles import StaticFiles

from app.api.rate_limit import RateLimitMiddleware
from app.api.routes import router
from app.api.auth_routes import router as auth_router
from app.api.org_routes import router as org_router
from app.api.card_print_routes import router as card_print_router
from app.api.center_logo_routes import router as center_logo_router
from app.api.redirect_routes import router as redirect_router
from app.api.dynamic_routes import router as dynamic_router
from app.api.vcard_bridge_routes import router as vcard_bridge_router
from app.db.database import init_db

DEFAULT_DEV_ORIGINS = (
    "http://localhost:5173,http://127.0.0.1:5173,"
    "http://localhost:8000,http://127.0.0.1:8000"
)


def cors_origins() -> list[str]:
    """Explicit browser origins; a wildcard is incompatible with credentials."""
    raw = os.getenv("CORS_ORIGINS", DEFAULT_DEV_ORIGINS)
    return [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create tables, then apply additive schema updates for either backend.
    init_db()
    from app.db.phase3_migrations import upgrade
    upgrade()
    from app.services.bulk_jobs import recover_jobs
    from app.db.database import SessionLocal
    with SessionLocal() as db:
        recover_jobs(db)
    yield


app = FastAPI(
    title="QRStudio API",
    description="Scalable SaaS QR generator with dynamic tracking, center-logo badges, and custom styles.",
    version="2.0.0",
    lifespan=lifespan,
)

# Added first so CORS stays outermost and 429 responses still carry CORS headers.
app.add_middleware(RateLimitMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register Core API Routers
app.include_router(auth_router)
app.include_router(org_router)
app.include_router(card_print_router)
app.include_router(router)
app.include_router(center_logo_router)
from app.api.studio_routes import router as studio_router
app.include_router(studio_router)
from app.api.image_qr_routes import router as image_qr_router
app.include_router(image_qr_router)
from app.api.project_routes import router as project_router
app.include_router(project_router)
from app.api.bulk_routes import router as bulk_router
app.include_router(bulk_router)
app.include_router(dynamic_router)
app.include_router(redirect_router)
app.include_router(vcard_bridge_router)

try:
    from app.multi_qr_shape.api import router as shape_router, multi_router
    app.include_router(shape_router)
    app.include_router(multi_router)
except ImportError:
    pass

_frontend_dist = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if _frontend_dist.is_dir():
    app.mount("/", StaticFiles(directory=str(_frontend_dist), html=True), name="frontend")



if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
