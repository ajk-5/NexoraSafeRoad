from __future__ import annotations

from datetime import datetime

from pydantic import Field, ValidationInfo, field_validator

from ..models import OperatorStatus, Role
from ..password_policy import MAX_PASSWORD_LENGTH, validate_new_password
from . import Schema


class AccountName(Schema):
    username: str = Field(min_length=1, max_length=64)


class LoginRequest(AccountName):
    password: str = Field(min_length=1, max_length=MAX_PASSWORD_LENGTH)


class PasswordChange(Schema):
    current_password: str = Field(min_length=1, max_length=MAX_PASSWORD_LENGTH)
    new_password: str

    @field_validator("new_password")
    @classmethod
    def _password_policy(cls, value: str) -> str:
        return validate_new_password(value)  # the username check runs in operator_service


class OperatorCreate(Schema):
    """A new account, created by the super admin."""

    username: str = Field(min_length=3, max_length=64, pattern=r"^[a-zA-Z0-9._-]+$")
    display_name: str = Field(min_length=1, max_length=100)
    role: Role
    password: str

    @field_validator("password")
    @classmethod
    def _password_policy(cls, value: str, info: ValidationInfo) -> str:
        return validate_new_password(value, info.data.get("username"))


class OperatorOut(Schema):
    id: int
    username: str
    display_name: str
    role: Role
    status: OperatorStatus
    last_seen_at: datetime | None
    current_incident_id: int | None
    current_incident_ids: list[int]
    locked: bool = False
    unlock_requested_at: datetime | None = None
    # Applies only to a timed lock from an earlier installation.
    locked_until: datetime | None = None
    failed_login_attempts: int = 0


class LoginResponse(Schema):
    token: str
    operator: OperatorOut
