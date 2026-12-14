"""Retrieval relevance test set (32 questions, 2 per curriculum topic).

Run:  cd backend && pytest tests/test_retrieval_eval.py -s
Works offline (TF-IDF only, no API key needed).
"""
import pytest

from app.core.config import settings
from app.genai.retriever import retriever

QUESTIONS = [
    ("What does the median tell us and how is it different from the mean?", "ds-stats"),
    ("How do I find outliers using the IQR rule?", "ds-stats"),
    ("What is the probability of two independent events both happening?", "ds-probability"),
    ("Explain Bayes theorem in simple words", "ds-probability"),
    ("What is the difference between INNER JOIN and LEFT JOIN?", "ds-sql"),
    ("When do I use HAVING instead of WHERE?", "ds-sql"),
    ("Which chart should I use to show the distribution of one variable?", "ds-viz"),
    ("Why is a truncated y-axis misleading in bar charts?", "ds-viz"),
    ("What is overfitting and how can I detect it?", "ds-ml-basics"),
    ("What is data leakage in a machine learning workflow?", "ds-ml-basics"),
    ("How does Lasso differ from Ridge regression?", "ds-regression"),
    ("What does R squared measure in linear regression?", "ds-regression"),
    ("Why is accuracy misleading for imbalanced data?", "ds-classification"),
    ("How are precision and recall calculated from the confusion matrix?", "ds-classification"),
    ("What are common mistakes with mutable default arguments in Python functions?", "ds-python"),
    ("How do list comprehensions work in Python?", "ds-python"),
    ("What is the meaning of cosine similarity between embeddings?", "ai-linalg"),
    ("What does a dot product tell us about two vectors?", "ai-linalg"),
    ("What is the role of the learning rate in gradient descent?", "ai-ml"),
    ("What does Adam optimizer add to gradient descent?", "ai-ml"),
    ("Why do neural networks need activation functions like ReLU?", "ai-nn"),
    ("How does backpropagation compute gradients?", "ai-nn"),
    ("What are residual connections and why do they help deep networks?", "ai-dl"),
    ("How does dropout reduce overfitting in deep learning?", "ai-dl"),
    ("Explain query key and value in self-attention", "ai-transformers"),
    ("What is the KV cache used for in transformer inference?", "ai-transformers"),
    ("What does temperature do when an LLM generates text?", "ai-genai"),
    ("How does an AI agent use tools and how does LangGraph model workflows?", "ai-genai"),
    ("What are the steps of a RAG pipeline?", "ai-rag"),
    ("Why use hybrid search with a reranker in retrieval augmented generation?", "ai-rag"),
    ("How to use async and await in FastAPI for LLM calls?", "ai-python"),
    ("What is hallucination and how do we reduce it with grounding?", "ai-genai"),
]


@pytest.fixture(autouse=True)
def offline(monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", None)
    retriever.build(force=True)


def test_retrieval_relevance_on_test_set():
    top1 = top3 = 0
    for question, topic in QUESTIONS:
        ids = [r.chunk.topic_id for r in retriever.search(question, top_k=3)]
        top1 += bool(ids) and ids[0] == topic
        top3 += topic in ids
    n = len(QUESTIONS)
    print(f"top-1 {top1}/{n} ({100 * top1 // n}%), top-3 {top3}/{n} ({100 * top3 // n}%)")
    assert n >= 30
    assert top3 / n >= 0.90
    assert top1 / n >= 0.80
