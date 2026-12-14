# GenAI Concepts Used in This Project

| # | Concept | Where in the code | What it does |
|---|---------|-------------------|--------------|
| 1 | **Large Language Model (LLM)** | `backend/app/genai/llm.py` | Calls Google Gemini over REST with system instructions, temperature and token limits. |
| 2 | **Prompt engineering** | `backend/app/genai/prompts.py` | Role prompting, grounding rules, few-shot examples (router), step-by-step reasoning (lessons), personalisation (level, score). |
| 3 | **Structured output (JSON mode)** | `llm.generate_json`, `service.py` | Quizzes, routing and replanning return JSON that is parsed and validated with Pydantic. |
| 4 | **Embeddings** | `llm.embed`, `retriever.py` | Gemini `gemini-embedding-001` turns text into vectors for semantic search. |
| 5 | **RAG (Retrieval-Augmented Generation)** | `knowledge_base.py`, `retriever.py`, `rag.py` | Chunk notes, embed, retrieve top-k, put them in the prompt, answer only from them with citations [1], [2]. |
| 6 | **Hybrid search** | `retriever.py` | Blends dense vector similarity with TF-IDF keyword similarity, plus a topic metadata boost. |
| 7 | **Agentic AI / multi-agent orchestration (LangGraph)** | `agents.py` | Graph: guard -> router -> (tutor / quiz generator / planner / canned) -> validator. Shared state, conditional edges. |
| 8 | **Intent routing** | `agents.router_node` | LLM classifies the message (keyword fallback offline). |
| 9 | **Guardrails** | `guardrails.py`, `service._validate_questions` | Prompt-injection filter, input limits, schema validation of LLM output, citation check, off-topic refusal. |
| 10 | **Conversation memory** | `memory.py` | Sliding window of the last turns per session. |
| 11 | **Adaptive personalisation** | `service.replan`, `service.explain` | Quiz score and level change the prompt; the rule engine decides mastered/practice/review, the LLM writes the message. |
| 12 | **Hallucination reduction** | `prompts.TUTOR_SYSTEM`, RAG | Grounded answers, citations, "say you don't know" rule. |
| 13 | **AI assessment analysis (rules + LLM)** | `service.analyze_assessment`, `src/data/personalizeRoadmap.ts` | Rules fix the level and the roadmap (skip topics scored 75%+, prioritise <60%); RAG + Gemini explain strengths, gaps, why the roadmap starts there, and first steps. The model cannot change the level or invent skills. |
| 14 | **Graceful degradation** | everywhere | No API key or no internet -> retrieval-only "offline mode" so the demo never breaks. |

## API endpoints (Swagger: http://localhost:8000/docs -> "Generative AI")
- `GET  /api/v1/genai/status`  - shows whether Gemini is connected, chunk count, concept list
- `POST /api/v1/genai/chat`    - multi-agent chat (returns answer, intent, sources, agent trace)
- `POST /api/v1/genai/explain` - personalised lesson for a topic
- `POST /api/v1/genai/quiz`    - LLM-generated multiple-choice quiz (validated JSON)
- `POST /api/v1/genai/analyze-assessment` - AI diagnostic after the skill test
- `POST /api/v1/genai/replan`  - adaptive next-step message from a quiz score

## Extend the knowledge base
Drop a Markdown file into `backend/knowledge/` named after a topic id, e.g. `ds-sql.md`. It is chunked and indexed automatically on the next start.

## Tests
`cd backend && pytest -v` (41 tests, the real LLM is never called).
