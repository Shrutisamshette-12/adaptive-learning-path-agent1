"""
GenAIService: implements the agent interfaces that were left as stubs in
app/services/agent_interfaces.py (IQuizService, IAdaptiveReplanningService, ...).

Every method has an LLM path (RAG + structured JSON) and a deterministic fallback.
"""
from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import ValidationError

from app.genai import prompts
from app.genai.llm import LLMUnavailable, llm_client
from app.genai.rag import extractive_answer, format_context, to_sources, topic_title
from app.genai.retriever import retriever
from app.genai.schemas import AnalyzeRequest, QuizQuestion
from app.services.adaptive_service import get_adaptive_recommendation


class GenAIService:
    # ------------------------------------------------ personalised lesson
    def explain(self, topic_id: str, level: str, score: Optional[int]) -> Dict[str, Any]:
        title = topic_title(topic_id)
        results = retriever.search(f"{title} explained", top_k=4, topic_id=topic_id)
        sources = to_sources(results)
        extra = ""
        if score is not None and score < 60:
            extra = "The learner struggled on this topic (low score): use simpler words and an everyday analogy.\n"
        elif score is not None and score >= 80:
            extra = "The learner scored well: add one deeper insight or common pitfall.\n"
        if llm_client.available and results:
            try:
                text = llm_client.generate(
                    prompts.EXPLAIN_USER.format(context=format_context(results), topic=title, level=level,
                                                score=score if score is not None else "unknown", extra=extra),
                    system=prompts.EXPLAIN_SYSTEM.format(level=level), max_tokens=700)
                return {"explanation": text, "mode": "llm", "sources": sources}
            except LLMUnavailable:
                pass
        body = "\n\n".join(f"**{r.chunk.title}**\n{r.chunk.text}" for r in results[:2]) or "No material found."
        return {"explanation": f"## {title}\n\n{body}", "mode": "offline", "sources": sources}

    # ------------------------------------------------ quiz generation (IQuizService)
    def generate_quiz(self, topic_id: str, count: int = 3, difficulty: str = "Beginner") -> Dict[str, Any]:
        title = topic_title(topic_id)
        results = retriever.search(title, top_k=4, topic_id=topic_id)
        sources = to_sources(results)
        if llm_client.available and results:
            try:
                data = llm_client.generate_json(
                    prompts.QUIZ_USER.format(context=format_context(results), topic=title),
                    system=prompts.QUIZ_SYSTEM.format(count=count, difficulty=difficulty), max_tokens=1400)
                questions = self._validate_questions(data.get("questions", []))
                if questions:
                    return {"questions": [q.model_dump() for q in questions[:count]], "mode": "llm", "sources": sources}
            except (LLMUnavailable, ValueError, AttributeError):
                pass
        return {"questions": self._offline_questions(topic_id, count), "mode": "offline", "sources": sources}

    @staticmethod
    def _validate_questions(raw: List[Dict[str, Any]]) -> List[QuizQuestion]:
        """Output guardrail: drop any question that does not match the schema."""
        good: List[QuizQuestion] = []
        for item in raw:
            try:
                good.append(QuizQuestion(**item))
            except (ValidationError, TypeError):
                continue
        return good

    @staticmethod
    def _offline_questions(topic_id: str, count: int) -> List[Dict[str, Any]]:
        """Fallback: 'which statement matches the course notes' questions built from retrieved chunks."""
        results = retriever.search(topic_title(topic_id), top_k=6, topic_id=topic_id)
        others = [r for r in retriever.chunks if r.topic_id != topic_id]
        questions: List[Dict[str, Any]] = []
        for i, r in enumerate(results[:count]):
            correct = r.chunk.text.split(". ")[0].strip().rstrip(".") + "."
            distractors = [o.text.split(". ")[0].strip().rstrip(".") + "." for o in others[i * 3 : i * 3 + 3]]
            while len(distractors) < 3:
                distractors.append("None of the course notes say this.")
            options = distractors[:3]
            options.insert(i % 4, correct)
            questions.append({"question": f"Which statement is from the course notes on '{r.chunk.title}'?",
                              "options": options, "correct_index": i % 4,
                              "explanation": "Taken directly from the course material."})
        return questions

    # ------------------------------------------------ adaptive replanning (IAdaptiveReplanningService)
    def replan(self, topic_id: str, score: int) -> Dict[str, Any]:
        rec = get_adaptive_recommendation(score)  # rule decides status (safe, deterministic)
        base = {"status": rec.status, "score": score, "actions": rec.actions,
                "recommended_resources": rec.recommended_resources}
        title = topic_title(topic_id)
        results = retriever.search(title, top_k=3, topic_id=topic_id)
        if llm_client.available and results:
            try:
                data = llm_client.generate_json(
                    prompts.REPLAN_USER.format(topic=title, score=score, status=rec.status,
                                               context=format_context(results)),
                    system=prompts.REPLAN_SYSTEM, max_tokens=400)
                return {**base, "message": str(data.get("message", rec.message)),
                        "focus_areas": [str(x) for x in data.get("focus_areas", [])][:3],
                        "study_tips": [str(x) for x in data.get("study_tips", [])][:3], "mode": "llm"}
            except (LLMUnavailable, ValueError, AttributeError):
                pass
        focus = [r.chunk.title.split(" - ")[-1] for r in results[:2]] if rec.status != "mastered" else []
        return {**base, "message": rec.message, "focus_areas": focus, "study_tips": [], "mode": "offline"}

    # ------------------------------------------------ assessment analysis (AI diagnostic)
    @staticmethod
    def level_for(score: int) -> str:
        """Rules decide the level so it is predictable; the LLM only explains it."""
        return "Beginner" if score < 40 else "Intermediate" if score < 70 else "Advanced"

    def analyze_assessment(self, req: AnalyzeRequest) -> Dict[str, Any]:
        level = self.level_for(req.overall_score)
        ranked = sorted(req.skills, key=lambda x: x.percentage)
        weak = [x for x in ranked if x.percentage < 60][:4]
        strong = [x for x in reversed(ranked) if x.percentage >= 75][:4]
        weak_names = [x.skill for x in weak]
        strengths = [f"{x.skill} ({x.percentage}%)" for x in strong] or ["Motivation to learn: you completed the full diagnostic"]
        start = req.start_topic or "the first topic in your roadmap"

        query = " ".join(weak_names + [req.goal_title]) or req.goal_title
        results = retriever.search(query, top_k=4)
        sources = to_sources(results)

        if llm_client.available:
            try:
                data = llm_client.generate_json(
                    prompts.ANALYSIS_USER.format(
                        goal=req.goal_title, score=req.overall_score, level=level,
                        strong=", ".join(f"{x.skill} {x.percentage}%" for x in strong) or "none",
                        weak=", ".join(f"{x.skill} {x.percentage}%" for x in weak) or "none",
                        all_skills=", ".join(f"{x.skill} {x.percentage}%" for x in ranked) or "n/a",
                        start_topic=start, context=format_context(results) or "(none)"),
                    system=prompts.ANALYSIS_SYSTEM, max_tokens=700)
                gaps = [
                    {"skill": str(g.get("skill", "")), "advice": str(g.get("advice", ""))}
                    for g in data.get("gaps", []) if isinstance(g, dict) and g.get("skill") in weak_names  # guardrail
                ]
                steps = [str(x) for x in data.get("first_steps", [])][:3]
                if data.get("headline") and data.get("summary") and data.get("why_roadmap") and steps:
                    return {"level": level, "headline": str(data["headline"]), "summary": str(data["summary"]),
                            "strengths": strengths, "gaps": gaps, "why_roadmap": str(data["why_roadmap"]),
                            "first_steps": steps, "mode": "llm", "sources": sources}
            except (LLMUnavailable, ValueError, AttributeError, TypeError):
                pass

        # ---- offline fallback: deterministic text built from the same data ----
        gaps = [{"skill": x.skill, "advice": f"You scored {x.percentage}% here. Review the basics, then practise with short quizzes."} for x in weak]
        headline = {"Beginner": "A solid starting point: let's build your foundations",
                    "Intermediate": "Good base: let's close the gaps",
                    "Advanced": "Strong results: let's go deeper"}[level]
        summary = (f"You scored {req.overall_score}% overall, which places you at the {level} level for {req.goal_title}. "
                   + (f"Your weakest areas are {', '.join(weak_names)}." if weak_names else "You showed no clear weak areas."))
        why = (f"Your roadmap starts at {start}. Topics where you scored 75% or more are skipped, "
               "and topics linked to your weaker skills are prioritised.")
        steps = ([f"Study {weak_names[0]} for 30 minutes" if weak_names else "Start your first roadmap topic",
                  "Ask the AI tutor to explain one concept you found hard",
                  "Take the topic quiz to unlock the next step"])
        return {"level": level, "headline": headline, "summary": summary, "strengths": strengths, "gaps": gaps,
                "why_roadmap": why, "first_steps": steps, "mode": "offline", "sources": sources}


genai_service = GenAIService()
