"""
Multi-agent workflow built with LangGraph.

           +--------+   explain    +----------+
 message ->| guard  |------------->| tutor    |--+
           +---+----+              +----------+  |
               | blocked                          |
               v                  +----------+   |   +----------+
             (END)        quiz    | quiz_gen |---+-->| validate |--> END
                                  +----------+   |   +----------+
                          plan    +----------+   |
                                  | planner  |---+
                                  +----------+

Nodes share a typed state object. The router node uses the LLM to classify intent
(with a keyword fallback when offline), then conditional edges send the message to a
specialised agent. This is the "agentic AI / multi-agent orchestration" concept.
"""
from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, TypedDict

from langgraph.graph import END, StateGraph

from app.genai import prompts
from app.genai.guardrails import check_input
from app.genai.llm import LLMUnavailable, llm_client, parse_json_loose
from app.genai.memory import memory
from app.genai.rag import answer_question, topic_title
from app.genai.schemas import SourceRef


class AgentState(TypedDict, total=False):
    message: str
    session_id: str
    topic_id: Optional[str]
    level: str
    last_score: Optional[int]
    intent: str
    answer: str
    mode: str
    sources: List[SourceRef]
    videos: List[Dict[str, Any]]
    search_url: Optional[str]
    blocked: bool
    trace: List[str]


def _trace(state: AgentState, step: str) -> List[str]:
    return [*state.get("trace", []), step]


# ------------------------------------------------------------------ nodes
def guard_node(state: AgentState) -> AgentState:
    ok, reason, cleaned = check_input(state["message"])
    if not ok:
        return {"blocked": True, "answer": reason or "Blocked.", "intent": "blocked", "mode": "guardrail",
                "sources": [], "trace": _trace(state, "guardrail:blocked")}
    return {"message": cleaned, "blocked": False, "trace": _trace(state, "guardrail:ok")}


_KEYWORDS = {
    "video": ["video", "youtube", "watch", "tutorial", "lecture"],
    "quiz": ["quiz", "test me", "practice question", "mcq", "questions on"],
    "plan": ["what should i study", "study next", "roadmap", "learning path", "my path", "why did my", "next topic", "schedule"],
    "smalltalk": ["hi", "hello", "hey", "thanks", "thank you", "good morning"],
}
_OFF_TOPIC = ["cricket", "movie", "weather", "recipe", "football", "stock price", "celebrity", "song lyrics"]


def _keyword_intent(message: str) -> str:
    low = message.lower().strip(" !.?")
    if any(w in low for w in _OFF_TOPIC):
        return "off_topic"
    for intent in ("video", "quiz", "plan"):
        if any(k in low for k in _KEYWORDS[intent]):
            return intent
    if low in _KEYWORDS["smalltalk"] or re.fullmatch(r"(hi|hello|hey)\b.*", low) and len(low.split()) <= 3:
        return "smalltalk"
    return "explain"


def router_node(state: AgentState) -> AgentState:
    intent, hint, how = None, None, "keyword"
    if llm_client.available:
        try:
            data = parse_json_loose(llm_client.generate(
                f'Message: "{state["message"]}"', system=prompts.ROUTER_SYSTEM, json_mode=True,
                temperature=0.0, max_tokens=80))
            intent, hint, how = data.get("intent"), data.get("topic_hint"), "llm"
        except (LLMUnavailable, ValueError, AttributeError):
            intent = None
    if intent not in {"explain", "quiz", "plan", "video", "smalltalk", "off_topic"}:
        intent, how = _keyword_intent(state["message"]), "keyword"
    update: AgentState = {"intent": intent, "trace": _trace(state, f"router:{intent} ({how})")}
    if hint and hint != "null" and not state.get("topic_id"):
        update["topic_id"] = hint
    return update


def tutor_node(state: AgentState) -> AgentState:
    history = memory.history(state["session_id"])
    answer, mode, sources = answer_question(
        state["message"], state.get("topic_id"), state.get("level", "Beginner"), state.get("last_score"), history)
    return {"answer": answer, "mode": mode, "sources": sources,
            "trace": _trace(state, f"tutor:RAG({len(sources)} chunks, {mode})")}


def quiz_node(state: AgentState) -> AgentState:
    from app.genai.service import genai_service  # local import avoids a cycle

    topic = state.get("topic_id") or "ds-stats"
    quiz = genai_service.generate_quiz(topic, count=2, difficulty=state.get("level", "Beginner"))
    lines = [f"Quick check on {topic_title(topic)}:"]
    for i, q in enumerate(quiz["questions"], start=1):
        opts = " ".join(f"({chr(65 + j)}) {o}" for j, o in enumerate(q["options"]))
        lines.append(f"{i}. {q['question']}  {opts}")
    lines.append("Open the Quiz tab on the topic page to answer and get graded.")
    return {"answer": "\n".join(lines), "mode": quiz["mode"], "sources": quiz["sources"],
            "trace": _trace(state, f"quiz_generator:{quiz['mode']}")}


