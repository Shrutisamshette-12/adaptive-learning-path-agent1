# Update: YouTube videos + chat fixes

## What changed
1. **YouTube video explanations**: topic Video screen now searches YouTube (plays inside the page on web); any concept can be searched. The AI Assistant understands "show me a video on RAG" and returns video cards.
2. **Chat fixes**
   - Retrieval no longer favours the topic you are studying over the right answer (this caused "I do not have that in the course material" for questions like "what is llm").
   - Short forms and plurals are understood (LLM, LLMs, RAG, ML, embeddings).
   - Follow-ups like "explain that more simply" now reuse your previous question for the search.
   - Hidden "thinking" tokens of Gemini 2.5 Flash are switched off, so answers are not cut short.
   - Knowledge base: 28 -> 39 chunks (definitions of LLM, tokens, embeddings, ML, ReAct, serving, pandas, hypothesis testing).
3. 53 backend tests (was 41): new tests for videos, follow-ups, "what is llm", and the retrieval evaluation set.

## How to enable YouTube
1. Google Cloud Console (https://console.cloud.google.com) -> select or create a project.
2. APIs & Services -> Library -> enable **YouTube Data API v3**.
3. Credentials -> Create credentials -> API key. (Optional: restrict it to YouTube Data API v3.)
4. Put it in `backend/.env`:  `YOUTUBE_API_KEY=your-key`
5. Restart the backend (Ctrl+C, then uvicorn again).
6. Check: http://localhost:8000/api/v1/videos/search?q=what is rag
   - `"mode": "youtube"` = real videos; `"mode": "link"` = key missing/invalid, shows a search link.

Free quota is 10,000 units per day; one search costs 100 units (about 100 searches/day). Results are cached for 24 hours.
