"""Tests for deployment-related database URL normalization and production safety checks."""
import pytest

from app.core.config import Settings
from app.db.database import get_engine, normalize_database_url


def test_normalize_database_url_converts_postgres_schemes():
    assert (
        normalize_database_url("postgres://user:pass@host:5432/db")
        == "postgresql+psycopg://user:pass@host:5432/db"
    )
    assert (
        normalize_database_url("postgresql://user:pass@host:5432/db?sslmode=require")
        == "postgresql+psycopg://user:pass@host:5432/db?sslmode=require"
    )
    assert (
        normalize_database_url("postgresql+psycopg://user:pass@host:5432/db")
        == "postgresql+psycopg://user:pass@host:5432/db"
    )
    assert normalize_database_url(None) is None


def test_production_settings_reject_default_secret_and_missing_db():
    bad_secret = Settings(
        ENVIRONMENT="production",
        DATABASE_URL="postgresql+psycopg://u:p@h:5432/d",
        CORS_ORIGINS="https://app.vercel.app",
    )
    with pytest.raises(RuntimeError, match="SECRET_KEY"):
        bad_secret.validate_production_settings()

    bad_db = Settings(
        ENVIRONMENT="production",
        SECRET_KEY="a-very-long-and-random-production-secret-key-123456",
        DATABASE_URL=None,
        CORS_ORIGINS="https://app.vercel.app",
    )
    with pytest.raises(RuntimeError, match="DATABASE_URL"):
        bad_db.validate_production_settings()

    good = Settings(
        ENVIRONMENT="production",
        SECRET_KEY="a-very-long-and-random-production-secret-key-123456",
        DATABASE_URL="postgres://u:p@h:5432/d",
        CORS_ORIGINS="https://app.vercel.app/",
    )
    good.validate_production_settings()
    assert good.CORS_ORIGINS == ["https://app.vercel.app"]


def test_production_get_engine_never_falls_back_to_sqlite(monkeypatch):
    from app.db import database

    monkeypatch.setattr(database.settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(database.settings, "DATABASE_URL", None)

    with pytest.raises(RuntimeError, match="PostgreSQL DATABASE_URL is required"):
        get_engine()
