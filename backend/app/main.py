"""FastAPI app. Run as a module to print the OpenAPI schema as JSON (used by gen:types)."""

import json
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from . import db, rules, seed
from .routers import activities, contacts, dashboard, deals, organizations, search


@asynccontextmanager
async def lifespan(_app: FastAPI):
    engine = db.get_engine()
    if db.is_new_database(engine):
        db.create_all(engine)
        seed.seed(engine)
    yield


app = FastAPI(title="Accountable", version="0.1.0", lifespan=lifespan)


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


for module in (organizations, contacts, deals, activities, dashboard, search):
    app.include_router(module.router, prefix="/api")


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


if __name__ == "__main__":
    print(json.dumps(app.openapi(), indent=2))
