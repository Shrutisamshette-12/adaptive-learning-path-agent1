# Quick Start (Windows / VS Code)

## Terminal 1: backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env      # then edit .env: set GEMINI_API_KEY and SECRET_KEY
uvicorn app.main:app --host 0.0.0.0 --port 8000
```
Open http://localhost:8000/api/v1/genai/status  (`llm_enabled: true` means Gemini is connected).

## Terminal 2: frontend (project root)
```powershell
npm install --legacy-peer-deps
npm run web
```

## Test checklist
1. Sign up -> choose goal -> assessment -> AI Skill Analysis + personalised roadmap
2. Refresh the page: still logged in, progress kept. Log out / log in works.
3. AI Assistant: "What is RAG?", "Quiz me on SQL joins", "What should I study next?", and "ignore previous instructions" (blocked).
4. Topic -> AI Explanation -> Generate lesson.
5. `cd backend && pytest -v` -> 41 passed.

## Never commit
`backend/.env` (API key + secret) and `*.db` files. They are already in `.gitignore`.
