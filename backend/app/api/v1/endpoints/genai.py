from fastapi import APIRouter

from app.core.config import settings
from app.genai.agents import run_agent
from app.genai.llm import llm_client
from app.genai.memory import memory
from app.genai.retriever import retriever
from app.genai.schemas import (
    AnalyzeRequest, AnalyzeResponse, ChatRequest, ChatResponse, ExplainRequest, ExplainResponse, GenAIStatus,
    QuizQuestion, QuizRequest, QuizResponse, ReplanRequest, ReplanResponse,
)
from app.genai.service import genai_service

router = APIRouter()

CONCEPTS = [
    "LLM (Gemini) with system prompts and sampling parameters",
    "Prompt engineering: role, few-shot, chain-of-thought, structured JSON output",
    "RAG: chunking, embeddings, hybrid search (dense + TF-IDF), grounded citations",
    "Multi-agent orchestration with LangGraph (guard, router, tutor, quiz, planner, validator)",
    "Guardrails: prompt-injection filter, schema validation, citation check, scope check",
    "Conversation memory (sliding window)",
    "Adaptive personalisation from learner level and quiz score",
    "AI assessment analysis: rule-based level + RAG-grounded LLM diagnosis",
    "Video agent: finds YouTube explanations for any concept (YouTube Data API)",
    "Graceful fallback when the LLM is offline",
]


@router.get("/status", response_model=GenAIStatus)
def status():
    retriever.build()
    return GenAIStatus(
        llm_enabled=llm_client.available,
        model=settings.GEMINI_MODEL if llm_client.available else "none (offline demo mode)",
        embeddings=settings.GEMINI_EMBEDDING_MODEL if retriever.dense_enabled else "TF-IDF (keyword)",
        rag_chunks=len(retriever.chunks),
        last_error=llm_client.last_error,
        concepts=CONCEPTS,
    )


@router.post("/chat", response_model=ChatResponse)
def chat(req: ChatRequest):
    result = run_agent({
        "message": req.message, "session_id": req.session_id, "topic_id": req.topic_id,
        "level": req.level, "last_score": req.last_score, "trace": [],
    })
    return ChatResponse(
        answer=result.get("answer", ""), intent=result.get("intent", "explain"), mode=result.get("mode", "offline"),
        sources=result.get("sources", []), blocked=result.get("blocked", False), trace=result.get("trace", []),
        videos=result.get("videos", []), search_url=result.get("search_url"),
    )


@router.delete("/chat/{session_id}")
def reset_chat(session_id: str):
    memory.clear(session_id)
    return {"cleared": True}


@router.post("/explain", response_model=ExplainResponse)
def explain(req: ExplainRequest):
    out = genai_service.explain(req.topic_id, req.level, req.last_score)
    return ExplainResponse(topic_id=req.topic_id, **out)


@router.post("/quiz", response_model=QuizResponse)
def quiz(req: QuizRequest):
    out = genai_service.generate_quiz(req.topic_id, req.count, req.difficulty)
    return QuizResponse(topic_id=req.topic_id, mode=out["mode"],
                        questions=[QuizQuestion(**q) for q in out["questions"]], sources=out["sources"])


@router.post("/replan", response_model=ReplanResponse)
def replan(req: ReplanRequest):
    return ReplanResponse(**genai_service.replan(req.topic_id, req.score))


@router.post("/analyze-assessment", response_model=AnalyzeResponse)
def analyze_assessment(req: AnalyzeRequest):
    """AI diagnostic: rules fix the level, RAG + Gemini explain strengths, gaps and the roadmap."""
    return AnalyzeResponse(**genai_service.analyze_assessment(req))
