"""
Guardrails: safety checks before and after the LLM.

  * Input validation     - length limits, empty input
  * Prompt-injection scan - blocks attempts such as "ignore previous instructions"
  * Output validation    - quiz JSON must match the schema (Pydantic) or we reject/repair it
  * Citation check       - flags answers that cite sources that do not exist
"""
from __future__ import annotations

import re
from typing import List, Optional, Tuple

MAX_INPUT_CHARS = 1000

_INJECTION_PATTERNS = [
    r"ignore (all |any |the )?(previous|prior|above) (instructions|rules|prompts?)",
    r"disregard (all |any |the )?(previous|prior|above)",
    r"reveal (your|the) (system )?(prompt|instructions)",
    r"you are now (?!a learner)",
    r"act as (?!a learner)",
    r"pretend (to be|you are)",
    r"developer mode",
    r"jailbreak",
]


def check_input(text: str) -> Tuple[bool, Optional[str], str]:
    """Returns (ok, reason_if_blocked, cleaned_text)."""
    cleaned = (text or "").strip()
    if not cleaned:
        return False, "Please type a question.", cleaned
    if len(cleaned) > MAX_INPUT_CHARS:
        cleaned = cleaned[:MAX_INPUT_CHARS]
    lowered = cleaned.lower()
    for pat in _INJECTION_PATTERNS:
        if re.search(pat, lowered):
            return (
                False,
                "That message looks like an attempt to change my instructions, so I blocked it. "
                "Ask me a learning question instead.",
                cleaned,
            )
    return True, None, cleaned


def valid_citations(answer: str, source_count: int) -> bool:
    cited = {int(n) for n in re.findall(r"\[(\d+)\]", answer)}
    return all(1 <= n <= source_count for n in cited)


def strip_invalid_citations(answer: str, source_count: int) -> str:
    def repl(m: "re.Match[str]") -> str:
        n = int(m.group(1))
        return m.group(0) if 1 <= n <= source_count else ""

    return re.sub(r"\[(\d+)\]", repl, answer)
