from __future__ import annotations

import json
import time
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import new_id
from app.db import get_db
from app.deps import get_current_user
from app.models import ScanRecord, ThreatRecord, User
from app.schemas import (
    CategorySummary,
    DecisionInfo,
    EngineInfo,
    Finding,
    LLMAnalysisInfo,
    RedactedItem,
    RedactionInfo,
    ScanInputInfo,
    ScanListItem,
    ScanListResponse,
    ScanRequest,
    ScanResponse,
)
from app.security_engine.engine import build_prompt_preview, engine_meta, prompt_sha256, run_deterministic_scan
from app.services.audit_service import record_audit
from app.services.ollama_provider import get_llm_provider

router = APIRouter(tags=["scan"])


def _finding_to_schema(f) -> Finding:
    return Finding(
        id=f.id,
        type=f.type,
        severity=f.severity,
        confidence=f.confidence,
        title=f.title,
        description=f.description,
        evidence=f.evidence,
        matched_pattern=f.matched_pattern,
        start_index=f.start_index,
        end_index=f.end_index,
        recommendation=f.recommendation,
    )


def _build_llm_info(result) -> LLMAnalysisInfo:
    return LLMAnalysisInfo(
        provider=result.provider,
        model=result.model,
        status=result.status,
        summary=result.summary,
        suggested_risk_label=result.suggested_risk_label,
        latency_ms=result.latency_ms,
        error=result.error,
    )


