from __future__ import annotations

import json

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import get_current_user
from app.models import AuditLog, User
from app.schemas import AuditLogItem, AuditLogListResponse

router = APIRouter(tags=["audit"])


@router.get("/audit/logs", response_model=AuditLogListResponse)
def list_audit_logs(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    event_type: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AuditLogListResponse:
    stmt = select(AuditLog)
    count_stmt = select(func.count()).select_from(AuditLog)

    # Non-admin users only see their own audit events
    if current_user.role != "admin":
        stmt = stmt.where(AuditLog.actor_user_id == current_user.id)
        count_stmt = count_stmt.where(AuditLog.actor_user_id == current_user.id)

    if event_type:
        stmt = stmt.where(AuditLog.event_type == event_type)
        count_stmt = count_stmt.where(AuditLog.event_type == event_type)

    total = db.execute(count_stmt).scalar_one()
    rows = db.execute(stmt.order_by(AuditLog.timestamp.desc()).limit(limit).offset(offset)).scalars().all()

    items = []
    for r in rows:
        try:
            meta = json.loads(r.metadata_json) if r.metadata_json else {}
        except Exception:
            meta = {}
        items.append(
            AuditLogItem(
                id=r.id,
                timestamp=r.timestamp,
                event_type=r.event_type,
                actor_user_id=r.actor_user_id,
                actor_email=r.actor_email,
                resource_type=r.resource_type,
                resource_id=r.resource_id,
                action=r.action,
                risk_score=r.risk_score,
                ip_address=r.ip_address,
                metadata=meta,
            )
        )

    return AuditLogListResponse(items=items, total=total, limit=limit, offset=offset)
