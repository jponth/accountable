"""Signing in. `config` and local sign-in answer without a token (AUTH-08); `me` needs one."""

from dataclasses import asdict

from fastapi import APIRouter, Depends, HTTPException, status

from .. import schemas
from ..auth import WRONG_DETAILS, User, current_user, local_sign_in, local_token, record_user
from ..settings import get_settings

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/config", response_model=schemas.AuthConfig)
def auth_config():
    settings = get_settings()
    if settings.mode == "local":
        return {"mode": "local"}
    return {
        "mode": "supabase",
        "url": settings.supabase_url,
        "publishable_key": settings.publishable_key,
    }


@router.post("/local/sign-in", response_model=schemas.LocalSession)
def sign_in_locally(body: schemas.LocalSignIn):
    """AUTH-12: local mode's test users. Answers 404 outside local mode."""
    if get_settings().mode != "local":
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Not found")
    user = local_sign_in(body.email, body.password)
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail=WRONG_DETAILS)
    record_user(user)
    return {"token": local_token(user), "user": asdict(user)}


@router.get("/me", response_model=schemas.User)
def me(user: User = Depends(current_user)):
    return asdict(user)
