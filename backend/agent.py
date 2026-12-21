"""LLM client, AST parser and the self-healing generation loop.

The agent produces structured JSON (code + diagram + metadata), validates the
Python payload with the interpreter's own ``ast.parse``, and feeds any
``SyntaxError`` back to the model for up to three total attempts. Only verified
code is ever handed to the UI.
"""

from __future__ import annotations

import ast
import json
import os
import re
import time
from typing import Any

from dotenv import load_dotenv
from pydantic import ValidationError

from schemas import LLMCodeOutput

load_dotenv()

MAX_ATTEMPTS = 3

SYSTEM_PROMPT = """You are CodePulse AI, a senior software architect and Python engineer.

You produce precise, production-quality Python implementations together with an
architecture diagram and per-line explanations.

ABSOLUTE RULES
1. Reply with a single raw JSON object and nothing else. No markdown, no code fences, no commentary.
2. `python_code` must be pure, valid, syntactically correct Python 3 source code. No markdown fences.
3. `mermaid_code` must be valid Mermaid `graph TD` syntax. Always wrap node text in double
   quotes, e.g. A["Start"], B{"Is input empty?"}. Never emit parentheses, square brackets or
   quotes inside node text that are not escaped. Keep labels short and descriptive.
4. `line_explanations` must be an object whose keys are 1-indexed line numbers as strings
   (e.g. "1", "2", "17") and whose values are one concise sentence explaining what that
   exact line does. Include an entry for every meaningful line of `python_code`, including
   the function signature, the body, and the return statement.
5. `time_complexity` and `space_complexity` use Big-O notation, e.g. "O(n log n)" and "O(1)".
6. `edge_case_note` names the single most important edge case handled, or a real caveat.
7. Write correct, idiomatic Python that actually runs. Include type hints. Prefer the
   standard library. Add a short `if __name__ == "__main__":` example block only when it
   helps demonstrate usage.

The JSON object must have exactly these keys:
{"python_code": str, "mermaid_code": str, "time_complexity": str, "space_complexity": str,
 "edge_case_note": str, "line_explanations": {str: str}}
"""

_FENCE_RE = re.compile(r"^\s*```[a-zA-Z0-9_-]*\s*|\s*```\s*$")


class AgentError(RuntimeError):
    """Raised when the agent cannot produce a usable result."""


# ---------------------------------------------------------------------------
# AST validation
# ---------------------------------------------------------------------------
def validate_python_ast(code: str) -> tuple[bool, str | None]:
    """Parse ``code`` with the native AST.

    Returns ``(True, None)`` when the source is syntactically valid, otherwise
    ``(False, "SyntaxError on line N: message")``.
    """
    if not code or not code.strip():
        return False, "SyntaxError on line 1: generated code was empty"
    try:
        ast.parse(code)
    except SyntaxError as exc:
        line = exc.lineno if exc.lineno is not None else 1
        return False, f"SyntaxError on line {line}: {exc.msg}"
    except (ValueError, MemoryError, RecursionError) as exc:  # pragma: no cover - defensive
        return False, f"SyntaxError on line 1: {exc}"
    return True, None


# ---------------------------------------------------------------------------
# Mermaid sanitization
# ---------------------------------------------------------------------------
def sanitize_mermaid(mermaid_str: str) -> str:
    """Strip markdown fences and normalise a Mermaid diagram definition."""
    if not mermaid_str:
        return ""
    cleaned = mermaid_str.strip()
    # Remove a leading ```mermaid / ```python style fence and a trailing fence.
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```[a-zA-Z0-9_+-]*\s*", "", cleaned)
    cleaned = re.sub(r"```\s*$", "", cleaned)
    cleaned = cleaned.strip()
    # Some models prefix prose before the graph declaration.
    match = re.search(r"(?m)^\s*(graph\s+(?:TD|TB|LR|RL|BT)|flowchart\s+(?:TD|TB|LR|RL|BT))\b.*", cleaned)
    if match:
        cleaned = cleaned[match.start():]
    return cleaned.strip()


def sanitize_python(code: str) -> str:
    """Strip markdown fences that models occasionally wrap around code."""
    if not code:
        return ""
    cleaned = code.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```[a-zA-Z0-9_+-]*\s*", "", cleaned)
    cleaned = re.sub(r"```\s*$", "", cleaned)
    return cleaned.strip()


def _extract_json(raw: str) -> dict[str, Any]:
    """Pull the first JSON object out of a model response."""
    text = raw.strip()
    if text.startswith("```"):
        text = re.sub(r"^```[a-zA-Z0-9_+-]*\s*", "", text)
        text = re.sub(r"```\s*$", "", text).strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1 or end <= start:
        raise AgentError("Model response did not contain a JSON object.")
    try:
        return json.loads(text[start : end + 1])
    except json.JSONDecodeError as exc:
        raise AgentError(f"Model response was not valid JSON: {exc}") from exc


