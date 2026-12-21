"""Seed the database with a realistic demo generation for UI verification."""

from __future__ import annotations

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from database import SessionLocal, init_db  # noqa: E402
from models import Generation  # noqa: E402

CODE = '''from collections import OrderedDict


class LRUCache:
    """A fixed-capacity LRU cache with O(1) get and put operations."""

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

EXPLANATIONS = {
    "1": "Imports OrderedDict from the standard library collections module.",
    "4": "Defines the LRUCache class with a docstring describing its contract.",
    "5": "Declares a fixed-capacity least-recently-used cache.",
    "8": "Initialises the cache with a maximum capacity and an empty OrderedDict store.",
    "10": "Defines get, which returns the value for a key or None when absent.",
    "11": "Checks whether the requested key exists in the store.",
    "12": "Returns None early when the key is not cached.",
    "13": "Moves the accessed key to the most-recently-used position.",
    "14": "Returns the cached value for the key.",
    "16": "Defines put, which inserts or refreshes a key's value.",
    "17": "Checks whether the key is already present in the store.",
    "18": "Promotes an existing key to most-recently-used.",
    "19": "Inserts the key and value into the ordered store.",
    "20": "Checks whether the store has exceeded its capacity.",
    "21": "Evicts the least-recently-used entry when over capacity.",
    "25": "Runs a small demo showing two inserts and one retrieval.",
}


def main() -> int:
    init_db()
    db = SessionLocal()
    try:
        db.query(Generation).delete()
        record = Generation(
            prompt="Implement an LRU cache from scratch with O(1) get and put operations.",
            python_code=CODE,
            mermaid_code=MERMAID,
            time_complexity="O(1)",
            space_complexity="O(n)",
            edge_case_note=(
                "Evicts the least recently used entry once capacity is exceeded; "
                "a capacity of zero would evict immediately, so capacity must be >= 1."
            ),
            line_explanations=EXPLANATIONS,
            attempts_count=2,
            status="VERIFIED",
            latency_ms=1840,
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        print(f"seeded generation id={record.id}")
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