def planner_node(state: AgentState) -> AgentState:
    score = state.get("last_score")
    if score is None:
        text = ("Your roadmap adapts to your quiz scores: 80+ unlocks the next topic, 60-79 adds practice drills, "
                "below 60 triggers a review with a fresh explanation. Finish a topic quiz and I'll personalise the next steps.")
        return {"answer": text, "mode": "rules", "sources": [], "trace": _trace(state, "planner:rules")}
    from app.genai.service import genai_service

    plan = genai_service.replan(state.get("topic_id") or "ds-stats", score)
    text = f"{plan['message']} Next: " + ", ".join(plan["actions"]).replace("_", " ") + "."
    if plan["focus_areas"]:
        text += " Focus on: " + ", ".join(plan["focus_areas"]) + "."
    return {"answer": text, "mode": plan["mode"], "sources": [], "trace": _trace(state, f"planner:{plan['mode']}")}


_VIDEO_FILLER = re.compile(
    r"\b(show|me|give|find|suggest|recommend|a|an|the|some|any|video|videos|youtube|watch|tutorial|tutorials|lecture|"
    r"on|about|of|for|please|can|you|could|i|want|to|see|need|explanation|related)\b")


def video_node(state: AgentState) -> AgentState:
    from app.services.youtube_service import search_videos  # local import keeps the graph importable offline

    topic = " ".join(_VIDEO_FILLER.sub(" ", state["message"].lower()).replace("?", " ").split())
    query = topic or topic_title(state.get("topic_id"))
    if not query.endswith("explained"):
        query += " explained"
    res = search_videos(query, 3)
    if res["mode"] == "youtube" and res["videos"]:
        lines = [f"Here are video explanations for \"{res['query']}\":"]
        for i, v in enumerate(res["videos"], start=1):
            extra = f" ({v['duration']})" if v["duration"] else ""
            lines.append(f"{i}. {v['title']} - {v['channel']}{extra}")
        lines.append("Tap a video card below to watch it.")
        answer, mode = "\n".join(lines), "youtube"
    else:
        answer = (res.get("message") or "No videos found.") + " Open the link below to watch on YouTube."
        mode = "link"
    return {"answer": answer, "mode": mode, "sources": [], "videos": res["videos"], "search_url": res["search_url"],
            "trace": _trace(state, f"video:{mode}")}


def canned_node(state: AgentState) -> AgentState:
    text = prompts.OFF_TOPIC_REPLY if state["intent"] == "off_topic" else prompts.SMALLTALK_REPLY
    return {"answer": text, "mode": "canned", "sources": [], "trace": _trace(state, f"canned:{state['intent']}")}


def validate_node(state: AgentState) -> AgentState:
    answer = (state.get("answer") or "").strip() or "Sorry, I couldn't produce an answer. Please rephrase."
    return {"answer": answer, "trace": _trace(state, "validator:ok")}


# ------------------------------------------------------------------ graph
def _after_guard(state: AgentState) -> str:
    return "end" if state.get("blocked") else "router"


def _after_router(state: AgentState) -> str:
    return {"explain": "tutor", "quiz": "quiz", "plan": "planner", "video": "video"}.get(state["intent"], "canned")


def build_graph():
    g = StateGraph(AgentState)
    g.add_node("guard", guard_node)
    g.add_node("router", router_node)
    g.add_node("tutor", tutor_node)
    g.add_node("quiz", quiz_node)
    g.add_node("video", video_node)
    g.add_node("planner", planner_node)
    g.add_node("canned", canned_node)
    g.add_node("validate", validate_node)

    g.set_entry_point("guard")
    g.add_conditional_edges("guard", _after_guard, {"end": END, "router": "router"})
    g.add_conditional_edges("router", _after_router,
                            {"tutor": "tutor", "quiz": "quiz", "planner": "planner", "video": "video", "canned": "canned"})
    for node in ("tutor", "quiz", "planner", "video", "canned"):
        g.add_edge(node, "validate")
    g.add_edge("validate", END)
    return g.compile()


_graph = None


def run_agent(state: Dict[str, Any]) -> AgentState:
    global _graph
    if _graph is None:
        _graph = build_graph()
    result: AgentState = _graph.invoke(state)
    if not result.get("blocked"):
        memory.add(state["session_id"], "user", state["message"])
        memory.add(state["session_id"], "assistant", result.get("answer", ""))
    return result
