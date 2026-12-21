# Autonomous Agent Build Order Plan: CodePulse AI

> **INSTRUCTIONS FOR AI CODING AGENT (Claude / Cursor / Windsurf):**
> Read `PRD.md` and `SRS.md` completely before executing. Build this entire full-stack application sequentially from **Phase 1 to Phase 5** without skipping steps. Verify each phase works before moving to the next. Do not leave placeholder `TODO` comments; write complete, production-ready code.

---

## Project Directory Structure
Create the exact workspace layout below:
```text
codepulse-ai/
├── PRD.md
├── SRS.md
├── BUILD_ORDER.md
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── database.py          # SQLAlchemy engine, SessionLocal, Base
│   ├── models.py            # SQLAlchemy Generation ORM model
│   ├── schemas.py           # Pydantic request/response & LLM structured schemas
│   ├── agent.py             # LLM client + AST parser + 3-retry self-healing loop
│   └── main.py              # FastAPI app, CORS, and all REST endpoints
└── frontend/
    ├── .env.local.example
    ├── package.json
    └── src/
        ├── app/
        │   ├── layout.tsx
        │   ├── globals.css
        │   └── page.tsx             # Main Split-Screen Studio & State Orchestrator
        ├── lib/
        │   └── api.ts               # Typed API client for FastAPI endpoints
        └── components/
            ├── Navbar.tsx           # Brand header, prompt input, live status badge
            ├── HistorySidebar.tsx   # Collapsible past generations list + delete
            ├── CodePanel.tsx        # Line-numbered code, copy btn, click-to-explain, metrics
            └── MermaidCanvas.tsx    # Interactive Mermaid.js flowchart with zoom & SVG export
```

---

## Phase 1: Backend Foundation & Database Layer
**Goal:** Initialize Python environment, database connection, ORM model, and Pydantic schemas.

1. Create `backend/requirements.txt` with:
   `fastapi`, `uvicorn[standard]`, `sqlalchemy`, `pydantic`, `python-dotenv`, `google-genai`, `groq`.
2. Create `backend/.env.example` with `LLM_PROVIDER=gemini`, `GEMINI_API_KEY=`, `GROQ_API_KEY=`, `DATABASE_URL=sqlite:///./codepulse.db`.
3. Implement `backend/database.py`:
   * Configure SQLAlchemy `create_engine` using `DATABASE_URL` (include `connect_args={"check_same_thread": False}` when using SQLite).
   * Define `SessionLocal` and `Base`, plus `get_db()` dependency generator.
4. Implement `backend/models.py`:
   * Define `Generation` table matching `SRS.md` Section 2 (`id`, `prompt`, `python_code`, `mermaid_code`, `time_complexity`, `space_complexity`, `edge_case_note`, `line_explanations` as `JSON`, `attempts_count`, `status`, `latency_ms`, `created_at`).
5. Implement `backend/schemas.py`:
   * `GenerateRequest`: `prompt: str = Field(..., min_length=3)`
   * `LLMCodeOutput`: Structured schema for LLM JSON response (`python_code`, `mermaid_code`, `time_complexity`, `space_complexity`, `edge_case_note`, `line_explanations: dict[str, str]`).
   * `GenerationResponse`: Full response schema including `id`, `attempts_count`, `status`, `latency_ms`, `created_at` with `from_attributes = True`.

---

## Phase 2: Agentic AST Verifier & Self-Healing Engine
**Goal:** Build the core AI + AST validation loop in `backend/agent.py`.

1. Implement `validate_python_ast(code: str) -> tuple[bool, str | None]`:
   * Run `ast.parse(code)`. Return `(True, None)` on success, or `(False, f"SyntaxError on line {e.lineno}: {e.msg}")` on failure.
2. Implement `sanitize_mermaid(mermaid_str: str) -> str`:
   * Strip markdown code fences (` ```mermaid `, ` ``` `) and trim whitespace.