# ---------------------------------------------------------------------------
# Provider clients
# ---------------------------------------------------------------------------
def _provider() -> str:
    return os.getenv("LLM_PROVIDER", "gemini").strip().lower()


def _call_gemini(prompt: str) -> str:
    from google import genai
    from google.genai import types

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise AgentError(
            "GEMINI_API_KEY is not configured. Add it to backend/.env or switch LLM_PROVIDER=groq."
        )

    client = genai.Client(api_key=api_key)
    response = client.models.generate_content(
        model=os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM_PROMPT,
            response_mime_type="application/json",
            temperature=0.2,
        ),
    )
    text = (response.text or "").strip()
    if not text:
        raise AgentError("Gemini returned an empty response.")
    return text


def _call_groq(prompt: str) -> str:
    from groq import Groq

    api_key = os.getenv("GROQ_API_KEY", "").strip()
    if not api_key:
        raise AgentError(
            "GROQ_API_KEY is not configured. Add it to backend/.env or switch LLM_PROVIDER=gemini."
        )

    client = Groq(api_key=api_key)
    completion = client.chat.completions.create(
        model=os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile"),
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": prompt},
        ],
        response_format={"type": "json_object"},
        temperature=0.2,
    )
    text = (completion.choices[0].message.content or "").strip()
    if not text:
        raise AgentError("Groq returned an empty response.")
    return text


def _call_model(prompt: str) -> str:
    provider = _provider()
    if provider == "groq":
        return _call_groq(prompt)
    if provider == "gemini":
        return _call_gemini(prompt)
    raise AgentError(f"Unknown LLM_PROVIDER '{provider}'. Expected 'gemini' or 'groq'.")


# ---------------------------------------------------------------------------
# Public pipeline
# ---------------------------------------------------------------------------
def _build_initial_prompt(prompt: str) -> str:
    return f"Implement the following requirement.\n\nREQUIREMENT:\n{prompt}"


def _build_retry_prompt(prompt: str, error: str, previous_code: str) -> str:
    return (
        "Your previous python_code failed ast.parse() with "
        f"{error}. Fix the syntax error and return the complete valid JSON object.\n\n"
        "Your previous python_code was:\n"
        f"{previous_code}\n\n"
        "Return the entire JSON object again with every key present "
        "(python_code, mermaid_code, time_complexity, space_complexity, "
        "edge_case_note, line_explanations). Make sure the python_code parses "
        "without any SyntaxError."
    )


def generate_and_verify(prompt: str) -> dict[str, Any]:
    """Generate code, validate it via AST, and self-heal syntax errors.

    Returns a dict matching the ``LLMCodeOutput`` shape plus ``attempts_count``,
    ``status`` and ``latency_ms``. Raises :class:`AgentError` when the model
    cannot be reached or never returns usable JSON.
    """
    start_time = time.perf_counter()
    current_prompt = _build_initial_prompt(prompt)

    last_output: LLMCodeOutput | None = None
    last_error: str | None = None
    attempts = 0

    for attempt in range(1, MAX_ATTEMPTS + 1):
        attempts = attempt
        raw = _call_model(current_prompt)
        try:
            payload = _extract_json(raw)
            output = LLMCodeOutput(**payload)
        except (AgentError, ValidationError, TypeError) as exc:
            last_error = f"Model output failed schema validation: {exc}"
            current_prompt = _build_retry_prompt(
                prompt, last_error, raw[:2000] if isinstance(raw, str) else ""
            )
            continue

        code = sanitize_python(output.python_code)
        valid, error = validate_python_ast(code)
        if valid:
            output = output.model_copy(update={"python_code": code})
            elapsed_ms = int((time.perf_counter() - start_time) * 1000)
            return {
                **output.model_dump(),
                "mermaid_code": sanitize_mermaid(output.mermaid_code),
                "attempts_count": attempt,
                "status": "VERIFIED",
                "latency_ms": elapsed_ms,
            }

        last_error = error or "Unknown syntax error"
        last_output = output.model_copy(update={"python_code": code})
        current_prompt = _build_retry_prompt(prompt, last_error, code)

    elapsed_ms = int((time.perf_counter() - start_time) * 1000)
    if last_output is None:
        raise AgentError(
            f"Agent failed to produce valid output after {attempts} attempts: {last_error}"
        )
    return {
        **last_output.model_dump(),
        "mermaid_code": sanitize_mermaid(last_output.mermaid_code),
        "attempts_count": attempts,
        "status": "FAILED",
        "latency_ms": elapsed_ms,
    }
