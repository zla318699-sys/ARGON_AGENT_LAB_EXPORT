"""API entry point. Every endpoint lives under /api/v1 (build prompt, section 13.4)."""

from fastapi import APIRouter, FastAPI

API_PREFIX = "/api/v1"

system_router = APIRouter(prefix=API_PREFIX, tags=["system"])


@system_router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


def create_app() -> FastAPI:
    app = FastAPI(
        title="ASCEND STUDY API",
        version="0.0.0",
        openapi_url=f"{API_PREFIX}/openapi.json",
        docs_url=None,
        redoc_url=None,
    )
    app.include_router(system_router)
    return app
