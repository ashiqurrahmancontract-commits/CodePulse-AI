# CodePulse AI

**Self-Healing Interactive Code & Architecture Studio**

CodePulse AI generates Python, validates it against the interpreter's own AST
parser, repairs syntax errors autonomously, and presents the result as clean
line-numbered code, a live architecture diagram, and line-by-line explanations —
with every generation persisted to a database.

---

## Quick start

### 1. Backend

```bash
cd backend

# Python 3.11+ required. If Python is not installed, uv can provision it:
uv python install 3.12
uv venv --python 3.12
uv pip install -r requirements.txt

cp .env.example .env
# Edit .env and set GEMINI_API_KEY (or GROQ_API_KEY).

./.venv/Scripts/python -m uvicorn main:app --reload --port 8000
```

The API serves on `http://localhost:8000` and creates `codepulse.db`
automatically on first start. Verify with:

```bash
curl http://localhost:8000/api/health
# {"status":"ok","ast_engine":"ready","llm_provider":"gemini","llm_configured":true}
```

### 2. Frontend

```bash
cd frontend

npm install
cp .env.local.example .env.local

npm run dev
```

The studio opens on `http://localhost:3000`.

---

## Configuration

### Backend `.env`

| Variable | Purpose | Default |
| :--- | :--- | :--- |
| `LLM_PROVIDER` | `gemini` or `groq` | `gemini` |
| `GEMINI_API_KEY` | Key for the Gemini provider | *(empty)* |
| `GROQ_API_KEY` | Key for the Groq provider | *(empty)* |
| `DATABASE_URL` | SQLAlchemy connection URL | `sqlite:///./codepulse.db` |

Optional model overrides: `GEMINI_MODEL` (default `gemini-2.5-flash`) and
`GROQ_MODEL` (default `llama-3.3-70b-versatile`).

**PostgreSQL migration path** — swap the URL and install the driver:

```bash
DATABASE_URL=postgresql+psycopg://user:password@localhost:5432/codepulse
uv pip install "psycopg[binary]"
```

The schema is portable; no code changes are required.

### Frontend `.env.local`

| Variable | Purpose | Default |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | Base URL of the FastAPI server | `http://localhost:8000` |

---

## Architecture

```
codepulse-ai/
├── PRD.md                       Product requirements
├── SRS.md                       Software requirements + API contract
├── BUILD_ORDER.md               Phased build plan
├── backend/
│   ├── database.py              Engine, session factory, Base, get_db
│   ├── models.py                Generation ORM model
│   ├── schemas.py               Pydantic request/response + LLM contract
│   ├── agent.py                 LLM client, AST parser, self-healing loop
│   ├── main.py                  FastAPI app, CORS, REST endpoints
│   ├── test_e2e.py              End-to-end harness (mocked LLM)
│   └── run_mock_server.py       API server backed by a mock provider
└── frontend/
    ├── src/app/                 Layout, global styles, studio orchestrator
    ├── src/lib/                 api client, agent types, Python tokenizer
    └── src/components/          Navbar, HistorySidebar, CodePanel, MermaidCanvas
```

### The self-healing loop

1. The LLM is asked for strict JSON: `python_code`, `mermaid_code`,
   `time_complexity`, `space_complexity`, `edge_case_note`, and
   `line_explanations` (a map of 1-indexed line numbers to explanations).
2. `python_code` is parsed with Python's native `ast.parse()`.
3. On success the payload is returned with `status="VERIFIED"`.
4. On `SyntaxError` the exact line number and message are fed back to the LLM
   and the step repeats, up to **3 total attempts**.
5. If all attempts fail the last payload is returned with `status="FAILED"`.

The UI surfaces this as an agent telemetry badge — `Verified · 1st pass` or
`Self-healed · 1 retry` — along with the measured latency.

---

## API

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service, AST engine and LLM readiness |
| `POST` | `/api/generate` | Run the generation + self-healing pipeline |
| `GET` | `/api/history` | All generations, newest first |
| `GET` | `/api/history/{id}` | A single generation |
| `DELETE` | `/api/history/{id}` | Delete a generation |

`POST /api/generate` accepts `{ "prompt": "..." }` (minimum 3 characters) and
returns the full `GenerationResponse`.

---

## Verification

```bash
# Backend — real API against a mocked LLM (forces a genuine self-heal)
cd backend && ./.venv/Scripts/python.exe test_e2e.py

# Frontend — tokenizer unit checks
cd frontend && npm test

# Frontend — browser verification (requires the dev server on :3100)
cd frontend && node scripts/verify-ui.mjs

# Frontend — live generation flow against the mock API
cd frontend && node scripts/verify-flow.mjs
cd frontend && node scripts/verify-delete.mjs
```

The browser scripts drive headless Chrome and assert on real rendered
geometry — gutter alignment, diagram visibility, drawer content, the copy
button morph, zoom behaviour, and SVG export.

---

## Design system

| Token | Value | Use |
| :--- | :--- | :--- |
| Obsidian base | `#0A0A0C` | App background |
| Elevated surface | `#0F0F12` / `#141418` | Panels, cards |
| Hairline | `#1F1F23` | 1px borders |
| Emerald | `#10B981` | Verified states |
| Amber | `#F59E0B` | Self-healing, complexity |
| Blue | `#3B82F6` | Active line, focus |

`Inter` for UI, `JetBrains Mono` for code, line numbers, complexity badges and
latency metrics. The diagram canvas uses a `radial-gradient` dot grid with a
floating glassmorphic toolbar.
