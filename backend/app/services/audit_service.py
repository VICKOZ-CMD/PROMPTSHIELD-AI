from __future__ import annotations

import json
from typing import Any

from sqlalchemy.orm import Session

from app.auth import new_id
from app.models import AuditLog


def record_audit(
    db: Session,
    *,
    event_type: str,
    actor_user_id: str | None = None,
    actor_email: str | None = None,
    resource_type: str | None = None,
    resource_id: str | None = None,
    action: str | None = None,
    risk_score: int | None = None,
    ip_address: str | None = None,
    metadata: dict[str, Any] | None = None,
) -> AuditLog:
    entry = AuditLog(
        id=new_id("aud"),
        event_type=event_type,
        actor_user_id=actor_user_id,
        actor_email=actor_email,
        resource_type=resource_type,
        resource_id=resource_id,
        action=action,
        risk_score=risk_score,
        ip_address=ip_address,
        metadata_json=json.dumps(metadata or {}, ensure_ascii=False),
    )
    db.add(entry)
    return entry
