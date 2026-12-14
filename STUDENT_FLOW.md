# Student Flow and Accounts

```
Welcome ──► Register ──► Choose goal ──► Skill assessment ──► AI analysis + personalised roadmap ──► Dashboard
   │                                                                                    ▲
   └──► Log in ───────────────────────────────────────────────────────────────────────┘
        (returning students go straight to the dashboard with their saved progress)

Learning loop per topic:
Concept ► AI explanation (RAG) ► Practice ► Quiz ► Score saved
   80%+ -> next topic unlocks | 60-79% -> practice + retake | <60% -> review with AI explanation
```

## What is saved per student (backend, table `learner_states`)
Goal, assessment result, roadmap status, current topic, quiz scores and topic progress.
It is saved automatically (about 1 second after a change) and restored on login, even after a page refresh.

## Auth endpoints (Swagger: /docs -> Authentication)
| Method | Path | Purpose |
|---|---|---|
| POST | `/api/v1/auth/register` | name + email + password (min 8 chars) -> token |
| POST | `/api/v1/auth/login` | email + password -> token + saved state |
| GET | `/api/v1/auth/me` | current student + saved state (Bearer token) |
| PUT | `/api/v1/auth/me/state` | save app state |

Passwords are hashed with PBKDF2-SHA256 (240k iterations, random salt). Sessions use signed JWT tokens (7 days).
Set `SECRET_KEY` in `backend/.env` before deploying.

## Known limits (next steps)
- The older `/learners/{id}/...` endpoints are not yet protected by the token.
- Native apps keep the token in memory only; use `expo-secure-store` for persistent mobile login.
- No password reset / email verification yet.
