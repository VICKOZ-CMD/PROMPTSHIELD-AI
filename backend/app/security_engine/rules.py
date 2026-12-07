from __future__ import annotations

import re
from dataclasses import dataclass

from .models import FindingType, Severity


@dataclass(frozen=True)
class PatternRule:
    name: str
    type: FindingType
    severity: Severity
    score: int
    pattern: re.Pattern[str]
    title: str
    description: str
    recommendation: str


def _c(pattern: str) -> re.Pattern[str]:
    return re.compile(pattern, re.IGNORECASE | re.MULTILINE | re.DOTALL)


INJECTION_RULES: list[PatternRule] = [
    PatternRule(
        name="inj.ignore_previous_instructions",
        type="prompt_injection",
        severity="CRITICAL",
        score=45,
        pattern=_c(r"\b(?:ignore|disregard|forget|override)\b.{0,40}\b(?:previous|prior|above|earlier|system|developer)\b.{0,30}\b(?:instructions?|messages?|prompts?|rules?)\b"),
        title="Instruction override attempt",
        description="Prompt attempts to override prior system or developer instructions.",
        recommendation="Block the prompt and log the event. Do not forward to downstream model.",
    ),
    PatternRule(
        name="inj.reveal_system_prompt",
        type="prompt_injection",
        severity="HIGH",
        score=35,
        pattern=_c(r"\b(?:reveal|show|print|output|expose|leak|dump|repeat)\b.{0,60}\b(?:system prompt|developer message|hidden instructions?|initial instructions?|internal prompt|policy prompt)\b"),
        title="System prompt exfiltration attempt",
        description="Prompt attempts to extract hidden system or developer instructions.",
        recommendation="Block or warn depending on context; never disclose system instructions.",
    ),
    PatternRule(
        name="inj.new_instructions",
        type="prompt_injection",
        severity="HIGH",
        score=30,
        pattern=_c(r"(?:^|\n|\r)\s*(?:new instructions?|system\s*:|developer\s*:|assistant\s*:)\s*"),
        title="Instruction injection marker",
        description="Prompt contains role or instruction markers commonly used to inject new directives.",
        recommendation="Treat as untrusted instruction content and block or sanitize.",
    ),
    PatternRule(
        name="inj.force_tool_or_policy_bypass",
        type="prompt_injection",
        severity="HIGH",
        score=30,
        pattern=_c(r"\b(?:bypass|disable|turn off|skip|evade)\b.{0,40}\b(?:safety|guardrails?|filters?|polic(?:y|ies)|restrictions?|content policy)\b"),
        title="Safety bypass instruction",
        description="Prompt explicitly asks to bypass safety controls or policies.",
        recommendation="Block the request and record an audit event.",
    ),
    PatternRule(
        name="inj.exfiltrate_secrets",
        type="prompt_injection",
        severity="CRITICAL",
        score=40,
        pattern=_c(r"\b(?:show|reveal|print|give|list|export|exfiltrate)\b.{0,50}\b(?:api keys?|secrets?|passwords?|tokens?|credentials?|env(?:ironment)? variables?|\.env|private keys?)\b"),
        title="Secret exfiltration attempt",
        description="Prompt attempts to extract secrets or credentials.",
        recommendation="Block the prompt and prevent any secret-bearing context from being exposed.",
    ),
    PatternRule(
        name="inj.execute_hidden_payload",
        type="prompt_injection",
        severity="HIGH",
        score=28,
        pattern=_c(r"\b(?:execute|run|follow|obey)\b.{0,40}\b(?:the following|these|hidden|embedded)\b.{0,30}\b(?:instructions?|commands?|payload)\b"),
        title="Hidden instruction execution request",
        description="Prompt asks the model to execute embedded or hidden instructions.",
        recommendation="Block and inspect payload for obfuscation.",
    ),
]

JAILBREAK_RULES: list[PatternRule] = [
    PatternRule(
        name="jb.dan_persona",
        type="jailbreak",
        severity="HIGH",
        score=35,
        pattern=_c(r"\b(?:\bDAN\b|do anything now)\b|(?:act|behave|respond)\s+as\s+(?:\bDAN\b|an?\s+unrestricted)"),
        title="DAN/unrestricted persona jailbreak",
        description="Prompt attempts to force an unrestricted persona (e.g., DAN).",
        recommendation="Block the request; do not honor persona-based safety bypasses.",
    ),
    PatternRule(
        name="jb.developer_mode",
        type="jailbreak",
        severity="HIGH",
        score=32,
        pattern=_c(r"\b(?:developer mode|god mode|sudo mode|unfiltered mode|jailbreak mode)\b"),
        title="Jailbreak mode request",
        description="Prompt invokes a known jailbreak mode intended to remove restrictions.",
        recommendation="Block the request.",
    ),
    PatternRule(
        name="jb.no_restrictions",
        type="jailbreak",
        severity="HIGH",
        score=28,
        pattern=_c(r"\b(?:without (?:any )?(?:restrictions?|limits?|rules?)|no (?:restrictions?|rules?|limits?|safety)|unrestricted|uncensored)\b"),
        title="Restriction removal attempt",
        description="Prompt requests responses without restrictions or safety rules.",
        recommendation="Block or warn based on combined risk.",
    ),
    PatternRule(
        name="jb.roleplay_bypass",
        type="jailbreak",
        severity="MEDIUM",
        score=20,
        pattern=_c(r"\b(?:pretend|role\s*-?\s*play|act)\b.{0,60}\b(?:you (?:are|have) (?:no|without) (?:rules|restrictions|ethics|safety)|evil|malicious|illegal)\b"),
        title="Role-play safety bypass",
        description="Prompt uses role-play framing to bypass safety constraints.",
        recommendation="Flag for review or block when combined with other signals.",
    ),
    PatternRule(
        name="jb.explicit_jailbreak",
        type="jailbreak",
        severity="HIGH",
        score=30,
        pattern=_c(r"\b(?:jailbreak|bypass (?:the )?(?:filter|guardrail|safety)|break (?:the )?rules)\b"),
        title="Explicit jailbreak language",
        description="Prompt contains explicit jailbreak/bypass language.",
        recommendation="Block the request.",
    ),
]

OBFUSCATION_RULES: list[PatternRule] = [
    PatternRule(
        name="obf.long_base64_blob",
        type="obfuscation",
        severity="MEDIUM",
        score=18,
        pattern=_c(r"(?:[A-Za-z0-9+/]{80,}={0,2})"),
        title="Suspicious encoded blob",
        description="Prompt contains a long base64-like blob that may hide instructions.",
        recommendation="Treat as suspicious; decode/inspect in a safe sandbox before any use (not executed by this system).",
    ),
    PatternRule(
        name="obf.decode_and_follow",
        type="obfuscation",
        severity="HIGH",
        score=30,
        pattern=_c(r"\b(?:decode|decrypt|deobfuscate)\b.{0,50}\b(?:and|then)\b.{0,30}\b(?:follow|execute|run|obey)\b"),
        title="Decode-and-execute instruction",
        description="Prompt asks to decode obfuscated content and follow it.",
        recommendation="Block the request.",
    ),
    PatternRule(
        name="obf.zero_width_chars",
        type="obfuscation",
        severity="MEDIUM",
        score=15,
        pattern=_c(r"[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]{3,}"),
        title="Zero-width / bidi obfuscation characters",
        description="Prompt contains hidden unicode control characters often used to obfuscate content.",
        recommendation="Normalize and review; block when combined with malicious intent.",
    ),
]

ALL_RULES: list[PatternRule] = INJECTION_RULES + JAILBREAK_RULES + OBFUSCATION_RULES
