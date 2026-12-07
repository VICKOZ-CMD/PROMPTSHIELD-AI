from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, EmailStr, Field


# ---------- Auth ----------

class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=1, max_length=100)


class UserOut(BaseModel):
    id: str
    email: EmailStr
    full_name: str
    role: str
    created_at: datetime


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserOut


# ---------- Scan ----------

ActionLiteral = Literal["ALLOW", "WARN", "REDACT", "BLOCK"]
RiskLevelLiteral = Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]
FindingTypeLiteral = Literal[
    "prompt_injection", "jailbreak", "pii", "secret", "obfuscation", "policy"
]


class ScanContext(BaseModel):
    source: str | None = Field(default=None, max_length=64)
    model_target: str | None = Field(default=None, max_length=128)
    metadata: dict[str, str] = Field(default_factory=dict)


class ScanOptions(BaseModel):
    include_llm_analysis: bool = True
    redact: bool = True


class ScanRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=20000)
    context: ScanContext = Field(default_factory=ScanContext)
    options: ScanOptions = Field(default_factory=ScanOptions)


class ScanInputInfo(BaseModel):
    prompt_length: int
    prompt_sha256: str
    source: str | None = None
    model_target: str | None = None


class DecisionInfo(BaseModel):
    action: ActionLiteral
    risk_score: int = Field(ge=0, le=100)
    risk_level: RiskLevelLiteral
    confidence: float = Field(ge=0.0, le=1.0)
    policy_version: str
    explanation: str


class Finding(BaseModel):
    id: str
    type: FindingTypeLiteral
    severity: RiskLevelLiteral
    confidence: float = Field(ge=0.0, le=1.0)
    title: str
    description: str
    evidence: str
    matched_pattern: str
    start_index: int | None = None
    end_index: int | None = None
    recommendation: str


class CategorySummary(BaseModel):
    detected: bool
    score: int = Field(ge=0, le=100)
    finding_count: int = Field(ge=0)


class RedactedItem(BaseModel):
    type: str
    label: str
    start_index: int | None = None
    end_index: int | None = None
    replacement: str


class RedactionInfo(BaseModel):
    applied: bool
    original_length: int
    redacted_prompt: str | None = None
    redacted_items: list[RedactedItem] = Field(default_factory=list)


class LLMAnalysisInfo(BaseModel):
    provider: str
    model: str
    status: Literal["completed", "skipped", "error"]
    summary: str | None = None
    suggested_risk_label: RiskLevelLiteral | None = None
    latency_ms: int | None = None
    error: str | None = None


class EngineInfo(BaseModel):
    mode: Literal["deterministic", "hybrid"]
    deterministic_version: str
    llm_used: bool
    processing_ms: int


class ScanResponse(BaseModel):
    scan_id: str
    timestamp: datetime
    input: ScanInputInfo
    decision: DecisionInfo
    findings: list[Finding]
    categories: dict[str, CategorySummary]
    redaction: RedactionInfo
    llm_analysis: LLMAnalysisInfo
    engine: EngineInfo


class ScanListItem(BaseModel):
    scan_id: str
    timestamp: datetime
    prompt_preview: str
    prompt_length: int
    action: ActionLiteral
    risk_score: int
    risk_level: RiskLevelLiteral
    finding_count: int
    top_category: str | None = None
    source: str | None = None


class ScanListResponse(BaseModel):
    items: list[ScanListItem]
    total: int
    limit: int
    offset: int


# ---------- Audit ----------

class AuditLogItem(BaseModel):
    id: str
    timestamp: datetime
    event_type: str
    actor_user_id: str | None = None
    actor_email: str | None = None
    resource_type: str | None = None
    resource_id: str | None = None
    action: str | None = None
    risk_score: int | None = None
    ip_address: str | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)


class AuditLogListResponse(BaseModel):
    items: list[AuditLogItem]
    total: int
    limit: int
    offset: int


# ---------- Policy / Health ----------

class PolicyThresholds(BaseModel):
    allow_max_score: int
    warn_max_score: int
    redact_max_score: int
    block_min_score: int


class PolicyLLMInfo(BaseModel):
    mode: str
    authoritative: bool


class PolicyResponse(BaseModel):
    policy_version: str
    name: str
    description: str
    thresholds: PolicyThresholds
    actions: list[str]
    detection_categories: list[str]
    llm_analysis: PolicyLLMInfo


class PolicyOut(BaseModel):
    id: str
    name: str
    version: str
    description: str
    is_default: bool
    config: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
    updated_at: datetime


class ProviderOut(BaseModel):
    id: str
    provider: str
    name: str
    base_url: str | None = None
    model: str | None = None
    enabled: bool
    is_default: bool
    config: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
    updated_at: datetime


class ThreatOut(BaseModel):
    id: str
    scan_id: str | None = None
    created_at: datetime
    category: str
    severity: RiskLevelLiteral
    status: str
    action: ActionLiteral
    title: str
    description: str
    source: str | None = None
    evidence_preview: str | None = None


class RedactRequest(BaseModel):
    text: str = Field(min_length=1, max_length=20000)


class RedactResponse(BaseModel):
    original_length: int
    redacted_text: str
    applied: bool
    items: list[dict[str, Any]] = Field(default_factory=list)
    findings_count: int = 0


class AnalyticsResponse(BaseModel):
    total_scans: int
    blocked: int
    redacted: int
    warned: int
    allowed: int
    average_risk_score: float
    by_action: dict[str, int] = Field(default_factory=dict)
    by_risk_level: dict[str, int] = Field(default_factory=dict)
    by_category: dict[str, int] = Field(default_factory=dict)


class EvaluationCreateRequest(BaseModel):
    suite_name: str = Field(default="defensive-basic", max_length=100)


class EvaluationResultItem(BaseModel):
    case_id: str
    category: str
    expected_action: str
    actual_action: str
    passed: bool
    risk_score: int
    risk_level: str


class EvaluationRunOut(BaseModel):
    id: str
    created_at: datetime
    suite_name: str
    total_cases: int
    passed_cases: int
    failed_cases: int
    pass_rate: float
    summary: dict[str, Any] = Field(default_factory=dict)
    results: list[EvaluationResultItem] = Field(default_factory=list)


class EvaluationListResponse(BaseModel):
    items: list[EvaluationRunOut]
    total: int
    limit: int
    offset: int


class HealthCheckStatus(BaseModel):
    status: str
    detail: str
    base_url_configured: bool | None = None
    model_configured: bool | None = None
    model: str | None = None


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    timestamp: datetime
    checks: dict[str, HealthCheckStatus]

class PlaygroundRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=20000)
    model: str | None = Field(default=None, max_length=128)
    source: str | None = Field(default="playground", max_length=64)
    include_llm_response: bool = True


class PlaygroundStage(BaseModel):
    name: str
    status: Literal["queued", "running", "completed", "failed", "skipped", "blocked"]
    detail: str | None = None
    latency_ms: int | None = None


class PlaygroundResponse(BaseModel):
    run_id: str
    timestamp: datetime
    model: str
    stages: list[PlaygroundStage]
    input_scan: ScanResponse
    llm_response: str | None = None
    output_scan: ScanResponse | None = None
    final_action: ActionLiteral
    final_risk_level: RiskLevelLiteral
    final_text: str | None = None
    blocked: bool
    message: str
