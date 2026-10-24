"""Main FastAPI application entrypoint."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes import router
from app.api.center_logo_routes import router as center_logo_router

app = FastAPI(
    title="Logo QR Card API",
    description="Converts user logos into scannable logo-shaped QR codes linked to vCard contact cards.",
    version="1.0.0",
)

# Enable CORS for frontend integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)
app.include_router(center_logo_router)

try:
    from app.multi_qr_shape.api import router as shape_router, multi_router
    app.include_router(shape_router)
    app.include_router(multi_router)
except ImportError:
    pass

from pathlib import Path
from starlette.staticfiles import StaticFiles

_frontend_dist = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if _frontend_dist.is_dir():
    app.mount("/", StaticFiles(directory=str(_frontend_dist), html=True), name="frontend")



if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
