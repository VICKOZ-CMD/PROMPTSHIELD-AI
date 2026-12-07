# Architecture — PROMPTSHIELD AI

## Target Security Workflow

```text
User Prompt
  ↓
API Gateway
  ↓
Input Security Scanner
  ↓
Risk Analysis Engine
  ↓
Policy Decision Engine (ALLOW / BLOCK / REVIEW)
  ↓
LLM Provider (if allowed)
  ↓
Output Security Scanner
  ↓
Safe Response
  ↓
Security Event Logging
```

## Current Implementation (Prompt 1)

- **App Router Shell:** `src/app/layout.tsx` wraps all routes in `AppShell` (`Sidebar` + `TopNav` + cyber-grid background).
- **Routes:** `/`, `/playground`, `/threats`, `/data-protection`, `/analytics`, `/red-team`, `/gateway`, `/settings`.
- **Types & Demo Data:** `src/types/security.ts` and `src/mock-data/demoData.ts`.
- **Not Yet Implemented:** Live API Gateway, Input/Output Scanners, Risk Engine, Supabase persistence, and LLM provider integrations.