3. Implement `generate_and_verify(prompt: str) -> dict`:
   * Record `start_time = time.perf_counter()`.
   * Support both `gemini` (`gemini-2.5-flash` with `response_mime_type="application/json"`) and `groq` (`llama-3.3-70b-versatile` with `response_format={"type": "json_object"}`) based on `LLM_PROVIDER` env var.
   * Instruct the LLM via system prompt to generate clean Python code, valid `graph TD` Mermaid flowchart (quoting all node text like `A["Check input"]`), complexities, edge case note, and 1-indexed `line_explanations`.
   * Run a `for attempt in range(1, 4):` loop:
     * Parse LLM JSON into `LLMCodeOutput`.
     * Call `validate_python_ast(output.python_code)`.
     * If valid, break and return data with `attempts_count=attempt`, `status="VERIFIED"`, and computed `latency_ms`.
     * If invalid, append the exact `SyntaxError` feedback to the prompt and retry.
   * If all 3 attempts fail, return the last output with `status="FAILED"`.

---

## Phase 3: FastAPI Server & REST Endpoints
**Goal:** Wire the agent and database into `backend/main.py`.

1. Initialize `FastAPI(title="CodePulse AI API")` and call `Base.metadata.create_all(bind=engine)` on startup.
2. Configure `CORSMiddleware` allowing `http://localhost:3000` (and `*` for local dev convenience).
3. Implement endpoints per `SRS.md` Section 3:
   * `GET /api/health`
   * `POST /api/generate` -> Calls `generate_and_verify()`, saves `Generation` row in DB, returns `GenerationResponse`.
   * `GET /api/history` -> Queries `Generation` ordered by `created_at.desc()`.
   * `GET /api/history/{id}` -> Fetches single record or raises `HTTPException(404)`.
   * `DELETE /api/history/{id}` -> Deletes record or raises `HTTPException(404)`.
4. **Verification Gate:** Start `uvicorn main:app --reload` and verify `/api/health` returns `200 OK`.

---

## Phase 4: Frontend Studio & Interactive Components
**Goal:** Build the dark-mode split-screen Next.js application in `frontend/`.

1. Initialize Next.js (App Router, TypeScript, Tailwind CSS) and install `lucide-react` and `mermaid`.
2. Create `frontend/src/lib/api.ts` with typed functions: `generateCode(prompt)`, `fetchHistory()`, `fetchGenerationById(id)`, `deleteGeneration(id)`.
3. Build `frontend/src/components/Navbar.tsx`:
   * Brand logo (`CodePulse AI`), prompt input field with Enter-to-submit, quick-start sample prompt pills (e.g., *"Binary Search"*, *"Token Bucket Rate Limiter"*, *"LRU Cache"*), and animated Agent Status Pill (`Ready`, `Thinking & Validating AST...`, `Self-Healed & Verified`).
4. Build `frontend/src/components/HistorySidebar.tsx`:
   * Displays saved generations from `/api/history`, allows loading any item into the workspace, and includes a delete icon button.
5. Build `frontend/src/components/CodePanel.tsx`:
   * Renders line-numbered Python code in a dark code container.
   * Clicking any line highlights that line (`bg-blue-500/20 border-l-2 border-blue-400`) and displays its corresponding entry from `line_explanations` in a dedicated explanation box below the code.
   * Includes **Copy Code** button with "Copied!" feedback, plus telemetry badges (`Time Complexity`, `Space Complexity`, `Attempts / Self-Heal Status`, `Latency in ms`, and `Edge Case Note`).
6. Build `frontend/src/components/MermaidCanvas.tsx`:
   * Dynamically initializes `mermaid.initialize({ startOnLoad: false, theme: 'dark' })` and renders `mermaid_code` into an SVG container.
   * Includes interactive **Zoom In**, **Zoom Out**, **Reset Zoom**, and **Download SVG** buttons.
   * Includes clean fallback error display if Mermaid syntax encounters an edge case.
7. Assemble `frontend/src/app/page.tsx`:
   * Connects `Navbar`, `HistorySidebar`, `CodePanel`, and `MermaidCanvas` into a cohesive full-screen (`h-screen flex flex-col`) studio layout.

---

## Phase 5: End-to-End Verification Checklist
Before finishing, verify all items below:
* [ ] Backend starts cleanly on `http://localhost:8000` and auto-creates `codepulse.db`.
* [ ] Frontend starts cleanly on `http://localhost:3000` without TypeScript or hydration errors.
* [ ] Submitting a prompt generates valid Python code, renders the Mermaid flowchart, and saves to SQLite.
* [ ] Clicking any line of code updates the interactive explanation box.
* [ ] Refreshing the browser preserves past generations in the History Sidebar.
