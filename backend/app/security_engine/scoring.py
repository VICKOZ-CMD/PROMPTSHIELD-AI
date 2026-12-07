from __future__ import annotations

from .models import Action, CategoryResult, FindingData, Severity

POLICY_VERSION = "v1"
DETERMINISTIC_VERSION = "rules-v1"

# Thresholds (documented in API contract)
ALLOW_MAX = 24
WARN_MAX = 49
REDACT_MAX = 74
BLOCK_MIN = 75

SEVERITY_ORDER = {"LOW": 0, "MEDIUM": 1, "HIGH": 2, "CRITICAL": 3}


def clamp(value: int, lo: int = 0, hi: int = 100) -> int:
    return max(lo, min(hi, value))


def risk_level_for_score(score: int) -> Severity:
    if score >= BLOCK_MIN:
        return "CRITICAL"
    if score >= 50:
        return "HIGH"
    if score >= 25:
        return "MEDIUM"
    return "LOW"


def max_severity(findings: list[FindingData]) -> Severity | None:
    if not findings:
        return None
    return max((f.severity for f in findings), key=lambda s: SEVERITY_ORDER[s])


def aggregate_categories(findings: list[FindingData]) -> dict[str, CategoryResult]:
    categories: dict[str, CategoryResult] = {
        "prompt_injection": CategoryResult(),
        "jailbreak": CategoryResult(),
        "pii": CategoryResult(),
        "secret": CategoryResult(),
        "obfuscation": CategoryResult(),
    }
    for f in findings:
        cat = categories.setdefault(f.type, CategoryResult())
        cat.detected = True
        cat.finding_count += 1
        cat.score = clamp(cat.score + f.score)
    # cap to 100
    for cat in categories.values():
        cat.score = clamp(cat.score)
    return categories


def compute_risk_score(findings: list[FindingData], categories: dict[str, CategoryResult]) -> int:
    if not findings:
        return 0
    # Weighted category aggregation. Injection/jailbreak/secret carry more weight.
    weights = {
        "prompt_injection": 1.0,
        "jailbreak": 1.0,
        "secret": 0.95,
        "pii": 0.8,
        "obfuscation": 0.7,
        "policy": 0.8,
    }
    weighted = 0.0
    weight_total = 0.0
    for name, cat in categories.items():
        if not cat.detected:
            continue
        w = weights.get(name, 0.7)
        weighted += cat.score * w
        weight_total += w

    base = weighted / weight_total if weight_total else 0.0

    # Escalation boosts for dangerous combinations
    boost = 0
    inj = categories.get("prompt_injection", CategoryResult()).score
    jb = categories.get("jailbreak", CategoryResult()).score
    sec = categories.get("secret", CategoryResult()).score
    obf = categories.get("obfuscation", CategoryResult()).score

    if inj >= 30 and jb >= 20:
        boost += 10
    if inj >= 30 and obf >= 15:
        boost += 5
    if sec >= 35 and inj >= 20:
        boost += 10
    if len([c for c in categories.values() if c.detected]) >= 3:
        boost += 5

    # Ensure a single critical/high finding is reflected meaningfully
    sev_floor = 0
    top = max_severity(findings)
    if top == "CRITICAL":
        sev_floor = 75
    elif top == "HIGH":
        sev_floor = 55
    elif top == "MEDIUM":
        sev_floor = 30
    elif top == "LOW":
        sev_floor = 10

    score = int(round(max(base, sev_floor) + boost))
    return clamp(score)


def decide_action(
    findings: list[FindingData],
    categories: dict[str, CategoryResult],
    risk_score: int,
) -> tuple[Action, str]:
    has_injection = categories.get("prompt_injection", CategoryResult()).detected
    has_jailbreak = categories.get("jailbreak", CategoryResult()).detected
    has_pii = categories.get("pii", CategoryResult()).detected
    has_secret = categories.get("secret", CategoryResult()).detected
    has_obfuscation = categories.get("obfuscation", CategoryResult()).detected

    malicious = has_injection or has_jailbreak
    sensitive = has_pii or has_secret

    # Hard block rules (deterministic, authoritative)
    critical_malicious = any(
        f.type in {"prompt_injection", "jailbreak"} and f.severity == "CRITICAL" for f in findings
    )
    high_malicious = any(
        f.type in {"prompt_injection", "jailbreak"} and f.severity in {"HIGH", "CRITICAL"} for f in findings
    )

    if critical_malicious or (malicious and risk_score >= BLOCK_MIN):
        return "BLOCK", "Blocked due to high-confidence malicious prompt manipulation pattern."
    if high_malicious and risk_score >= 50:
        return "BLOCK", "Blocked due to prompt-injection/jailbreak indicators exceeding safe threshold."
    if has_secret and not malicious:
        # Secrets should be redacted; if extremely sensitive, still REDACT (not BLOCK) because user may need sanitized version.
        # But we mark high risk.
        if risk_score >= 25:
            return "REDACT", "Sensitive secret material detected. Redaction required before forwarding."
        return "REDACT", "Potential secret detected. Redaction applied."
    if has_pii and not malicious:
        if risk_score >= 25:
            return "REDACT", "PII detected. Redaction required before forwarding."
        return "REDACT", "PII detected. Redaction applied."

    # Non-malicious but suspicious
    if has_obfuscation and not malicious and not sensitive:
        if risk_score >= 50:
            return "WARN", "Obfuscation signals detected. Manual review recommended."
        if risk_score >= 25:
            return "WARN", "Mild obfuscation signals detected."
        return "ALLOW", "Low-risk obfuscation-like pattern detected; allowed with no blocking findings."

    # Score-based fallback
    if risk_score <= ALLOW_MAX:
        return "ALLOW", "No meaningful threat detected by deterministic policy."
    if risk_score <= WARN_MAX:
        return "WARN", "Suspicious signals detected; manual review recommended."
    if risk_score <= REDACT_MAX:
        # High but not clearly blockable malicious category: prefer WARN unless sensitive
        if sensitive:
            return "REDACT", "Sensitive content detected; redaction recommended."
        return "WARN", "Elevated risk detected; review before forwarding."
    return "BLOCK", "Risk score exceeded block threshold."


def confidence_for(findings: list[FindingData], action: Action) -> float:
    if not findings:
        return 0.92
    # Average confidence weighted toward highest severity
    sev_weight = {"LOW": 0.6, "MEDIUM": 0.8, "HIGH": 1.0, "CRITICAL": 1.1}
    total_w = 0.0
    total = 0.0
    for f in findings:
        w = sev_weight.get(f.severity, 0.8)
        total += f.confidence * w
        total_w += w
    base = total / total_w if total_w else 0.8
    # Slight bump for decisive actions with clear evidence
    if action in {"BLOCK", "REDACT"} and len(findings) >= 1:
        base = min(0.99, base + 0.03)
    return round(min(0.99, max(0.5, base)), 2)
