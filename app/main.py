"""Main FastAPI application entrypoint."""

from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.staticfiles import StaticFiles

from app.api.routes import router
from app.api.auth_routes import router as auth_router
from app.api.center_logo_routes import router as center_logo_router
from app.api.redirect_routes import router as redirect_router
from app.api.dynamic_routes import router as dynamic_router
from app.api.vcard_bridge_routes import router as vcard_bridge_router
from app.db.database import init_db


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize SQLite database tables on startup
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

# Enable CORS for frontend integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register Core API Routers
app.include_router(auth_router)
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
