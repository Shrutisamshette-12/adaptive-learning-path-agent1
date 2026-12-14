import logging
from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.database import get_db, init_db, SessionLocal
from app.db.seed import seed_database
from app.api.v1.api import api_router

logging.basicConfig(level=logging.INFO)
logging.getLogger("httpx").setLevel(logging.WARNING)  # httpx logs full URLs; keep API keys out of the console
logger = logging.getLogger("uvicorn.info")


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings.validate_production_settings()
    # Startup: Ensure tables exist and seed default curriculum
    logger.info("Initializing database schemas...")
    init_db()
    db = SessionLocal()
    try:
        logger.info("Seeding curriculum topics and demo learner...")
        seed_database(db)
    except Exception as e:
        logger.error(f"Error during startup database seed: {e}")
        if settings.is_production:
            raise
    finally:
        db.close()
    yield
    # Shutdown logic if needed
    logger.info("Shutting down Adaptive Learning Backend.")


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Backend API foundation for AI-Powered Adaptive Learning Path Agent",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

# CORS Configuration
# In production, only allow configured frontend origins; in development allow Expo/local clients
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS if settings.is_production else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Root Health Check: GET /health
@app.get("/health", tags=["Health"])
def root_health(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
        dialect = db.get_bind().dialect.name
        return {
            "status": "ok",
            "service": "adaptive-learning-agent",
            "version": "1.0.0",
            "database": dialect,
        }
    except Exception:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "status": "error",
                "service": "adaptive-learning-agent",
                "version": "1.0.0",
                "database": "disconnected",
            },
        )


# Include API v1 router: /api/v1/...
app.include_router(api_router, prefix=settings.API_V1_STR)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
