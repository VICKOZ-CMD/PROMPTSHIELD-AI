# PROMPTSHIELD AI

PROMPTSHIELD AI is a local-first prompt-security platform with a **FastAPI backend** (deterministic guardrail engine + SQLite/Postgres-ready storage + optional Ollama analysis) and a **Next.js frontend** (security console UI).

## What it does
- **Prompt Security Scanner**: scans prompt/text for prompt injection, jailbreak, PII, secrets, and obfuscation.
- **2-stage AI Playground**:
  1. **Input guardrail** scans the user prompt (deterministic, authoritative). If decision is `BLOCK`, the prompt is **not** sent to the model.
  2. **LLM + Output guardrail** (if allowed): backend sends prompt to local Ollama, then scans model output for leaks/unsafe content and returns raw + final safe response.
- **Threat Intelligence**: stores detected threats and supports custom keyword/regex rules (saved in DB, applied to live scans).
- **Analytics/History**: scan records, threat records, and audit logs stored in DB.
- **Policy Settings**: editable risk thresholds (saved to backend and applied live).
- **Auth**: JWT-based local auth (register/login).

> Deterministic rules are authoritative. LLM analysis is supplementary only.

## Tech Stack
- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind
- **Backend:** FastAPI, SQLAlchemy, Pydantic, JWT auth
- **DB:** SQLite by default (PostgreSQL via `DATABASE_URL`)
- **Optional local LLM:** Ollama (backend-only integration)

## Project Structure
```text
backend/    FastAPI API, security engine, DB models/services
src/        Next.js frontend
docs/       API contract / project docs
```

## Prerequisites
- Node.js 20+ (npm)
- Python 3.11+ (3.13 recommended)
- `uv` (Python package runner) or `pip`
- Optional: Ollama running locally for Playground/LLM analysis

## 1) Backend Setup
```bash
cd backend
cp .env.example .env   # Windows PowerShell: Copy-Item .env.example .env
```

Edit `backend/.env` as needed:
- `SECRET_KEY` = strong random value
- `DATABASE_URL` = `sqlite:///./promptshield.db` (default) or PostgreSQL URL
- `OLLAMA_BASE_URL` = `http://localhost:11434`
- `OLLAMA_MODEL` = installed local model (example: `qwen3.5:4b`)
- `OLLAMA_TIMEOUT_SECONDS` = `120` recommended for local models

Run backend (uv):
```bash
cd backend
uv run --python-preference only-managed --python 3.13 --with-requirements requirements-dev.txt uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Backend health: `http://127.0.0.1:8000/health`

## 2) Frontend Setup
```bash
npm install
npm run dev
```

Frontend: `http://127.0.0.1:3000`

Optional frontend env (`.env.local`):
```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

## 3) Run Tests (Backend)
```bash
cd backend
uv run --python-preference only-managed --python 3.13 --with-requirements requirements-dev.txt pytest -q
```

## API (main)
- `POST /api/v1/auth/register` / `POST /api/v1/auth/login` / `GET /api/v1/auth/me`
- `POST /api/v1/scan` (deterministic scan; optional Ollama analysis)
- `POST /api/v1/playground/run` (2-stage guardrail + Ollama generation + output scan)
- `GET /api/v1/scans`, `GET /api/v1/scans/{id}`
- `GET /api/analytics`, `GET /api/threats`
- `GET/POST/DELETE /api/threat-rules` (custom rules)
- `GET/PUT /api/policy/default` (thresholds)

## Notes
- Do **not** commit `.env` files or local DB files.
- Ollama is optional; deterministic scanning still works if Ollama is unavailable.
- For production, replace local auth/storage defaults and configure proper secrets/CORS/DB.
