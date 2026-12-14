"""Tests for the YouTube feature and the chat-quality fixes (offline, no real API calls)."""
import zlib

import pytest

from app.core.config import settings
from app.genai import agents
from app.genai.llm import llm_client
from app.genai.rag import contextual_query
from app.genai.retriever import retriever, tokenize
from app.services import youtube_service


@pytest.fixture(autouse=True)
def clean(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", None)
    monkeypatch.setattr(settings, "YOUTUBE_API_KEY", None)
    youtube_service._cache.clear()
    retriever.build(force=True)
    yield
    monkeypatch.undo()
    retriever.build(force=True)


# ---------------- chat quality ----------------
def test_tokenizer_handles_plurals_and_abbreviations():
    assert "llm" in tokenize("What are LLMs?") and "language" in tokenize("what is llm")
    assert "embedding" in tokenize("embeddings")


def test_what_is_llm_finds_the_llm_notes():
    top = retriever.search("what is llm")
    assert top and top[0].chunk.topic_id == "ai-genai" and "Large Language Model" in top[0].chunk.title


def test_beginner_definitions_exist():
    assert retriever.search("what is machine learning")[0].chunk.topic_id == "ds-ml-basics"
    assert retriever.search("what is an embedding")[0].chunk.topic_id == "ai-rag"
    assert retriever.search("explain zero-shot and few-shot prompting")[0].chunk.topic_id == "ai-genai"


def test_follow_up_uses_previous_question():
    hist = [{"role": "user", "content": "What is RAG?"}, {"role": "assistant", "content": "..."}]
    assert "RAG" in contextual_query("explain that more simply", hist)
    assert contextual_query("What is SQL?", hist) == "What is SQL?"  # a new, self-contained question
    assert contextual_query("explain that", None) == "explain that"


def test_second_and_third_question_are_answered():
    sid = "multi-turn"
    for q in ["What is RAG?", "explain that more simply", "What is an LLM?"]:
        r = agents.run_agent({"message": q, "session_id": sid, "level": "Beginner", "trace": []})
        assert r["answer"] and "couldn't find" not in r["answer"].lower(), q


def test_topic_bonus_does_not_hide_the_right_chunk(monkeypatch):
    """Regression: with embeddings, a topic bonus used to push ML chunks ahead of the LLM notes."""
    def fake_embed(texts, task_type="RETRIEVAL_DOCUMENT"):
        out = []
        for t in texts:
            v = [0.2] * 64  # shared baseline so all cosines are close, like real embeddings
            for tok in tokenize(t):
                v[zlib.crc32(tok.encode()) % 64] += 1.0
            out.append(v)
        return out

    monkeypatch.setattr(settings, "GEMINI_API_KEY", "fake")
    monkeypatch.setattr(llm_client, "embed", fake_embed)
    retriever.build(force=True)
    assert retriever.dense_enabled
    top = retriever.search("what is llm", topic_id="ds-ml-basics")
    assert any(r.chunk.topic_id == "ai-genai" and "LLM" in r.chunk.title for r in top[:2])


# ---------------- YouTube ----------------
def test_video_search_without_key_returns_a_link(client):
    r = client.get("/api/v1/videos/search", params={"q": "backpropagation"}).json()
    assert r["mode"] == "link" and r["videos"] == [] and "youtube.com/results" in r["search_url"]


def test_video_search_validates_input(client):
    assert client.get("/api/v1/videos/search", params={"q": "a"}).status_code == 422
    assert client.get("/api/v1/videos/search").status_code == 422


def test_duration_parser():
    assert youtube_service.parse_duration("PT12M5S") == "12:05"
    assert youtube_service.parse_duration("PT1H2M3S") == "1:02:03"
    assert youtube_service.parse_duration("PT45S") == "0:45"
    assert youtube_service.parse_duration(None) == ""


class _Resp:
    def __init__(self, data, status=200):
        self._d, self.status_code = data, status

    def json(self):
        return self._d

    def raise_for_status(self):
        pass


class _FakeClient:
    calls = 0

    def __init__(self, *a, **k):
        pass

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False

    def get(self, url, params=None):
        _FakeClient.calls += 1
        if url == youtube_service.SEARCH_URL:
            return _Resp({"items": [{"id": {"videoId": "abc123"}, "snippet": {
                "title": "RAG explained", "channelTitle": "Some Channel", "publishedAt": "2025-01-02T00:00:00Z",
                "thumbnails": {"medium": {"url": "https://i.ytimg.com/vi/abc123/mqdefault.jpg"}}}}]})
        return _Resp({"items": [{"id": "abc123", "contentDetails": {"duration": "PT9M30S"}}]})


def test_video_search_with_key_and_cache(monkeypatch, client):
    monkeypatch.setattr(settings, "YOUTUBE_API_KEY", "fake-key")
    monkeypatch.setattr(youtube_service.httpx, "Client", _FakeClient)
    _FakeClient.calls = 0
    r = client.get("/api/v1/videos/search", params={"q": "what is rag"}).json()
    assert r["mode"] == "youtube" and r["videos"][0]["video_id"] == "abc123"
    assert r["videos"][0]["duration"] == "9:30" and r["videos"][0]["embed_url"].endswith("/embed/abc123")
    calls = _FakeClient.calls
    client.get("/api/v1/videos/search", params={"q": "what is rag"})  # cached: no new API calls
    assert _FakeClient.calls == calls


def test_chat_video_intent(monkeypatch):
    r = agents.run_agent({"message": "show me a video on RAG", "session_id": "v1", "level": "Beginner", "trace": []})
    assert r["intent"] == "video" and r["mode"] == "link" and "youtube.com/results" in r["search_url"]

    monkeypatch.setattr(settings, "YOUTUBE_API_KEY", "fake-key")
    monkeypatch.setattr(youtube_service.httpx, "Client", _FakeClient)
    r = agents.run_agent({"message": "I want a youtube tutorial on SQL joins", "session_id": "v2", "level": "Beginner", "trace": []})
    assert r["mode"] == "youtube" and r["videos"] and "RAG explained" in r["answer"]
