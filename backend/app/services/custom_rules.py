from __future__ import annotations

import json
import re
from sqlalchemy.orm import Session
from app.models import CustomThreatRule
from app.security_engine.models import FindingData, CategoryResult
from app.security_engine.scoring import aggregate_categories, compute_risk_score, confidence_for, decide_action, risk_level_for_score


def apply_custom_rules(prompt: str, findings: list[FindingData], categories: dict[str, CategoryResult], db: Session) -> tuple[list[FindingData], dict[str, CategoryResult], int, str, str, float]:
    """Apply enabled custom threat rules from DB. Returns (findings,categories,risk_score,risk_level,action,confidence,explanation)."""
    rules = db.query(CustomThreatRule).filter(CustomThreatRule.enabled == True).all()  # noqa: E712
    next_id = len(findings) + 1
    for rule in rules:
        matched = False
        evidence = ""
        start = None
        end = None
        try:
            if rule.is_regex:
                m = re.search(rule.pattern, prompt, flags=re.IGNORECASE | re.MULTILINE)
                if m:
                    matched = True
                    start, end = m.span()
                    evidence = " ".join(m.group(0).split())[:200]
            else:
                needle = rule.pattern.lower()
                hay = prompt.lower()
                idx = hay.find(needle)
                if idx != -1:
                    matched = True
                    start = idx
                    end = idx + len(rule.pattern)
                    evidence = " ".join(prompt[start:end].split())[:200]
        except re.error:
            continue
        if not matched:
            continue
        sev = rule.severity if rule.severity in {"LOW","MEDIUM","HIGH","CRITICAL"} else "HIGH"
        score_map = {"LOW": 10, "MEDIUM": 35, "HIGH": 70, "CRITICAL": 95}
        findings.append(FindingData(
            id=f"fnd_{next_id}", type="policy", severity=sev, confidence=0.9,
            title=f"Custom rule matched: {rule.name}",
            description=f"Matched custom {'regex' if rule.is_regex else 'keyword'} threat rule.",
            evidence=evidence or rule.pattern[:120],
            matched_pattern=f"custom:{rule.id}",
            start_index=start, end_index=end,
            recommendation="Review or block according to policy. This rule was configured in Threat Intelligence.",
            score=score_map.get(sev, 70),
        ))
        next_id += 1
    # recompute
    categories = aggregate_categories(findings)
    risk_score = compute_risk_score(findings, categories)
    action, explanation = decide_action(findings, categories, risk_score)
    # honor explicit custom rule action for strongest match
    custom_actions = [r.action for r in rules if any(f.matched_pattern == f"custom:{r.id}" for f in findings)]
    if "BLOCK" in custom_actions:
        action = "BLOCK"
        explanation = "Blocked by custom threat rule configured in Threat Intelligence. " + explanation
        risk_score = max(risk_score, 75)
    elif "REDACT" in custom_actions and action in {"ALLOW", "WARN"}:
        action = "REDACT"
        explanation = "Custom threat rule requires redaction/review. " + explanation
        risk_score = max(risk_score, 40)
    elif "WARN" in custom_actions and action == "ALLOW":
        action = "WARN"
        explanation = "Custom threat rule flagged this prompt. " + explanation
        risk_score = max(risk_score, 30)
    risk_level = risk_level_for_score(risk_score)
    confidence = confidence_for(findings, action)
    return findings, categories, risk_score, risk_level, action, confidence, explanation

from app.security_engine.models import EngineResult

def apply_custom_rules_to_result(prompt: str, result: EngineResult, db: Session) -> EngineResult:
    findings, categories, risk_score, risk_level, action, confidence, explanation = apply_custom_rules(prompt, list(result.findings), dict(result.categories), db)
    result.findings = findings
    result.categories = categories
    result.risk_score = risk_score
    result.risk_level = risk_level
    result.action = action
    result.confidence = confidence
    result.explanation = explanation
    return result
