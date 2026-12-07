from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import create_access_token, hash_password, new_id, verify_password
from app.config import settings
from app.db import get_db
from app.deps import get_current_user
from app.models import User
from app.schemas import LoginRequest, LoginResponse, RegisterRequest, UserOut
from app.services.audit_service import record_audit

router = APIRouter(prefix="/auth", tags=["auth"])


def _user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        created_at=user.created_at,
    )


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)) -> UserOut:
    existing = db.execute(select(User).where(User.email == payload.email.lower())).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"code": "CONFLICT", "message": "Email already registered", "errors": []},
        )

    user = User(
        id=new_id("usr"),
        email=payload.email.lower(),
        full_name=payload.full_name.strip(),
        password_hash=hash_password(payload.password),
        role="analyst",
    )
    db.add(user)
    record_audit(
        db,
        event_type="auth.register",
        actor_user_id=user.id,
        actor_email=user.email,
        resource_type="user",
        resource_id=user.id,
        action="REGISTER",
        ip_address=request.client.host if request.client else None,
        metadata={},
    )
    db.commit()
    db.refresh(user)
    return _user_out(user)


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)) -> LoginResponse:
    user = db.execute(select(User).where(User.email == payload.email.lower())).scalar_one_or_none()
    if not user or not verify_password(payload.password, user.password_hash):
        record_audit(
            db,
            event_type="auth.login_failed",
            actor_email=payload.email.lower(),
            resource_type="user",
            resource_id=user.id if user else None,
            action="LOGIN_FAILED",
            ip_address=request.client.host if request.client else None,
            metadata={},
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "UNAUTHORIZED", "message": "Invalid email or password", "errors": []},
        )

    token, expires_in = create_access_token(subject=user.id, email=user.email, role=user.role)
    record_audit(
        db,
        event_type="auth.login",
        actor_user_id=user.id,
        actor_email=user.email,
        resource_type="user",
        resource_id=user.id,
        action="LOGIN",
        ip_address=request.client.host if request.client else None,
        metadata={},
    )
    db.commit()
    return LoginResponse(access_token=token, token_type="bearer", expires_in=expires_in, user=_user_out(user))


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)) -> UserOut:
    return _user_out(current_user)
