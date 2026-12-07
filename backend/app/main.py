from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes_audit import router as audit_router
from app.api.routes_auth import router as auth_router
from app.api.routes_health import router as health_router
from app.api.routes_platform import router as platform_router
from app.api.routes_policy import router as policy_router
from app.api.routes_scan import router as scan_router
from app.config import settings
from app.db import Base, engine


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create tables for local/dev use. For production, use migrations.
    Base.metadata.create_all(bind=engine)
    # Load persisted policy thresholds (if any) so settings survive restarts.
    try:
        import json
        from sqlalchemy.orm import Session
        from app.models import Policy
        from app.security_engine import scoring as scoring_mod
        with Session(engine) as db:
            row = db.query(Policy).filter(Policy.is_default == True).first()  # noqa: E712
            if row and row.config_json:
                cfg = json.loads(row.config_json)
                for k in ("allow_max_score", "warn_max_score", "redact_max_score", "block_min_score"):
                    if k in cfg:
                        setattr(scoring_mod, k.upper(), int(cfg[k]))
    except Exception:
        pass
    yield


app = FastAPI(
    title="PROMPTSHIELD AI Backend",
    version=settings.app_version,
    description="Defensive prompt security API for PROMPTSHIELD AI.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    detail = exc.detail
    if isinstance(detail, dict) and "code" in detail:
        return JSONResponse(status_code=exc.status_code, content={"detail": detail})
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "detail": {
                "code": "HTTP_ERROR",
                "message": str(detail),
                "errors": [],
            }
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={
            "detail": {
                "code": "VALIDATION_ERROR",
                "message": "Request validation failed",
                "errors": exc.errors(),
            }
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={
            "detail": {
                "code": "INTERNAL_ERROR",
                "message": "An unexpected error occurred",
                "errors": [],
            }
        },
    )


# Health at root (as documented)
app.include_router(health_router)

# Versioned API routes
app.include_router(auth_router, prefix=settings.api_prefix)
app.include_router(scan_router, prefix=settings.api_prefix)
app.include_router(audit_router, prefix=settings.api_prefix)
app.include_router(policy_router, prefix=settings.api_prefix)

# Prompt-2 compatibility/platform routes (/api/*)
app.include_router(platform_router)
