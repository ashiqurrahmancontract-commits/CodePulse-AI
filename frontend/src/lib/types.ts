/** Shared UI types for the studio workspace. */

export type AgentPhase =
  | "idle"
  | "thinking"
  | "validating"
  | "healing"
  | "verified"
  | "failed"
  | "error";

export interface AgentState {
  phase: AgentPhase;
  message: string;
  attempts: number;
  latencyMs?: number;
}
