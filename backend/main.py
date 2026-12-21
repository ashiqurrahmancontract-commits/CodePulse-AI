"""FastAPI application exposing the CodePulse AI REST API."""

from __future__ import annotations

import os

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.orm import Session

from agent import AgentError, generate_and_verify
from database import Base, engine, get_db
from models import Generation
from schemas import (
    DeleteResponse,
    GenerateRequest,
    GenerationResponse,
    HealthResponse,
)

load_dotenv()

app = FastAPI(
    title="CodePulse AI API",
    description="Self-Healing Interactive Code & Architecture Studio",
    version="1.0.0",
)

origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3001",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    """Ensure every table exists before serving traffic."""
    import models  # noqa: F401  (register ORM mappings)

    Base.metadata.create_all(bind=engine)


@app.get("/api/health", response_model=HealthResponse)
def health() -> HealthResponse:
    """Liveness probe reporting AST engine and LLM readiness."""
    provider = os.getenv("LLM_PROVIDER", "gemini").strip().lower()
    key = os.getenv("GROQ_API_KEY" if provider == "groq" else "GEMINI_API_KEY", "")
    return HealthResponse(
        status="ok",
        ast_engine="ready",
        llm_provider=provider,
        llm_configured=bool(key.strip()),
    )


@app.post("/api/generate", response_model=GenerationResponse, status_code=status.HTTP_200_OK)
def generate(
    payload: GenerateRequest,
    db: Session = Depends(get_db),
) -> Generation:
    """Run the agentic generation + AST self-healing pipeline and persist it."""
    try:
        result = generate_and_verify(payload.prompt)
    except AgentError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Agent pipeline failed: {exc}",
        ) from exc
    except Exception as exc:  # pragma: no cover - unexpected provider failure
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unexpected agent error: {exc}",
        ) from exc

    record = Generation(
        prompt=payload.prompt,
        python_code=result["python_code"],
        mermaid_code=result["mermaid_code"],
        time_complexity=result["time_complexity"],
        space_complexity=result["space_complexity"],
        edge_case_note=result["edge_case_note"],
        line_explanations=result["line_explanations"],
        attempts_count=result["attempts_count"],
        status=result["status"],
        latency_ms=result["latency_ms"],
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@app.get("/api/history", response_model=list[GenerationResponse])
def history(db: Session = Depends(get_db)) -> list[Generation]:
    """Return every saved generation, newest first."""
    stmt = select(Generation).order_by(Generation.created_at.desc())
    return list(db.scalars(stmt).all())


@app.get("/api/history/{generation_id}", response_model=GenerationResponse)
def history_detail(generation_id: str, db: Session = Depends(get_db)) -> Generation:
    """Return a single generation by id."""
    record = db.get(Generation, generation_id)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Generation '{generation_id}' not found.",
        )
    return record


@app.delete("/api/history/{generation_id}", response_model=DeleteResponse)
def delete_history(generation_id: str, db: Session = Depends(get_db)) -> DeleteResponse:
    """Delete a generation by id."""
    record = db.get(Generation, generation_id)
    if record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Generation '{generation_id}' not found.",
        )
    db.delete(record)
    db.commit()
    return DeleteResponse(deleted=True, id=generation_id)


if __name__ == "__main__":  # pragma: no cover
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
