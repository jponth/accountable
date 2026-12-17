"""What every request and response model shares: the field types, their checks, PATCH
bodies and who added and changed a record."""

from datetime import datetime
from typing import Annotated, Any, ClassVar, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    EmailStr,
    Field,
    ValidationInfo,
    field_validator,
)

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
OpenStage = Literal["new", "qualified", "proposal", "negotiation"]
Status = Literal["lead", "qualified", "customer"]
LoggedType = Literal["note", "call", "email"]
ActivityType = Literal["note", "call", "email", "stage_change"]


def _strip(value: Any) -> Any:
    return value.strip() if isinstance(value, str) else value


def _blank_to_none(value: Any) -> Any:
    value = _strip(value)
    return None if value == "" else value


def _not_blank(value: str) -> str:
    if not value:
        raise ValueError("This field is required")
    return value


Name = Annotated[str, BeforeValidator(_strip), AfterValidator(_not_blank), Field(max_length=200)]
RequiredText = Annotated[str, BeforeValidator(_strip), AfterValidator(_not_blank)]


_BlankIsNone = BeforeValidator(_blank_to_none)


def _web_address(value: str | None) -> str | None:
    """`acme.com` becomes `https://acme.com`, so the link leaves the app. Only http and https."""
    if value is None:
        return None
    if " " in value:
        raise ValueError("Enter a web address, such as acme.com")
    scheme, sep, rest = value.partition("://")
    if not sep:
        if ":" in value.split("/")[0] and not value.split("/")[0].split(":")[-1].isdigit():
            # Something like "javascript:..." or "mailto:...": not a web address.
            raise ValueError("Enter a web address, such as acme.com")
        return f"https://{value}"
    if scheme.lower() not in ("http", "https") or not rest:
        raise ValueError("Enter a web address, such as acme.com")
    return value


Website = Annotated[
    Annotated[str, Field(max_length=500)] | None,
    BeforeValidator(_blank_to_none),
    AfterValidator(_web_address),
]
Industry = Annotated[Annotated[str, Field(max_length=100)] | None, _BlankIsNone]
LongText = Annotated[str | None, _BlankIsNone]
Phone = Annotated[Annotated[str, Field(max_length=50)] | None, _BlankIsNone]
JobTitle = Annotated[Annotated[str, Field(max_length=100)] | None, _BlankIsNone]
Email = Annotated[EmailStr | None, BeforeValidator(_blank_to_none)]
# REC-04: whole dollars up to a billion, well inside the deals.value column's 32-bit integer
MAX_DEAL_VALUE = 1_000_000_000
Value = Annotated[int, Field(ge=0, le=MAX_DEAL_VALUE)]
Probability = Annotated[int, Field(ge=0, le=100)]


class _Patch(BaseModel):
    """PATCH bodies: every field optional, but fields the record needs can't be set to null."""

    not_null: ClassVar[tuple[str, ...]] = ()

    @field_validator("*")
    @classmethod
    def _check_not_null(cls, value: Any, info: ValidationInfo) -> Any:
        if value is None and info.field_name in cls.not_null:
            raise ValueError("This field is required")
        return value

    def changes(self) -> dict[str, Any]:
        return self.model_dump(exclude_unset=True)


class _Who(BaseModel):
    """REC-01, AUTH-10, AUTH-11: who added the record and who last changed it, by name."""

    created_at: datetime
    updated_at: datetime
    created_by_name: str
    updated_by_name: str
