from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.schemas import HealthCheckStatus, HealthResponse
from app.services.ollama_provider import get_llm_provider

router = APIRouter()


@router.get("/health", response_model=HealthResponse, tags=["health"])
async def health_check(db: Session = Depends(get_db)) -> HealthResponse:
    checks: dict[str, HealthCheckStatus] = {}

    # DB check
    try:
        db.execute(text("SELECT 1"))
        checks["database"] = HealthCheckStatus(status="ok", detail="connected")
        db_ok = True
    except Exception as e:
        checks["database"] = HealthCheckStatus(status="error", detail=f"{type(e).__name__}")
        db_ok = False

    # Ollama check
    provider = get_llm_provider()
    ollama = await provider.health_check()
    checks["ollama"] = HealthCheckStatus(**ollama)
    ollama_ok = ollama.get("status") == "ok"

    if db_ok and ollama_ok:
        overall = "ok"
    elif db_ok:
        overall = "degraded"
    else:
        overall = "error"

    return HealthResponse(
        status=overall,
        service=settings.app_name,
        version=settings.app_version,
        timestamp=datetime.now(timezone.utc),
        checks=checks,
    )
