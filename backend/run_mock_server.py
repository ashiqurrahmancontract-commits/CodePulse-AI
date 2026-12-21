"""Run the API with a mocked LLM so the full UI generation flow can be tested.

The mock returns invalid Python on the first call and valid Python on the
second, so the browser exercises a genuine self-heal round trip.
"""

from __future__ import annotations

import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import agent  # noqa: E402

BROKEN_CODE = '''def binary_search(arr, target):
    low, high = 0, len(arr) - 1
    while low <= high:
        mid = (low + high) // 2
        if arr[mid] == target
            return mid
        elif arr[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1
'''

VALID_CODE = '''def binary_search(arr: list[int], target: int) -> int:
    """Return the index of target in the sorted list arr, or -1 if absent."""
    low, high = 0, len(arr) - 1
    while low <= high:
        mid = (low + high) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1


if __name__ == "__main__":
    data = [1, 3, 5, 7, 9]
    print(binary_search(data, 7))
'''

MERMAID = '''graph TD
    A["Binary search"] --> B{"low <= high?"}
    B -->|"No"| C["Return -1"]
    B -->|"Yes"| D["Compute mid"]
    D --> E{"arr mid == target?"}
    E -->|"Yes"| F["Return mid"]
    E -->|"No"| G{"arr mid < target?"}
    G -->|"Yes"| H["low = mid + 1"]
    G -->|"No"| I["high = mid - 1"]
    H --> B
    I --> B
'''

EXPLANATIONS = {
    "1": "Defines binary_search, taking a sorted list and a target integer.",
    "2": "Docstring states the function returns the index of the target or -1.",
    "3": "Initialises the left and right pointers to the bounds of the list.",
    "4": "Loops while the search window is still valid.",
    "5": "Computes the midpoint index of the current search window.",
    "6": "Compares the midpoint element against the target.",
    "7": "Returns the midpoint when the target is found.",
    "8": "Handles the case where the midpoint value is smaller than the target.",
    "9": "Narrows the window to the upper half of the range.",
    "10": "Handles the case where the midpoint value is larger than the target.",
    "11": "Narrows the window to the lower half of the range.",
    "12": "Returns -1 to signal that the target is not present in the array.",
}

calls = {"n": 0}


def fake_call_model(prompt: str) -> str:
    calls["n"] += 1
    code = BROKEN_CODE if calls["n"] % 2 == 1 else VALID_CODE
    return json.dumps(
        {
            "python_code": code,
            "mermaid_code": MERMAID,
            "time_complexity": "O(log n)",
            "space_complexity": "O(1)",
            "edge_case_note": "Returns -1 for empty arrays and absent targets without raising.",
            "line_explanations": EXPLANATIONS,
        }
    )


agent._call_model = fake_call_model  # type: ignore[assignment]

import uvicorn  # noqa: E402

import main as server  # noqa: E402

if __name__ == "__main__":
    uvicorn.run(server.app, host="127.0.0.1", port=8001, log_level="warning")
