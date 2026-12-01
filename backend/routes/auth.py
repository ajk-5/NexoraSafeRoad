from fastapi import APIRouter

from ..database import utcnow
from ..deps import DB, CurrentOperator
from ..errors import ServiceError
from ..schemas.operator import AccountName, LoginRequest, LoginResponse, PasswordChange
from ..services import operator_service
from .operators import operator_out

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=LoginResponse)
def login(body: LoginRequest, db: DB):
    """Send the token back as `Authorization: Bearer <token>` on every other request.

    Three consecutive failures lock operator accounts until administrative unlock (HTTP 423).
    Super admin accounts are exempt."""
    try:
        operator, token = operator_service.login(db, body.username, body.password, utcnow())
    except ServiceError:
        db.commit()  # keep the failed-attempt counter and the lock
        raise
    db.commit()
    return LoginResponse(token=token, operator=operator_out(db, operator))


@router.post("/unlock-request", status_code=204)
def request_unlock(body: AccountName, db: DB):
    """Flag a locked account for review. Every username receives the same response."""
    operator = operator_service.account_for_update(db, body.username)
    now = utcnow()
    if operator and operator_service.is_locked(operator, now) and operator.unlock_requested_at is None:
        operator.unlock_requested_at = now
    db.commit()


@router.post("/password", response_model=LoginResponse)
def change_password(body: PasswordChange, db: DB, operator: CurrentOperator):
    try:
        token = operator_service.change_password(db, operator, body.current_password, body.new_password, utcnow())
    except ServiceError:
        db.commit()  # keep the failed-attempt counter and the lock
        raise
    db.commit()
    return LoginResponse(token=token, operator=operator_out(db, operator))


@router.post("/logout", status_code=204)
def logout(db: DB, operator: CurrentOperator):
    operator_service.logout(db, operator)
    db.commit()
