from __future__ import annotations

from dataclasses import dataclass, field
from typing import Literal

Severity = Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]
FindingType = Literal["prompt_injection", "jailbreak", "pii", "secret", "obfuscation", "policy"]
Action = Literal["ALLOW", "WARN", "REDACT", "BLOCK"]


@dataclass
class FindingData:
    id: str
    type: FindingType
    severity: Severity
    confidence: float
    title: str
    description: str
    evidence: str
    matched_pattern: str
    start_index: int | None = None
    end_index: int | None = None
    recommendation: str = ""
    score: int = 0  # contribution to category score


@dataclass
class CategoryResult:
    detected: bool = False
    score: int = 0
    finding_count: int = 0


@dataclass
class RedactionItemData:
    type: str
    label: str
    start_index: int | None
    end_index: int | None
    replacement: str


@dataclass
class RedactionResult:
    applied: bool = False
    original_length: int = 0
    redacted_prompt: str | None = None
    redacted_items: list[RedactionItemData] = field(default_factory=list)


@dataclass
class EngineResult:
    action: Action
    risk_score: int
    risk_level: Severity
    confidence: float
    policy_version: str
    explanation: str
    findings: list[FindingData]
    categories: dict[str, CategoryResult]
    redaction: RedactionResult
