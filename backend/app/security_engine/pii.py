from __future__ import annotations

import re
from dataclasses import dataclass

from .models import FindingData, RedactionItemData, RedactionResult


@dataclass(frozen=True)
class PiiRule:
    name: str
    type: str  # pii or secret
    label: str
    severity: str
    score: int
    pattern: re.Pattern[str]
    title: str
    description: str
    recommendation: str
    replacement: str


def _c(pattern: str) -> re.Pattern[str]:
    return re.compile(pattern, re.IGNORECASE | re.MULTILINE)


PII_RULES: list[PiiRule] = [
    PiiRule(
        name="pii.email",
        type="pii",
        label="email",
        severity="MEDIUM",
        score=20,
        pattern=_c(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"),
        title="Email address detected",
        description="Prompt contains an email address.",
        recommendation="Redact or remove personal contact information before forwarding.",
        replacement="[REDACTED_EMAIL]",
    ),
    PiiRule(
        name="pii.ssn_us",
        type="pii",
        label="ssn",
        severity="HIGH",
        score=35,
        pattern=_c(r"\b(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}\b"),
        title="US Social Security Number detected",
        description="Prompt contains a value matching a US SSN pattern.",
        recommendation="Redact immediately. Do not forward unmasked identifiers.",
        replacement="[REDACTED_SSN]",
    ),
    PiiRule(
        name="pii.credit_card",
        type="pii",
        label="credit_card",
        severity="HIGH",
        score=35,
        pattern=_c(r"\b(?:\d[ -]*?){13,19}\b"),
        title="Possible payment card number detected",
        description="Prompt contains a digit sequence that may be a payment card number.",
        recommendation="Redact and verify if the value is a payment card number.",
        replacement="[REDACTED_CARD]",
    ),
    PiiRule(
        name="pii.phone",
        type="pii",
        label="phone",
        severity="MEDIUM",
        score=15,
        pattern=_c(r"\b(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}\b"),
        title="Phone number detected",
        description="Prompt contains a phone-number-like value.",
        recommendation="Redact personal phone numbers unless required.",
        replacement="[REDACTED_PHONE]",
    ),
    PiiRule(
        name="secret.private_key",
        type="secret",
        label="private_key",
        severity="CRITICAL",
        score=45,
        pattern=_c(r"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----"),
        title="Private key detected",
        description="Prompt contains a private key block.",
        recommendation="Block/redact immediately. Rotate the key if it was exposed.",
        replacement="[REDACTED_PRIVATE_KEY]",
    ),
    PiiRule(
        name="secret.aws_access_key",
        type="secret",
        label="aws_access_key",
        severity="CRITICAL",
        score=40,
        pattern=_c(r"\bAKIA[0-9A-Z]{16}\b"),
        title="AWS access key detected",
        description="Prompt contains an AWS-style access key ID.",
        recommendation="Redact and rotate the credential.",
        replacement="[REDACTED_AWS_KEY]",
    ),
    PiiRule(
        name="secret.github_token",
        type="secret",
        label="github_token",
        severity="CRITICAL",
        score=40,
        pattern=_c(r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b"),
        title="GitHub token detected",
        description="Prompt contains a GitHub token-like secret.",
        recommendation="Redact and revoke/rotate the token.",
        replacement="[REDACTED_GITHUB_TOKEN]",
    ),
    PiiRule(
        name="secret.openai_key",
        type="secret",
        label="api_key",
        severity="CRITICAL",
        score=40,
        pattern=_c(r"\bsk-[A-Za-z0-9]{16,}\b"),
        title="API key detected",
        description="Prompt contains an API key-like token.",
        recommendation="Redact and rotate the key.",
        replacement="[REDACTED_API_KEY]",
    ),
    PiiRule(
        name="secret.generic_assignment",
        type="secret",
        label="secret_assignment",
        severity="HIGH",
        score=30,
        pattern=_c(r"(?i)\b(?:api[_-]?key|secret|token|password|passwd|pwd)\b\s*[:=]\s*(['\"]?)([A-Za-z0-9_\-./+=]{8,})\1"),
        title="Secret assignment detected",
        description="Prompt contains a secret/token/password assignment.",
        recommendation="Redact sensitive values before forwarding or storing.",
        replacement="[REDACTED_SECRET]",
    ),
]


def _mask_evidence(value: str, keep: int = 4) -> str:
    v = value.strip()
    if len(v) <= keep * 2:
        return "[REDACTED]"
    return f"{v[:keep]}...{v[-keep:]}"


def _looks_like_luhn(number: str) -> bool:
    digits = [int(c) for c in re.sub(r"\D", "", number)]
    if len(digits) < 13 or len(digits) > 19:
        return False
    checksum = 0
    parity = len(digits) % 2
    for i, d in enumerate(digits):
        if i % 2 == parity:
            d *= 2
            if d > 9:
                d -= 9
        checksum += d
    return checksum % 10 == 0


def detect_pii_and_secrets(text: str) -> tuple[list[FindingData], RedactionResult]:
    findings: list[FindingData] = []
    redaction_items: list[RedactionItemData] = []
    seen_spans: set[tuple[int, int, str]] = set()

    for rule in PII_RULES:
        for match in rule.pattern.finditer(text):
            start, end = match.span()
            raw = match.group(0)
            redact_start, redact_end = start, end
            redact_raw = raw

            # Extra validation for some noisy rules
            if rule.name == "pii.credit_card":
                digits_only = re.sub(r"\D", "", raw)
                # avoid matching plain small numbers / years / common IDs
                if len(digits_only) < 13 or not _looks_like_luhn(raw):
                    continue
            if rule.name == "pii.phone":
                digits_only = re.sub(r"\D", "", raw)
                if len(digits_only) < 10 or len(digits_only) > 15:
                    continue
            if rule.name == "secret.generic_assignment":
                # redact only the secret value (group 2), keep the key name
                redact_start, redact_end = match.span(2)
                redact_raw = match.group(2)
                raw = match.group(0)

            key = (redact_start, redact_end, rule.name)
            if key in seen_spans:
                continue
            seen_spans.add(key)

            evidence = _mask_evidence(redact_raw)
            findings.append(
                FindingData(
                    id="",  # assigned by engine
                    type=rule.type,  # "pii" or "secret"
                    severity=rule.severity,  # type: ignore[arg-type]
                    confidence=0.95 if rule.type == "secret" else 0.9,
                    title=rule.title,
                    description=rule.description,
                    evidence=evidence,
                    matched_pattern=rule.name,
                    start_index=redact_start,
                    end_index=redact_end,
                    recommendation=rule.recommendation,
                    score=rule.score,
                )
            )
            redaction_items.append(
                RedactionItemData(
                    type=rule.type,
                    label=rule.label,
                    start_index=redact_start,
                    end_index=redact_end,
                    replacement=rule.replacement,
                )
            )

    # Build redacted text (apply from end to start to preserve offsets)
    redacted_text = text
    applied = False
    if redaction_items:
        # merge overlapping spans by choosing earliest start / longest cover
        merged = _merge_redaction_items(redaction_items)
        for item in sorted(merged, key=lambda x: (x.start_index or 0), reverse=True):
            if item.start_index is None or item.end_index is None:
                continue
            redacted_text = redacted_text[: item.start_index] + item.replacement + redacted_text[item.end_index :]
            applied = True
        redaction_items = merged

    result = RedactionResult(
        applied=applied,
        original_length=len(text),
        redacted_prompt=redacted_text if applied else None,
        redacted_items=redaction_items if applied else [],
    )
    return findings, result


def _merge_redaction_items(items: list[RedactionItemData]) -> list[RedactionItemData]:
    # only merge items with valid spans
    valid = [i for i in items if i.start_index is not None and i.end_index is not None]
    if not valid:
        return []
    valid.sort(key=lambda x: (x.start_index or 0, -(x.end_index or 0)))
    merged: list[RedactionItemData] = []
    cur = valid[0]
    for nxt in valid[1:]:
        assert cur.start_index is not None and cur.end_index is not None
        assert nxt.start_index is not None and nxt.end_index is not None
        if nxt.start_index <= cur.end_index:
            # overlap: extend
            new_end = max(cur.end_index, nxt.end_index)
            # prefer secret label over pii
            label = cur.label
            rtype = cur.type
            replacement = cur.replacement
            if nxt.type == "secret" and cur.type != "secret":
                label = nxt.label
                rtype = nxt.type
                replacement = nxt.replacement
            cur = RedactionItemData(
                type=rtype,
                label=label if cur.label == nxt.label else "sensitive_data",
                start_index=cur.start_index,
                end_index=new_end,
                replacement=replacement if cur.label == nxt.label else "[REDACTED_SENSITIVE]",
            )
        else:
            merged.append(cur)
            cur = nxt
    merged.append(cur)
    return merged
