# Software Requirements Specification (SRS): CodePulse AI

## 1. System Architecture Overview
CodePulse AI follows a decoupled client-server architecture:
* **Frontend:** Next.js 14+ (App Router), TypeScript, Tailwind CSS, Lucide Icons, `mermaid` (diagram rendering), `react-syntax-highlighter`.
* **Backend:** Python 3.11+, FastAPI, Uvicorn, Pydantic v2, Google GenAI SDK (`google-genai`) or Groq SDK (`groq`).
* **Database:** PostgreSQL (via Prisma or SQLAlchemy + Alembic) or SQLite (for zero-config local execution with seamless PostgreSQL migration path via `DATABASE_URL`). *Default configured for SQLite (`sqlite:///./codepulse.db`) for instant local setup, fully compatible with PostgreSQL.*

---

## 2. Database Schema Specification

### Table: `generations`
Stores every prompt, verified code output, flowchart definition, line explanations, and agent telemetry.

| Column Name | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | UUID / String | Primary Key | Unique identifier for the generation record |
| `prompt` | Text | Not Null | Original user input prompt |
| `python_code` | Text | Not Null | Final verified Python source code |
| `mermaid_code` | Text | Not Null | Valid Mermaid.js `graph TD` syntax string |
| `time_complexity` | String(50) | Not Null | Big-O time complexity (e.g., `O(n log n)`) |
| `space_complexity` | String(50) | Not Null | Big-O space complexity (e.g., `O(n)`) |
| `edge_case_note` | Text | Not Null | Key edge case handled or potential caveat |
| `line_explanations` | JSON | Not Null | Dictionary/List mapping line numbers (`"1"`, `"2"`) to explanations |
| `attempts_count` | Integer | Default: 1 | Number of LLM attempts needed to pass AST verification |
| `status` | String(20) | Not Null | `VERIFIED` or `FAILED` |
| `latency_ms` | Integer | Not Null | Total processing time in milliseconds |
| `created_at` | DateTime | Default: UTC Now | Timestamp of record creation |

---

## 3. API Contract & Endpoints

### 3.1 `POST /api/generate`
Triggers the Agentic Code Generation + AST Self-Healing pipeline and persists the result to the database.

* **Request Body (`application/json`):**
```json
{
  "prompt": "Implement a binary search function with edge case handling"
}
```

* **Response Body (`200 OK`):**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "prompt": "Implement a binary search function with edge case handling",
  "python_code": "def binary_search(arr: list[int], target: int) -> int:\n    ...",
  "mermaid_code": "graph TD\n    A[Start] --> B{low <= high}\n    ...",
  "time_complexity": "O(log n)",
  "space_complexity": "O(1)",
  "edge_case_note": "Handles empty arrays and out-of-bounds targets cleanly.",
  "line_explanations": {
    "1": "Defines the binary_search function taking a sorted list and target integer.",
    "2": "Initializes left and right pointers to the boundaries of the list."
  },
  "attempts_count": 1,
  "status": "VERIFIED",
  "latency_ms": 1420,
  "created_at": "2026-12-11T12:00:00Z"
}
```

### 3.2 `GET /api/history`
Retrieves all saved generation records ordered by `created_at DESC`.
* **Response Body (`200 OK`):** Array of `GenerationResponse` objects.

### 3.3 `GET /api/history/{id}`
Retrieves a single generation record by ID.
* **Response Body (`200 OK`):** Single `GenerationResponse` object (`404` if not found).

### 3.4 `DELETE /api/history/{id}`
Deletes a generation record by ID.
* **Response Body (`200 OK`):** `{"deleted": true, "id": "..."}`

### 3.5 `GET /api/health`
Health check endpoint returning `{"status": "ok", "ast_engine": "ready"}`.

---

## 4. Agentic Self-Healing Logic Specification

1. **Structured Output Schema (Pydantic):**
   The LLM must return strict JSON matching:
   * `python_code`: String (pure Python code without markdown backticks).
   * `mermaid_code`: String (valid Mermaid `graph TD` syntax; node labels wrapped in double quotes `A["Label"]` to prevent special character syntax breaks).
   * `time_complexity`: String.
   * `space_complexity`: String.
   * `edge_case_note`: String.
   * `line_explanations`: `dict[str, str]` where keys are 1-indexed line numbers as strings.
2. **AST Validation Rule:**
   Run `ast.parse(python_code)`.
   * If no exception is raised -> return verified payload immediately.
   * If `SyntaxError` is raised -> capture `e.lineno`, `e.msg`, and `e.text`.
3. **Retry Loop (Max 3 Attempts):**
   Append error feedback to conversation context:  
   `"Your previous python_code failed ast.parse() with SyntaxError at line {lineno}: {msg}. Fix the syntax error and return the complete valid JSON object."`
4. **Mermaid Sanitization:**
   Strip any ` ```mermaid ` or ` ``` ` wrappers if returned by the LLM so the frontend `mermaid.render()` receives clean graph syntax.

---

## 5. Non-Functional Requirements
* **CORS:** Backend must enable CORS for `http://localhost:3000`.
* **Error Handling:** Graceful fallback UI alerts if the API key is missing, rate-limited, or if Mermaid fails to parse a diagram edge case.
* **Environment Variables:**
  * Backend `.env`: `LLM_PROVIDER` (`gemini` or `groq`), `GEMINI_API_KEY`, `GROQ_API_KEY`, `DATABASE_URL` (`sqlite:///./codepulse.db`).
  * Frontend `.env.local`: `NEXT_PUBLIC_API_URL=http://localhost:8000`.
