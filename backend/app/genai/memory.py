"""Conversation memory: a sliding window of the last N turns per learner/session (short-term memory)."""
from __future__ import annotations

from collections import defaultdict, deque
from typing import Deque, Dict, List

from app.core.config import settings


class ConversationMemory:
    def __init__(self) -> None:
        self._store: Dict[str, Deque[Dict[str, str]]] = defaultdict(
            lambda: deque(maxlen=settings.MEMORY_WINDOW_TURNS * 2)
        )

    def add(self, session_id: str, role: str, content: str) -> None:
        self._store[session_id].append({"role": role, "content": content})

    def history(self, session_id: str) -> List[Dict[str, str]]:
        return list(self._store[session_id])

    def clear(self, session_id: str) -> None:
        self._store.pop(session_id, None)


memory = ConversationMemory()
