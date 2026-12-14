"""
Knowledge base loading + chunking (step 1 of the RAG pipeline).

Chunking splits documents into overlapping word windows so each piece is small enough to
embed precisely but overlaps its neighbour so ideas are not cut in half.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List

from app.core.config import settings
from app.genai.knowledge_data import KNOWLEDGE_DOCS

EXTRA_KNOWLEDGE_DIR = Path(__file__).resolve().parents[2] / "knowledge"


@dataclass
class Chunk:
    id: str
    topic_id: str
    title: str
    text: str
    metadata: Dict[str, str] = field(default_factory=dict)


def chunk_text(text: str, size: int, overlap: int) -> List[str]:
    words = text.split()
    if len(words) <= size:
        return [" ".join(words)]
    step = max(1, size - overlap)
    chunks = []
    for start in range(0, len(words), step):
        window = words[start : start + size]
        if window:
            chunks.append(" ".join(window))
        if start + size >= len(words):
            break
    return chunks


def load_chunks() -> List[Chunk]:
    chunks: List[Chunk] = []
    docs = list(KNOWLEDGE_DOCS)

    # Optional: any .md file in backend/knowledge/ is added. File name = topic id (e.g. ds-sql.md)
    if EXTRA_KNOWLEDGE_DIR.exists():
        for md in sorted(EXTRA_KNOWLEDGE_DIR.glob("*.md")):
            docs.append((md.stem, md.stem.replace("-", " ").title(), md.read_text(encoding="utf-8")))

    for doc_index, (topic_id, title, body) in enumerate(docs):
        for part_index, piece in enumerate(chunk_text(body, settings.RAG_CHUNK_WORDS, settings.RAG_CHUNK_OVERLAP)):
            chunks.append(
                Chunk(
                    id=f"{topic_id}#{doc_index}.{part_index}",
                    topic_id=topic_id,
                    title=title,
                    text=piece,
                    metadata={"source": title},
                )
            )
    return chunks
