"""Signing in and the signed-in user."""

from typing import Literal

from pydantic import BaseModel


class User(BaseModel):
    id: str
    name: str
    email: str


class AuthConfig(BaseModel):
    """What the browser needs to sign in. The publishable key is meant to be public."""

    mode: Literal["local", "supabase"]
    url: str | None = None
    publishable_key: str | None = None


class LocalSignIn(BaseModel):
    email: str
    password: str


class LocalSession(BaseModel):
    token: str
    user: User
