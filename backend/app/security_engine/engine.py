from __future__ import annotations

import hashlib
import time
from typing import Any

from .models import EngineResult, FindingData, RedactionResult
from .pii import detect_pii_and_secrets
from .rules import ALL_RULES
from .scoring import (
    DETERMINISTIC_VERSION,
    POLICY_VERSION,
    aggregate_categories,
    compute_risk_score,
    confidence_for,
    decide_action,
    risk_level_for_score,
)


def _sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _safe_evidence(text: str, start: int, end: int, max_len: int = 200) -> str:
    snippet = text[start:end].strip()
    if len(snippet) > max_len:
        snippet = snippet[:max_len] + "..."
    # avoid returning raw newlines-heavy blobs
    return " ".join(snippet.split())


def _assign_ids(findings: list[FindingData]) -> list[FindingData]:
    for i, f in enumerate(findings, start=1):
        f.id = f"fnd_{i}"
    return findings


def run_deterministic_scan(prompt: str) -> EngineResult:
    findings: list[FindingData] = []

    # Pattern rules (injection/jailbreak/obfuscation)
    for rule in ALL_RULES:
        for match in rule.pattern.finditer(prompt):
            start, end = match.span()
            findings.append(
                FindingData(
                    id="",
                    type=rule.type,
                    severity=rule.severity,
                    confidence=0.95 if rule.severity in {"HIGH", "CRITICAL"} else 0.82,
                    title=rule.title,
                    description=rule.description,
                    evidence=_safe_evidence(prompt, start, end),
                    matched_pattern=rule.name,
                    start_index=start,
                    end_index=end,
                    recommendation=rule.recommendation,
                    score=rule.score,
                )
            )

    # PII / secret detection + redaction
    pii_findings, redaction = detect_pii_and_secrets(prompt)
    findings.extend(pii_findings)

    # Deduplicate near-identical findings (same rule + same span)
    deduped: list[FindingData] = []
    seen: set[tuple[str, int | None, int | None]] = set()
    for f in findings:
        k = (f.matched_pattern, f.start_index, f.end_index)
        if k in seen:
            continue
        seen.add(k)
        deduped.append(f)
    findings = _assign_ids(deduped)

    categories = aggregate_categories(findings)
    risk_score = compute_risk_score(findings, categories)
    action, explanation = decide_action(findings, categories, risk_score)
    risk_level = risk_level_for_score(risk_score)
    confidence = confidence_for(findings, action)

    # Ensure redaction action has redaction payload when applicable
    if action == "REDACT" and not redaction.applied:
        # If decision was REDACT but no spans (shouldn't happen), keep safe
        redaction = RedactionResult(applied=False, original_length=len(prompt), redacted_prompt=None, redacted_items=[])

    # If redaction was applied but action was ALLOW/WARN (e.g. low-score PII), promote to REDACT
    if redaction.applied and action == "ALLOW":
        action = "REDACT"
        explanation = "Sensitive data detected. Redaction applied before forwarding."
        confidence = max(confidence, 0.9)
        risk_level = risk_level_for_score(max(risk_score, 25))
        risk_score = max(risk_score, 25)

    # Add policy note for block
    if action == "BLOCK":
        explanation = (
            explanation
            + " Deterministic rules are authoritative; LLM analysis (if used) is supplementary only."
        )

    return EngineResult(
        action=action,
        risk_score=risk_score,
        risk_level=risk_level,
        confidence=confidence,
        policy_version=POLICY_VERSION,
        explanation=explanation,
        findings=findings,
        categories=categories,
        redaction=redaction,
    )


def build_prompt_preview(prompt: str, max_len: int = 120) -> str:
    preview = " ".join(prompt.split())
    if len(preview) > max_len:
        preview = preview[: max_len - 3] + "..."
    return preview


def prompt_sha256(prompt: str) -> str:
    return _sha256(prompt)


def engine_meta(llm_used: bool, started: float) -> dict[str, Any]:
    return {
        "mode": "hybrid" if llm_used else "deterministic",
        "deterministic_version": DETERMINISTIC_VERSION,
        "llm_used": llm_used,
        "processing_ms": int((time.perf_counter() - started) * 1000),
    }