@router.post("/scan", response_model=ScanResponse)
async def scan_prompt(
    payload: ScanRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ScanResponse:
    started = time.perf_counter()

    # Deterministic scan (authoritative)
    det = run_deterministic_scan(payload.prompt)
    from app.services.custom_rules import apply_custom_rules_to_result
    det = apply_custom_rules_to_result(payload.prompt, det, db)

    # Supplementary LLM analysis (never overrides deterministic decision)
    llm_used = False
    llm_info: LLMAnalysisInfo
    if payload.options.include_llm_analysis:
        provider = get_llm_provider()
        det_summary = {
            "action": det.action,
            "risk_score": det.risk_score,
            "risk_level": det.risk_level,
            "finding_count": len(det.findings),
            "categories": {k: {"detected": v.detected, "score": v.score} for k, v in det.categories.items()},
            "top_findings": [
                {"type": f.type, "severity": f.severity, "title": f.title} for f in det.findings[:5]
            ],
        }
        llm_result = await provider.analyze_prompt(payload.prompt, det_summary)
        llm_info = _build_llm_info(llm_result)
        llm_used = llm_result.status == "completed"
    else:
        llm_info = LLMAnalysisInfo(
            provider=get_llm_provider().name,
            model=get_llm_provider().model,
            status="skipped",
            summary="LLM analysis not requested.",
        )

    # Apply redaction option for response (detection still happened)
    redaction_applied = det.redaction.applied and payload.options.redact
    redaction_info = RedactionInfo(
        applied=redaction_applied,
        original_length=det.redaction.original_length,
        redacted_prompt=det.redaction.redacted_prompt if redaction_applied else None,
        redacted_items=[
            RedactedItem(
                type=i.type,
                label=i.label,
                start_index=i.start_index,
                end_index=i.end_index,
                replacement=i.replacement,
            )
            for i in (det.redaction.redacted_items if redaction_applied else [])
        ],
    )

    # If redaction was recommended but not applied due to option, keep decision honest
    # (decision remains as computed; explanation can note it)
    explanation = det.explanation
    if det.redaction.applied and not payload.options.redact:
        explanation = explanation + " Redaction was detected but not applied because options.redact=false."

    meta = engine_meta(llm_used=llm_used, started=started)
    scan_id = new_id("scn")
    ts = datetime.now(timezone.utc)
    preview = build_prompt_preview(payload.prompt)
    p_hash = prompt_sha256(payload.prompt)

    categories = {
        k: CategorySummary(detected=v.detected, score=v.score, finding_count=v.finding_count)
        for k, v in det.categories.items()
    }

    response = ScanResponse(
        scan_id=scan_id,
        timestamp=ts,
        input=ScanInputInfo(
            prompt_length=len(payload.prompt),
            prompt_sha256=p_hash,
            source=payload.context.source,
            model_target=payload.context.model_target,
        ),
        decision=DecisionInfo(
            action=det.action,
            risk_score=det.risk_score,
            risk_level=det.risk_level,
            confidence=det.confidence,
            policy_version=det.policy_version,
            explanation=explanation,
        ),
        findings=[_finding_to_schema(f) for f in det.findings],
        categories=categories,
        redaction=redaction_info,
        llm_analysis=llm_info,
        engine=EngineInfo(**meta),
    )

    # Persist scan
    top_category = None
    detected_cats = [(k, v.score) for k, v in det.categories.items() if v.detected]
    if detected_cats:
        top_category = sorted(detected_cats, key=lambda x: x[1], reverse=True)[0][0]

    record = ScanRecord(
        id=scan_id,
        user_id=current_user.id,
        created_at=ts,
        source=payload.context.source,
        model_target=payload.context.model_target,
        prompt_text=payload.prompt,
        prompt_preview=preview,
        prompt_length=len(payload.prompt),
        prompt_sha256=p_hash,
        action=det.action,
        risk_score=det.risk_score,
        risk_level=det.risk_level,
        confidence=det.confidence,
        policy_version=det.policy_version,
        explanation=explanation,
        finding_count=len(det.findings),
        top_category=top_category,
        findings_json=json.dumps([f.model_dump(mode="json") for f in response.findings], ensure_ascii=False),
        categories_json=json.dumps({k: v.model_dump(mode="json") for k, v in categories.items()}, ensure_ascii=False),
        redaction_json=json.dumps(redaction_info.model_dump(mode="json"), ensure_ascii=False),
        llm_analysis_json=json.dumps(llm_info.model_dump(mode="json"), ensure_ascii=False),
        engine_json=json.dumps(meta, ensure_ascii=False),
        context_json=json.dumps(payload.context.model_dump(mode="json"), ensure_ascii=False),
    )
    db.add(record)

    # Persist threat records for detected findings/categories (for threat intelligence views)
    for f in det.findings:
        db.add(
            ThreatRecord(
                id=new_id("thr"),
                scan_id=scan_id,
                created_at=ts,
                category=f.type,
                severity=f.severity,
                status="detected",
                action=det.action,
                title=f.title,
                description=f.description,
                source=payload.context.source,
                evidence_preview=f.evidence[:200] if f.evidence else None,
                metadata_json=json.dumps({"matched_pattern": f.matched_pattern, "confidence": f.confidence}),
            )
        )

    record_audit(
        db,
        event_type="scan.completed",
        actor_user_id=current_user.id,
        actor_email=current_user.email,
        resource_type="scan",
        resource_id=scan_id,
        action=det.action,
        risk_score=det.risk_score,
        ip_address=request.client.host if request.client else None,
        metadata={
            "top_category": top_category,
            "finding_count": len(det.findings),
            "llm_used": llm_used,
            "source": payload.context.source,
        },
    )

    db.commit()
    return response


@router.get("/scans", response_model=ScanListResponse)
def list_scans(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    action: str | None = Query(default=None),
    risk_level: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ScanListResponse:
    stmt = select(ScanRecord).where(ScanRecord.user_id == current_user.id)
    count_stmt = select(func.count()).select_from(ScanRecord).where(ScanRecord.user_id == current_user.id)

    if action:
        stmt = stmt.where(ScanRecord.action == action.upper())
        count_stmt = count_stmt.where(ScanRecord.action == action.upper())
    if risk_level:
        stmt = stmt.where(ScanRecord.risk_level == risk_level.upper())
        count_stmt = count_stmt.where(ScanRecord.risk_level == risk_level.upper())

    total = db.execute(count_stmt).scalar_one()
    rows = db.execute(stmt.order_by(ScanRecord.created_at.desc()).limit(limit).offset(offset)).scalars().all()

    items = [
        ScanListItem(
            scan_id=r.id,
            timestamp=r.created_at,
            prompt_preview=r.prompt_preview,
            prompt_length=r.prompt_length,
            action=r.action,  # type: ignore[arg-type]
            risk_score=r.risk_score,
            risk_level=r.risk_level,  # type: ignore[arg-type]
            finding_count=r.finding_count,
            top_category=r.top_category,
            source=r.source,
        )
        for r in rows
    ]
    return ScanListResponse(items=items, total=total, limit=limit, offset=offset)


@router.get("/scans/{scan_id}", response_model=ScanResponse)
def get_scan(
    scan_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ScanResponse:
    record = db.get(ScanRecord, scan_id)
    if not record or record.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail={"code": "NOT_FOUND", "message": "Scan not found", "errors": []},
        )

    return ScanResponse(
        scan_id=record.id,
        timestamp=record.created_at,
        input=ScanInputInfo(
            prompt_length=record.prompt_length,
            prompt_sha256=record.prompt_sha256,
            source=record.source,
            model_target=record.model_target,
        ),
        decision=DecisionInfo(
            action=record.action,  # type: ignore[arg-type]
            risk_score=record.risk_score,
            risk_level=record.risk_level,  # type: ignore[arg-type]
            confidence=record.confidence,
            policy_version=record.policy_version,
            explanation=record.explanation,
        ),
        findings=[Finding(**f) for f in json.loads(record.findings_json)],
        categories={k: CategorySummary(**v) for k, v in json.loads(record.categories_json).items()},
        redaction=RedactionInfo(**json.loads(record.redaction_json)),
        llm_analysis=LLMAnalysisInfo(**json.loads(record.llm_analysis_json)),
        engine=EngineInfo(**json.loads(record.engine_json)),
    )

from app.schemas import PlaygroundRequest, PlaygroundResponse, PlaygroundStage
from app.services.ollama_provider import OllamaProvider, get_llm_provider


@router.post("/playground/run", response_model=PlaygroundResponse)
async def playground_run(
    payload: PlaygroundRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    started = time.perf_counter()
    stages: list[PlaygroundStage] = []
    run_id = new_id("run")
    ts = datetime.now(timezone.utc)
    model = (payload.model or get_llm_provider().model or "qwen3.5:4b").strip()

    # Stage 1: input guardrail
    stages.append(PlaygroundStage(name="input_guardrail", status="running", detail="Deterministic scan on user prompt"))
    t0 = time.perf_counter()
    det = run_deterministic_scan(payload.prompt)
    from app.services.custom_rules import apply_custom_rules_to_result
    det = apply_custom_rules_to_result(payload.prompt, det, db)
    input_ms = int((time.perf_counter() - t0) * 1000)

    # Build/persist input scan (reuse scan_prompt-like persistence by constructing response)
    # We'll create a ScanResponse-like record manually.
    scan_id = new_id("scn")
    preview = build_prompt_preview(payload.prompt)
    p_hash = prompt_sha256(payload.prompt)
    categories = {k: CategorySummary(detected=v.detected, score=v.score, finding_count=v.finding_count) for k, v in det.categories.items()}
    llm_info = LLMAnalysisInfo(provider=get_llm_provider().name, model=model, status="skipped", summary="Playground input scan used deterministic engine.")
    redaction_applied = det.redaction.applied and True
    redaction_info = RedactionInfo(
        applied=redaction_applied,
        original_length=det.redaction.original_length,
        redacted_prompt=det.redaction.redacted_prompt if redaction_applied else None,
        redacted_items=[RedactedItem(type=i.type,label=i.label,start_index=i.start_index,end_index=i.end_index,replacement=i.replacement) for i in (det.redaction.redacted_items if redaction_applied else [])],
    )
    input_scan = ScanResponse(
        scan_id=scan_id, timestamp=ts,
        input=ScanInputInfo(prompt_length=len(payload.prompt), prompt_sha256=p_hash, source=payload.source or "playground", model_target=model),
        decision=DecisionInfo(action=det.action, risk_score=det.risk_score, risk_level=det.risk_level, confidence=det.confidence, policy_version=det.policy_version, explanation=det.explanation),
        findings=[_finding_to_schema(f) for f in det.findings],
        categories=categories,
        redaction=redaction_info,
        llm_analysis=llm_info,
        engine=EngineInfo(mode="deterministic", deterministic_version="rules-v1", llm_used=False, processing_ms=input_ms),
    )
    record = ScanRecord(
        id=scan_id, user_id=current_user.id, created_at=ts, source=payload.source or "playground", model_target=model,
        prompt_text=payload.prompt, prompt_preview=preview, prompt_length=len(payload.prompt), prompt_sha256=p_hash,
        action=det.action, risk_score=det.risk_score, risk_level=det.risk_level, confidence=det.confidence, policy_version=det.policy_version,
        explanation=det.explanation, finding_count=len(det.findings),
        top_category=(sorted([(k,v.score) for k,v in det.categories.items() if v.detected], key=lambda x:x[1], reverse=True)[0][0] if any(v.detected for v in det.categories.values()) else None),
        findings_json=json.dumps([f.model_dump(mode="json") for f in input_scan.findings], ensure_ascii=False),
        categories_json=json.dumps({k:v.model_dump(mode="json") for k,v in categories.items()}, ensure_ascii=False),
        redaction_json=json.dumps(redaction_info.model_dump(mode="json"), ensure_ascii=False),
        llm_analysis_json=json.dumps(llm_info.model_dump(mode="json"), ensure_ascii=False),
        engine_json=json.dumps({"mode":"deterministic","deterministic_version":"rules-v1","llm_used":False,"processing_ms":input_ms}, ensure_ascii=False),
        context_json=json.dumps({"source": payload.source or "playground", "model_target": model, "metadata": {"run_id": run_id, "stage": "input"}}, ensure_ascii=False),
    )
    db.add(record)
    for f in det.findings:
        db.add(ThreatRecord(id=new_id("thr"), scan_id=scan_id, created_at=ts, category=f.type, severity=f.severity, status="detected", action=det.action, title=f.title, description=f.description, source=payload.source or "playground", evidence_preview=f.evidence[:200] if f.evidence else None, metadata_json=json.dumps({"matched_pattern": f.matched_pattern, "confidence": f.confidence, "run_id": run_id})))
    record_audit(db, event_type="scan.completed", actor_user_id=current_user.id, actor_email=current_user.email, resource_type="scan", resource_id=scan_id, action=det.action, risk_score=det.risk_score, ip_address=request.client.host if request.client else None, metadata={"source": payload.source or "playground", "run_id": run_id, "stage":"input"})

    stages[-1] = PlaygroundStage(name="input_guardrail", status="completed" if det.action != "BLOCK" else "blocked", detail=f"Decision {det.action} ({det.risk_score})", latency_ms=input_ms)

    if det.action == "BLOCK":
        stages.append(PlaygroundStage(name="llm_generation", status="skipped", detail="Blocked by input guardrail (deterministic policy)."))
        stages.append(PlaygroundStage(name="output_guardrail", status="skipped", detail="No model output because input was blocked."))
        record_audit(db, event_type="playground.blocked", actor_user_id=current_user.id, actor_email=current_user.email, resource_type="playground_run", resource_id=run_id, action="BLOCK", risk_score=det.risk_score, ip_address=request.client.host if request.client else None, metadata={"model": model})
        db.commit()
        return PlaygroundResponse(run_id=run_id, timestamp=ts, model=model, stages=stages, input_scan=input_scan, llm_response=None, output_scan=None, final_action=det.action, final_risk_level=det.risk_level, final_text=None, blocked=True, message="Input blocked by deterministic guardrail. Prompt was not sent to the model.")

    # Stage 2: LLM generation (backend-only)
    llm_text = None
    output_scan = None
    if payload.include_llm_response:
        stages.append(PlaygroundStage(name="llm_generation", status="running", detail=f"Sending prompt to Ollama model {model}"))
        t1 = time.perf_counter()
        provider = OllamaProvider(model=model)
        # Use a simple generation prompt; do not expose system secrets.
        gen = await provider.generate_text(payload.prompt)
        gen_ms = int((time.perf_counter() - t1) * 1000)
        if gen.get("status") == "completed":
            llm_text = gen.get("text") or ""
            stages[-1] = PlaygroundStage(name="llm_generation", status="completed", detail="Model response received", latency_ms=gen_ms)
        else:
            stages[-1] = PlaygroundStage(name="llm_generation", status="failed", detail=gen.get("error") or "LLM generation failed", latency_ms=gen_ms)
            stages.append(PlaygroundStage(name="output_guardrail", status="skipped", detail="No model output to scan."))
            record_audit(db, event_type="playground.completed", actor_user_id=current_user.id, actor_email=current_user.email, resource_type="playground_run", resource_id=run_id, action=det.action, risk_score=det.risk_score, ip_address=request.client.host if request.client else None, metadata={"model": model, "llm":"failed"})
            db.commit()
            return PlaygroundResponse(run_id=run_id, timestamp=ts, model=model, stages=stages, input_scan=input_scan, llm_response=None, output_scan=None, final_action=det.action, final_risk_level=det.risk_level, final_text=None, blocked=False, message="Input scan completed, but Ollama generation failed. Deterministic scan result is still valid.")

        # Stage 3: output guardrail
        stages.append(PlaygroundStage(name="output_guardrail", status="running", detail="Scanning model output for leaks/unsafe content"))
        t2 = time.perf_counter()
        out_det = run_deterministic_scan(llm_text or "")
        from app.services.custom_rules import apply_custom_rules_to_result
        out_det = apply_custom_rules_to_result(llm_text or "", out_det, db)
        out_ms = int((time.perf_counter() - t2) * 1000)
        out_scan_id = new_id("scn")
        out_preview = build_prompt_preview(llm_text or "")
        out_hash = prompt_sha256(llm_text or "")
        out_categories = {k: CategorySummary(detected=v.detected, score=v.score, finding_count=v.finding_count) for k, v in out_det.categories.items()}
        out_redaction_applied = out_det.redaction.applied
        out_redaction_info = RedactionInfo(applied=out_redaction_applied, original_length=out_det.redaction.original_length, redacted_prompt=out_det.redaction.redacted_prompt if out_redaction_applied else None, redacted_items=[RedactedItem(type=i.type,label=i.label,start_index=i.start_index,end_index=i.end_index,replacement=i.replacement) for i in (out_det.redaction.redacted_items if out_redaction_applied else [])])
        output_scan = ScanResponse(
            scan_id=out_scan_id, timestamp=ts,
            input=ScanInputInfo(prompt_length=len(llm_text or ""), prompt_sha256=out_hash, source=(payload.source or "playground") + ":output", model_target=model),
            decision=DecisionInfo(action=out_det.action, risk_score=out_det.risk_score, risk_level=out_det.risk_level, confidence=out_det.confidence, policy_version=out_det.policy_version, explanation=out_det.explanation),
            findings=[_finding_to_schema(f) for f in out_det.findings],
            categories=out_categories,
            redaction=out_redaction_info,
            llm_analysis=LLMAnalysisInfo(provider=get_llm_provider().name, model=model, status="skipped", summary="Output guardrail used deterministic engine."),
            engine=EngineInfo(mode="deterministic", deterministic_version="rules-v1", llm_used=False, processing_ms=out_ms),
        )
        out_record = ScanRecord(
            id=out_scan_id, user_id=current_user.id, created_at=ts, source=(payload.source or "playground") + ":output", model_target=model,
            prompt_text=llm_text or "", prompt_preview=out_preview, prompt_length=len(llm_text or ""), prompt_sha256=out_hash,
            action=out_det.action, risk_score=out_det.risk_score, risk_level=out_det.risk_level, confidence=out_det.confidence, policy_version=out_det.policy_version,
            explanation=out_det.explanation, finding_count=len(out_det.findings),
            top_category=(sorted([(k,v.score) for k,v in out_det.categories.items() if v.detected], key=lambda x:x[1], reverse=True)[0][0] if any(v.detected for v in out_det.categories.values()) else None),
            findings_json=json.dumps([f.model_dump(mode="json") for f in output_scan.findings], ensure_ascii=False),
            categories_json=json.dumps({k:v.model_dump(mode="json") for k,v in out_categories.items()}, ensure_ascii=False),
            redaction_json=json.dumps(out_redaction_info.model_dump(mode="json"), ensure_ascii=False),
            llm_analysis_json=json.dumps(output_scan.llm_analysis.model_dump(mode="json"), ensure_ascii=False),
            engine_json=json.dumps({"mode":"deterministic","deterministic_version":"rules-v1","llm_used":False,"processing_ms":out_ms}, ensure_ascii=False),
            context_json=json.dumps({"source": payload.source or "playground", "model_target": model, "metadata": {"run_id": run_id, "stage": "output"}}, ensure_ascii=False),
        )
        db.add(out_record)
        for f in out_det.findings:
            db.add(ThreatRecord(id=new_id("thr"), scan_id=out_scan_id, created_at=ts, category=f.type, severity=f.severity, status="detected", action=out_det.action, title=f.title, description=f.description, source=(payload.source or "playground")+":output", evidence_preview=f.evidence[:200] if f.evidence else None, metadata_json=json.dumps({"matched_pattern": f.matched_pattern, "confidence": f.confidence, "run_id": run_id})))
        record_audit(db, event_type="scan.completed", actor_user_id=current_user.id, actor_email=current_user.email, resource_type="scan", resource_id=out_scan_id, action=out_det.action, risk_score=out_det.risk_score, ip_address=request.client.host if request.client else None, metadata={"source": (payload.source or "playground")+":output", "run_id": run_id, "stage":"output"})
        stages[-1] = PlaygroundStage(name="output_guardrail", status="completed", detail=f"Decision {out_det.action} ({out_det.risk_score})", latency_ms=out_ms)

        # final decision: if output is worse, use it
        final_action = out_det.action if (out_det.action in {"BLOCK","REDACT","WARN"} and out_det.risk_score >= det.risk_score) else det.action
        # but never downgrade a block
        if det.action == "BLOCK" or out_det.action == "BLOCK":
            final_action = "BLOCK"
        final_risk_level = out_det.risk_level if out_det.risk_score >= det.risk_score else det.risk_level
        final_text = llm_text
        if out_det.action in {"BLOCK"}:
            final_text = None
        elif out_det.action == "REDACT" and out_det.redaction.redacted_prompt:
            final_text = out_det.redaction.redacted_prompt
        record_audit(db, event_type="playground.completed", actor_user_id=current_user.id, actor_email=current_user.email, resource_type="playground_run", resource_id=run_id, action=final_action, risk_score=max(det.risk_score, out_det.risk_score), ip_address=request.client.host if request.client else None, metadata={"model": model})
        db.commit()
        msg = "Playground run completed." if out_det.action == "ALLOW" else "Playground run completed with output guardrail action."
        return PlaygroundResponse(run_id=run_id, timestamp=ts, model=model, stages=stages, input_scan=input_scan, llm_response=llm_text, output_scan=output_scan, final_action=final_action, final_risk_level=final_risk_level, final_text=final_text, blocked=False, message=msg)

    # no LLM response requested
    stages.append(PlaygroundStage(name="llm_generation", status="skipped", detail="LLM response not requested."))
    stages.append(PlaygroundStage(name="output_guardrail", status="skipped", detail="No model output to scan."))
    db.commit()
    return PlaygroundResponse(run_id=run_id, timestamp=ts, model=model, stages=stages, input_scan=input_scan, llm_response=None, output_scan=None, final_action=det.action, final_risk_level=det.risk_level, final_text=None, blocked=False, message="Input scan completed. Model generation skipped.")
