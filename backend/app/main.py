"""FastAPI app. Run as a module to print the OpenAPI schema as JSON (used by gen:types)."""

import json
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse

from . import db, rules, seed
from .auth import current_user, warm_signing_keys
from .routers import (
    activities,
    auth,
    contacts,
    dashboard,
    deals,
    deliveries,
    organizations,
    search,
)
from .settings import get_settings

FRONTEND_DIST = db.REPO_ROOT / "frontend" / "dist"
RECORD_ROUTERS = (organizations, contacts, deals, deliveries, activities, dashboard, search)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    get_settings()  # Refuses to start on missing settings (NFR-07, NFR-08)
    engine = db.get_engine()
    db.run_migrations(engine)
    if not db.has_organizations(engine):
        seed.seed(engine)  # SEED-01: a new database, local or on Supabase, gets the sample data
    warm_signing_keys()
    yield


def _add_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(rules.NotFound)
    async def _not_found(_request: Request, exc: rules.NotFound):
        return JSONResponse(status_code=404, content={"detail": str(exc)})

    @app.exception_handler(rules.Conflict)
    async def _conflict(_request: Request, exc: rules.Conflict):
        return JSONResponse(status_code=409, content={"detail": str(exc)})

    @app.exception_handler(rules.FieldError)
    async def _field_error(_request: Request, exc: rules.FieldError):
        return JSONResponse(
            status_code=422,
            content={
                "detail": [{"loc": ["body", exc.field], "msg": exc.message, "type": "value_error"}]
            },
        )


def serve_frontend(app: FastAPI, dist: Path) -> None:
    """NFR-06: the built frontend from the same service. Any path that isn't a file gets
    index.html, so the browser's router handles /deals/5 and the like. /api stays JSON."""
    root = dist.resolve()

    @app.get("/{path:path}", include_in_schema=False)
    def frontend(path: str):
        if path == "api" or path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not Found")
        file = (root / path).resolve()
        if path and file.is_file() and file.is_relative_to(root):
            return FileResponse(file)
        return FileResponse(root / "index.html", headers={"Cache-Control": "no-cache"})


def create_app(frontend_dist: Path | None = FRONTEND_DIST) -> FastAPI:
    app = FastAPI(title="Accountable", version="0.1.0", lifespan=lifespan)
    _add_error_handlers(app)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    app.include_router(auth.router, prefix="/api")
    for module in RECORD_ROUTERS:
        app.include_router(module.router, prefix="/api", dependencies=[Depends(current_user)])

    if frontend_dist is not None and (frontend_dist / "index.html").is_file():
        serve_frontend(app, frontend_dist)
    return app


app = create_app()


if __name__ == "__main__":
    print(json.dumps(app.openapi(), indent=2))
