"""
RAG pipeline (steps 5-7): retrieve -> build grounded prompt -> generate -> validate.

If the LLM is not available (no API key / quota / offline) the pipeline degrades to an
EXTRACTIVE answer made of the best retrieved passages, so the app still works in demos.
"""
from __future__ import annotations

import re
from typing import Dict, List, Optional, Tuple

from app.db.seed import AI_ENGINEER_TOPICS, DATA_SCIENTIST_TOPICS
from app.genai import prompts
from app.genai.guardrails import strip_invalid_citations
from app.genai.llm import LLMUnavailable, llm_client
from app.genai.retriever import RetrievedChunk, retriever
from app.genai.schemas import SourceRef

TOPIC_TITLES: Dict[str, str] = {t["id"]: t["title"] for t in DATA_SCIENTIST_TOPICS + AI_ENGINEER_TOPICS}


def topic_title(topic_id: Optional[str]) -> str:
    return TOPIC_TITLES.get(topic_id or "", "general data science and AI")


def format_context(results: List[RetrievedChunk]) -> str:
    return "\n\n".join(f"[{i}] ({r.chunk.title}) {r.chunk.text}" for i, r in enumerate(results, start=1))


def to_sources(results: List[RetrievedChunk]) -> List[SourceRef]:
    return [
        SourceRef(index=i, topic_id=r.chunk.topic_id, title=r.chunk.title, snippet=r.chunk.text[:160] + "...")
        for i, r in enumerate(results, start=1)
    ]


def extractive_answer(results: List[RetrievedChunk], max_passages: int = 2) -> str:
    """Offline fallback: return the most relevant passages verbatim with citations."""
    if not results:
        return "I couldn't find that in the course material. Try asking about a topic from your roadmap."
    lines = ["Here is what the course material says (offline mode, no LLM connected):"]
    for i, r in enumerate(results[:max_passages], start=1):
        first = re.split(r"(?<=[.!?])\s+", r.chunk.text)
        lines.append(f"- {' '.join(first[:3])} [{i}]")
    return "\n".join(lines)


_REFERENCE_WORDS = {"it", "that", "this", "those", "these", "they", "them", "more", "simpler", "again",
                    "example", "examples", "elaborate", "further", "above", "previous", "same"}


def contextual_query(question: str, history: Optional[List[Dict[str, str]]]) -> str:
    """Follow-ups such as 'explain that more simply' have no keywords of their own, so retrieval
    would fail. Add the student's previous question to the search text in that case."""
    if not history:
        return question
    words = {w.strip("?.,!;:") for w in question.lower().split()}
    if not words & _REFERENCE_WORDS:
        return question
    last_user = next((m["content"] for m in reversed(history) if m["role"] == "user"), None)
    return f"{last_user} {question}" if last_user else question


def answer_question(
    question: str,
    topic_id: Optional[str],
    level: str,
    score: Optional[int],
    history: Optional[List[Dict[str, str]]] = None,
) -> Tuple[str, str, List[SourceRef]]:
    """Returns (answer, mode, sources)."""
    results = retriever.search(contextual_query(question, history), topic_id=topic_id)
    sources = to_sources(results)
    if not results:
        return "I couldn't find that in the course material. Try asking about a topic from your roadmap.", "offline", []

    if llm_client.available:
        try:
            answer = llm_client.generate(
                prompts.TUTOR_USER.format(
                    context=format_context(results),
                    level=level,
                    topic=topic_title(topic_id),
                    score=score if score is not None else "unknown",
                    question=question,
                ),
                system=prompts.TUTOR_SYSTEM.format(level=level),
                history=history,
            )
            return strip_invalid_citations(answer, len(results)), "llm", sources
        except LLMUnavailable:
            pass
    return extractive_answer(results), "offline", sources
