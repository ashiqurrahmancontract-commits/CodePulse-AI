"""SQLAlchemy ORM models for CodePulse AI."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, Integer, String, Text
from sqlalchemy.dialects.sqlite import JSON
from sqlalchemy.orm import Mapped, mapped_column

from database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Generation(Base):
    """A single prompt -> verified code generation record."""

    __tablename__ = "generations"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    python_code: Mapped[str] = mapped_column(Text, nullable=False)
    mermaid_code: Mapped[str] = mapped_column(Text, nullable=False)
    time_complexity: Mapped[str] = mapped_column(String(50), nullable=False)
    space_complexity: Mapped[str] = mapped_column(String(50), nullable=False)
    edge_case_note: Mapped[str] = mapped_column(Text, nullable=False)
    line_explanations: Mapped[dict] = mapped_column(JSON, nullable=False)
    attempts_count: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    status: Mapped[str] = mapped_column(String(20), nullable=False)
    latency_ms: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow
    )

    def __repr__(self) -> str:  # pragma: no cover - debug helper
        return f"<Generation {self.id} status={self.status}>"
