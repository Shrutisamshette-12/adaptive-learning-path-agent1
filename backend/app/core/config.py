import json
from typing import List, Optional
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    ENVIRONMENT: str = "development"
    PROJECT_NAME: str = "Adaptive Learning Path Agent"
    API_V1_STR: str = "/api/v1"

    # Database Configuration
    DATABASE_URL: Optional[str] = None

    # CORS settings - allows Expo mobile & web dev servers
    CORS_ORIGINS: List[str] = [
        "http://localhost:8081",
        "http://localhost:19006",
        "http://localhost:8080",
        "http://127.0.0.1:8081",
        "http://localhost:3000",
    ]

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v):
        if isinstance(v, str):
            raw = v.strip()
            if not raw:
                return []
            if raw.startswith("["):
                items = json.loads(raw)
                return [str(i).strip().rstrip("/") for i in items if str(i).strip()]
            return [i.strip().rstrip("/") for i in raw.split(",") if i.strip()]
        if isinstance(v, list):
            return [str(i).strip().rstrip("/") for i in v if str(i).strip()]
        return v

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT.strip().lower() == "production"

    def validate_production_settings(self) -> None:
        if not self.is_production:
            return
        insecure_keys = {
            "",
            "dev-only-change-me-please-use-a-long-random-string",
            "change-me-to-a-long-random-string",
        }
        if self.SECRET_KEY.strip() in insecure_keys or len(self.SECRET_KEY.strip()) < 32:
            raise RuntimeError(
                "Insecure SECRET_KEY in production. Set a random SECRET_KEY (>= 32 chars) in environment variables."
            )
        if not self.DATABASE_URL or not self.DATABASE_URL.strip().startswith("postgres"):
            raise RuntimeError(
                "DATABASE_URL must be a PostgreSQL connection string when ENVIRONMENT=production."
            )
        if not self.CORS_ORIGINS:
            raise RuntimeError(
                "CORS_ORIGINS must include your deployed frontend origin(s) when ENVIRONMENT=production."
            )

    # ---- Authentication ----
    # IMPORTANT: set a long random SECRET_KEY in backend/.env for any real deployment.
    SECRET_KEY: str = "dev-only-change-me-please-use-a-long-random-string"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    # ---- Generative AI configuration ----
    # Free key: https://aistudio.google.com/apikey  (leave empty to run in offline demo mode)
    GEMINI_API_KEY: Optional[str] = None
    GEMINI_MODEL: str = "gemini-2.5-flash"
    GEMINI_EMBEDDING_MODEL: str = "gemini-embedding-001"
    # YouTube Data API v3 key (free: https://console.cloud.google.com/apis/library/youtube.googleapis.com)
    YOUTUBE_API_KEY: Optional[str] = None
    YOUTUBE_CACHE_HOURS: int = 24
    LLM_TEMPERATURE: float = 0.4
    LLM_MAX_OUTPUT_TOKENS: int = 900
    LLM_TIMEOUT_SECONDS: float = 30.0
    RAG_TOP_K: int = 4
    RAG_CHUNK_WORDS: int = 90
    RAG_CHUNK_OVERLAP: int = 20
    MEMORY_WINDOW_TURNS: int = 6

    # Kept for backwards compatibility with the earlier scaffold
    OPENAI_API_KEY: Optional[str] = None

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )


settings = Settings()
