"""Pydantic v2 request/response schemas and LLM structured-output contracts."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class GenerateRequest(BaseModel):
    """Incoming prompt for the generation pipeline."""

    prompt: str = Field(..., min_length=3, max_length=8000)


class LLMCodeOutput(BaseModel):
    """Strict structured schema the LLM must satisfy.

    Mirrors the JSON contract described in SRS.md Section 4.1.
    """

    python_code: str = Field(
        ...,
        description="Pure Python source code with no markdown fences and no prose.",
    )
    mermaid_code: str = Field(
        ...,
        description="Valid Mermaid 'graph TD' syntax. Quote every node label, e.g. A[\"Start\"].",
    )
    time_complexity: str = Field(..., description="Big-O time complexity, e.g. 'O(n log n)'.")
    space_complexity: str = Field(..., description="Big-O space complexity, e.g. 'O(1)'.")
    edge_case_note: str = Field(
        ..., description="Key edge case handled or an important caveat about the solution."
    )
    line_explanations: dict[str, str] = Field(
        ...,
        description=(
            "Mapping of 1-indexed line numbers as string keys to a concise "
            "explanation of what that line does."
        ),
    )


class GenerationResponse(BaseModel):
    """Full API representation of a persisted generation."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    prompt: str
    python_code: str
    mermaid_code: str
    time_complexity: str
    space_complexity: str
    edge_case_note: str
    line_explanations: dict[str, str]
    attempts_count: int
    status: str
    latency_ms: int
    created_at: datetime


class DeleteResponse(BaseModel):
    """Acknowledgement payload for a delete request."""

    deleted: bool
    id: str


class HealthResponse(BaseModel):
    """Service health payload."""

    status: str
    ast_engine: str
    llm_provider: str
    llm_configured: bool
