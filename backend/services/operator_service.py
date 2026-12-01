"""Operator sessions and availability: login, logout, pause, resume, heartbeat."""
from __future__ import annotations

from datetime import datetime

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from .. import config, security
from ..errors import BadRequest, Conflict, Forbidden, Locked, Unauthorized
from ..models import LOCKED_STATUSES, Incident, Operator, OperatorStatus, Role
from .assignment_service import assign_waiting_incidents, available_status, requeue, set_status


def find_by_token(db: Session, token: str) -> Operator | None:
    return db.scalar(select(Operator).where(Operator.token_hash == security.hash_token(token)))


def _begin_account_write(db: Session) -> None:
    # SQLite ignores FOR UPDATE. Reserve the write transaction before reading the counter.
    if db.get_bind().dialect.name == "sqlite":
        db.connection().exec_driver_sql("BEGIN IMMEDIATE")


def account_for_update(db: Session, username: str) -> Operator | None:
    _begin_account_write(db)
    return db.scalar(
        select(Operator)
        .where(func.lower(Operator.username) == username.strip().lower())
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def account_by_id_for_update(db: Session, operator_id: int) -> Operator | None:
    _begin_account_write(db)
    return db.get(Operator, operator_id, with_for_update=True, populate_existing=True)


def login(db: Session, username: str, password: str, now: datetime) -> tuple[Operator, str]:
    """Serialize guesses per account. The caller commits failed attempts too."""
    operator = account_for_update(db, username)
    if operator is not None and is_locked(operator, now):
        raise _locked_error()
    # Do the same expensive hash verification for an unknown username.
    valid = security.verify_password(password, operator.password_hash if operator else _DUMMY_PASSWORD_HASH)
    if operator is None or not valid:
        if operator is not None and _record_failure(operator, now):
            raise _locked_error()
        message = "Wrong username or password."
        if operator is None or not operator.is_superadmin:
            message += (
                f" After {config.MAX_FAILED_LOGINS} failed attempts in a row "
                "a super admin must unlock the account."
            )
        raise Unauthorized("INVALID_CREDENTIALS", message)
    _clear_failures(operator)
    token = security.new_token()
    operator.token_hash = security.hash_token(token)
    operator.last_seen_at = now
    _come_online(db, operator, now)
    return operator, token


def unlock(db: Session, operator: Operator) -> None:
    """Super admin: unlock the account after checking the requester's identity."""
    _clear_failures(operator)
    db.flush()


def is_locked(operator: Operator, now: datetime) -> bool:
    return not operator.is_superadmin and (
        operator.locked_at is not None or (operator.locked_until is not None and operator.locked_until > now)
    )


def _record_failure(operator: Operator, now: datetime) -> bool:
    """Count a wrong password. Returns True when this failure locks the account."""
    if operator.is_superadmin:
        _clear_failures(operator)
        return False
    if operator.locked_until is not None and operator.locked_until <= now:
        _clear_failures(operator)
    operator.failed_login_attempts = (operator.failed_login_attempts or 0) + 1
    if operator.failed_login_attempts < config.MAX_FAILED_LOGINS:
        return False
    operator.locked_at = now
    # An operator already signed in stays signed in: otherwise anyone typing wrong passwords
    # could disconnect an operator in the middle of an emergency.
    return True


def _clear_failures(operator: Operator) -> None:
    operator.failed_login_attempts = 0
    operator.locked_at = None
    operator.unlock_requested_at = None
    operator.locked_until = None


def _locked_error() -> Locked:
    return Locked("ACCOUNT_LOCKED", "This account is locked. Contact a super admin to restore access.")


_DUMMY_PASSWORD_HASH = security.hash_password(security.new_token())


def change_password(db: Session, operator: Operator, current: str, password: str, now: datetime) -> str:
    from ..password_policy import validate_new_password

    session_token_hash = operator.token_hash
    operator = account_by_id_for_update(db, operator.id)
    if operator is None or operator.token_hash != session_token_hash:
        raise Unauthorized("NOT_AUTHENTICATED", "Please sign in.")
    if is_locked(operator, now):
        raise _locked_error()
    if not security.verify_password(current, operator.password_hash):
        # Wrong current passwords count toward the lockout too: a stolen session must not be
        # usable to guess the password. Locking here also ends that session.
        if _record_failure(operator, now):
            logout(db, operator)  # hands any incident under review to another operator
            raise _locked_error()
        message = "The current password is incorrect."
        if not operator.is_superadmin:
            message += (
                f" After {config.MAX_FAILED_LOGINS} failed attempts in a row "
                "a super admin must unlock the account."
            )
        raise Forbidden("WRONG_PASSWORD", message)
    _clear_failures(operator)
    if security.verify_password(password, operator.password_hash):
        raise Conflict("PASSWORD_UNCHANGED", "Choose a different password.")
    try:
        validate_new_password(password, operator.username)
    except ValueError as error:
        raise BadRequest("WEAK_PASSWORD", str(error)) from None
    operator.password_hash = security.hash_password(password)
    token = security.new_token()
    operator.token_hash = security.hash_token(token)
    db.flush()
    return token


def create(db: Session, username: str, display_name: str, role: Role, password: str) -> Operator:
    """A new account (super admin only). It starts OFFLINE until its first sign-in."""
    username = username.strip()
    if db.scalar(select(Operator).where(func.lower(Operator.username) == username.lower())):
        raise Conflict("USERNAME_TAKEN", f"The username {username!r} is already used.")
    operator = Operator(
        username=username,
        display_name=display_name.strip(),
        role=role,
        password_hash=security.hash_password(password),
    )
    db.add(operator)
    db.flush()
    return operator


def logout(db: Session, operator: Operator) -> None:
    if operator.is_admin:
        # Hand the incident under review to another admin right away instead of
        # waiting for the lock to time out.
        held = db.scalars(
            select(Incident)
            .where(Incident.assigned_admin_id == operator.id, Incident.status.in_(LOCKED_STATUSES))
            .with_for_update()
        ).all()
        for incident in held:
            requeue(db, incident)
    operator.token_hash = None
    operator.status = OperatorStatus.OFFLINE
    db.flush()
    if operator.is_admin:
        assign_waiting_incidents(db)


def pause(db: Session, operator: Operator) -> None:
    """Stop receiving new work. Work already in hand stays with the operator."""
    if not set_status(db, operator, OperatorStatus.PAUSED, only_from=[OperatorStatus.ACTIVE, OperatorStatus.BUSY]):
        raise Conflict("CANNOT_PAUSE", f"Cannot pause while {operator.status}.")


def resume(db: Session, operator: Operator, now: datetime) -> None:
    # A resolution in another tab may change the active intervention count while paused.
    db.refresh(operator, ["status"], with_for_update=True)
    if not set_status(db, operator, available_status(db, operator), only_from=[OperatorStatus.PAUSED]):
        raise Conflict("NOT_PAUSED", f"Cannot resume while {operator.status}.")
    if operator.is_admin:
        assign_waiting_incidents(db, now)


def heartbeat(db: Session, operator: Operator, now: datetime) -> None:
    """The frontend calls this every 30 s to show the operator is still there."""
    operator.last_seen_at = now
    if operator.is_admin:
        # The heartbeat also keeps the lock on the incident under review alive.
        db.execute(
            update(Incident)
            .where(Incident.assigned_admin_id == operator.id, Incident.status.in_(LOCKED_STATUSES))
            .values(last_activity_at=now)
        )
    # An operator marked OFFLINE after a network drop comes back online.
    _come_online(db, operator, now)


def _come_online(db: Session, operator: Operator, now: datetime) -> None:
    if set_status(db, operator, available_status(db, operator), only_from=[OperatorStatus.OFFLINE]):
        if operator.is_admin:
            assign_waiting_incidents(db, now)
