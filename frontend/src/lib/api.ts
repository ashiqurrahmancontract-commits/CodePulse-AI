/**
 * Typed API client for the CodePulse AI FastAPI backend.
 */

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "http://localhost:8000";

export interface Generation {
  id: string;
  prompt: string;
  python_code: string;
  mermaid_code: string;
  time_complexity: string;
  space_complexity: string;
  edge_case_note: string;
  line_explanations: Record<string, string>;
  attempts_count: number;
  status: "VERIFIED" | "FAILED";
  latency_ms: number;
  created_at: string;
}

export interface HealthStatus {
  status: string;
  ast_engine: string;
  llm_provider: string;
  llm_configured: boolean;
}

/** Error carrying the HTTP status and the backend's `detail` message. */
export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(
      `Cannot reach the CodePulse API at ${API_URL}. Is the backend running?`,
      0,
    );
  }

  const raw = await response.text();
  let parsed: unknown = null;
  if (raw) {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = raw;
    }
  }

  if (!response.ok) {
    const detail =
      parsed && typeof parsed === "object" && "detail" in parsed
        ? String((parsed as { detail: unknown }).detail)
        : `Request failed with status ${response.status}`;
    throw new ApiError(detail, response.status);
  }

  return parsed as T;
}

/** Run the generation + AST self-healing pipeline. */
export function generateCode(prompt: string): Promise<Generation> {
  return request<Generation>("/api/generate", {
    method: "POST",
    body: JSON.stringify({ prompt }),
  });
}

/** Fetch every saved generation, newest first. */
export function fetchHistory(): Promise<Generation[]> {
  return request<Generation[]>("/api/history");
}

/** Fetch a single generation by id. */
export function fetchGenerationById(id: string): Promise<Generation> {
  return request<Generation>(`/api/history/${encodeURIComponent(id)}`);
}

/** Delete a generation by id. */
export function deleteGeneration(id: string): Promise<{ deleted: boolean; id: string }> {
  return request<{ deleted: boolean; id: string }>(
    `/api/history/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}

/** Probe backend health. */
export function fetchHealth(): Promise<HealthStatus> {
  return request<HealthStatus>("/api/health");
}
