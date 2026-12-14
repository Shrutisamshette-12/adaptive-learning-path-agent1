from fastapi import APIRouter, Depends, status
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db.database import get_db

router = APIRouter()


@router.get("/health")
def health_check(db: Session = Depends(get_db)):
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
