"""Authentication + per-student state.

POST /auth/register   create an account (name, email, password) -> token
POST /auth/login      email + password -> token
GET  /auth/me         current student + their saved app state (needs Bearer token)
PUT  /auth/me/state   save the student's app state snapshot
"""
import json
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from app.core.security import create_access_token, decode_access_token, hash_password, verify_password
from app.db.database import get_db
from app.models.models import LearnerProfile, LearnerState, User

router = APIRouter()
bearer = HTTPBearer(auto_error=False)

MAX_STATE_BYTES = 400_000


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class PublicUser(BaseModel):
    id: str
    name: str
    email: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: PublicUser
    state: Optional[Dict[str, Any]] = None


class StateUpdate(BaseModel):
    state: Dict[str, Any]


def _public(user: User) -> PublicUser:
    return PublicUser(id=user.id, name=user.name, email=user.email)


def _load_state(db: Session, user_id: str) -> Optional[Dict[str, Any]]:
    row = db.query(LearnerState).filter(LearnerState.user_id == user_id).first()
    if not row:
        return None
    try:
        return json.loads(row.state_json)
    except json.JSONDecodeError:
        return None


def get_current_user(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    if not creds:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated")
    user_id = decode_access_token(creds.credentials)
    user = db.query(User).filter(User.id == user_id).first() if user_id else None
    if not user:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired token")
    return user


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(body: RegisterRequest, db: Session = Depends(get_db)):
    email = body.email.lower()
    existing = db.query(User).filter(User.email == email).first()
    if existing and existing.password_hash:
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists. Please log in.")
    if existing:  # legacy account without a password: let the owner claim it
        existing.name = body.name.strip()
        existing.password_hash = hash_password(body.password)
        user = existing
    else:
        user = User(name=body.name.strip(), email=email, password_hash=hash_password(body.password))
        db.add(user)
        db.flush()
        db.add(LearnerProfile(user_id=user.id, learning_goal="data-scientist"))
    db.commit()
    db.refresh(user)
    return AuthResponse(access_token=create_access_token(user.id), user=_public(user), state=_load_state(db, user.id))


@router.post("/login", response_model=AuthResponse)
def login(body: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == body.email.lower()).first()
    if not user or not verify_password(body.password, user.password_hash):
        # same message for both cases so emails cannot be probed
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password.")
    return AuthResponse(access_token=create_access_token(user.id), user=_public(user), state=_load_state(db, user.id))


@router.get("/me", response_model=AuthResponse)
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return AuthResponse(access_token="", user=_public(user), state=_load_state(db, user.id))


@router.put("/me/state")
def save_state(body: StateUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    raw = json.dumps(body.state)
    if len(raw.encode("utf-8")) > MAX_STATE_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "State too large")
    row = db.query(LearnerState).filter(LearnerState.user_id == user.id).first()
    if row:
        row.state_json = raw
    else:
        db.add(LearnerState(user_id=user.id, state_json=raw))
    db.commit()
    return {"saved": True}
