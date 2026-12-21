"""End-to-end harness: real API + mocked LLM provider.

Returns deliberately invalid Python on the first call and valid Python on the
second, forcing the real self-healing loop to execute. Also exercises the
delete flow, 404 handling and request validation.
"""

from __future__ import annotations

import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import agent  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

VALID_CODE = '''from collections import OrderedDict


class LRUCache:
    """A fixed-capacity LRU cache with O(1) get and put."""

    def __init__(self, capacity: int) -> None:
        self.capacity = capacity
        self._store: OrderedDict[str, int] = OrderedDict()

    def get(self, key: str) -> int | None:
        if key not in self._store:
            return None
        self._store.move_to_end(key)
        return self._store[key]

    def put(self, key: str, value: int) -> None:
        if key in self._store:
            self._store.move_to_end(key)
        self._store[key] = value
        if len(self._store) > self.capacity:
            self._store.popitem(last=False)


if __name__ == "__main__":
    cache = LRUCache(capacity=2)
    cache.put("a", 1)
    cache.put("b", 2)
    print(cache.get("a"))
'''

BROKEN_CODE = '''from collections import OrderedDict


class LRUCache:
    def __init__(self, capacity: int) -> None:
        self.capacity = capacity
        self._store: OrderedDict[str, int] = OrderedDict()

    def get(self, key: str) -> int | None:
        if key not in self._store
            return None
        return self._store[key]
'''

MERMAID = '''graph TD
    A["Put key"] --> B{"Key exists?"}
    B -->|"Yes"| C["Move to end"]
    B -->|"No"| D["Insert key"]
    C --> E{"Over capacity?"}
    D --> E
    E -->|"Yes"| F["Evict oldest"]
    E -->|"No"| G["Done"]
    F --> G
'''

LINE_EXPLANATIONS = {
    "1": "Imports OrderedDict from the standard library collections module.",
    "5": "Defines the LRUCache class with a docstring describing its contract.",
    "8": "Initialises the cache with a maximum capacity and an empty OrderedDict store.",
    "10": "Defines get, which returns the value for a key or None when absent.",
    "11": "Checks whether the requested key exists in the store.",
    "12": "Returns None early when the key is not cached.",
    "13": "Moves the accessed key to the most-recently-used position.",
    "14": "Returns the cached value for the key.",
    "16": "Defines put, which inserts or refreshes a key's value.",
    "17": "Checks whether the key is already present in the store.",
    "20": "Checks whether the store has exceeded its capacity.",
    "21": "Evicts the least-recently-used entry when over capacity.",
}


def _payload(code: str) -> str:
    return json.dumps(
        {
            "python_code": code,
            "mermaid_code": MERMAID,
            "time_complexity": "O(1)",
            "space_complexity": "O(n)",
            "edge_case_note": "Evicts the least recently used entry once capacity is exceeded.",
            "line_explanations": LINE_EXPLANATIONS,
        }
    )


def main() -> int:
    calls: list[str] = []

    def fake_call_model(prompt: str) -> str:
        calls.append(prompt)
        if len(calls) == 1:
            return _payload(BROKEN_CODE)
        return _payload(VALID_CODE)

    agent._call_model = fake_call_model  # type: ignore[assignment]

    import main as server

    client = TestClient(server.app)

    # --- health ---------------------------------------------------------
    health = client.get("/api/health")
    assert health.status_code == 200, health.text
    print(f"[ok] health -> {health.json()}")

    # --- generation with a forced self-heal -----------------------------
    response = client.post("/api/generate", json={"prompt": "Implement an LRU cache"})
    assert response.status_code == 200, response.text
    data = response.json()

    assert data["status"] == "VERIFIED", data
    assert data["attempts_count"] == 2, f"expected 2 attempts, got {data['attempts_count']}"
    assert data["python_code"] == VALID_CODE.strip(), "stored code differs"
    assert data["mermaid_code"].startswith("graph TD"), "mermaid not sanitised"
    assert len(data["line_explanations"]) > 0, "no line explanations"
    assert data["id"], "missing id"
    print(
        f"[ok] generate -> id={data['id']} status={data['status']} "
        f"attempts={data['attempts_count']} latency={data['latency_ms']}ms"
    )

    # The retry prompt must carry the exact SyntaxError feedback.
    assert len(calls) == 2, f"expected 2 LLM calls, got {len(calls)}"
    assert "SyntaxError on line 10" in calls[1], calls[1][:300]
    assert "expected ':'" in calls[1], calls[1][:300]
    assert "ast.parse()" in calls[1], calls[1][:300]
    print("[ok] self-heal prompt carried the exact SyntaxError line + message")

    # --- history --------------------------------------------------------
    history = client.get("/api/history")
    assert history.status_code == 200
    items = history.json()
    assert len(items) >= 1
    assert items[0]["id"] == data["id"], "history is not newest-first"
    print(f"[ok] history -> {len(items)} record(s), newest-first")

    detail = client.get(f"/api/history/{data['id']}")
    assert detail.status_code == 200
    assert detail.json()["python_code"] == data["python_code"]
    print("[ok] history detail -> matches generated record")

    missing = client.get("/api/history/does-not-exist")
    assert missing.status_code == 404, missing.status_code
    print("[ok] history 404 -> correct status")

    # --- delete ---------------------------------------------------------
    deleted = client.delete(f"/api/history/{data['id']}")
    assert deleted.status_code == 200
    assert deleted.json() == {"deleted": True, "id": data["id"]}
    gone = client.get(f"/api/history/{data['id']}")
    assert gone.status_code == 404
    print("[ok] delete -> removed and 404 on re-fetch")

    # --- validation errors ----------------------------------------------
    short = client.post("/api/generate", json={"prompt": "x"})
    assert short.status_code == 422, short.status_code
    print("[ok] prompt min_length validation -> 422")

    print("\nALL END-TO-END CHECKS PASSED")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
