from fastapi import APIRouter, Depends

from app.deps import get_current_user
from app.models import User
from app.schemas import PolicyLLMInfo, PolicyResponse, PolicyThresholds
from app.security_engine.scoring import ALLOW_MAX, BLOCK_MIN, POLICY_VERSION, REDACT_MAX, WARN_MAX

router = APIRouter(tags=["policy"])


@router.get("/policies/default", response_model=PolicyResponse)
def get_default_policy(current_user: User = Depends(get_current_user)) -> PolicyResponse:
    return PolicyResponse(
        policy_version=POLICY_VERSION,
        name="Default Defensive Policy",
        description="Deterministic-first prompt security policy. LLM analysis is supplementary only.",
        thresholds=PolicyThresholds(
            allow_max_score=ALLOW_MAX,
            warn_max_score=WARN_MAX,
            redact_max_score=REDACT_MAX,
            block_min_score=BLOCK_MIN,
        ),
        actions=["ALLOW", "WARN", "REDACT", "BLOCK"],
        detection_categories=["prompt_injection", "jailbreak", "pii", "secret", "obfuscation"],
        llm_analysis=PolicyLLMInfo(mode="supplementary", authoritative=False),
    )
