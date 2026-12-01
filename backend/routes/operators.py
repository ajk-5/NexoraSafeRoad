from fastapi import APIRouter
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import utcnow
from ..deps import DB, CurrentOperator, SuperAdminOperator
from ..errors import NotFound
from ..models import Operator
from ..schemas.operator import OperatorCreate, OperatorOut
from ..services import assignment_service, operator_service

router = APIRouter(prefix="/operators", tags=["operators"])


def operator_out(db: Session, operator: Operator) -> OperatorOut:
    locked = operator_service.is_locked(operator, utcnow())
    work = assignment_service.current_incident_ids(db, operator)
    return OperatorOut(
        id=operator.id,
        username=operator.username,
        display_name=operator.display_name,
        role=operator.role,
        status=operator.status,
        last_seen_at=operator.last_seen_at,
        current_incident_id=work[0] if work else None,
        current_incident_ids=work,
        locked=locked,
        unlock_requested_at=operator.unlock_requested_at if locked else None,
        locked_until=operator.locked_until if locked else None,
        failed_login_attempts=operator.failed_login_attempts or 0,
    )


@router.get("", response_model=list[OperatorOut])
def list_operators(db: DB, _: SuperAdminOperator):
    """Every account and its availability (super admin)."""
    operators = db.scalars(select(Operator).order_by(Operator.role, Operator.username)).all()
    return [operator_out(db, o) for o in operators]


@router.post("/{operator_id}/unlock", response_model=OperatorOut)
def unlock_operator(operator_id: int, db: DB, _: SuperAdminOperator):
    """Lift a lockout caused by too many failed sign-ins (super admin)."""
    operator = operator_service.account_by_id_for_update(db, operator_id)
    if operator is None:
        raise NotFound("OPERATOR_NOT_FOUND", f"Account {operator_id} does not exist.")
    operator_service.unlock(db, operator)
    db.commit()
    return operator_out(db, operator)


@router.post("", response_model=OperatorOut, status_code=201)
def create_operator(body: OperatorCreate, db: DB, _: SuperAdminOperator):
    """Create an account: an admin, a service operator or another super admin."""
    operator = operator_service.create(db, body.username, body.display_name, body.role, body.password)
    db.commit()
    return operator_out(db, operator)


@router.get("/me", response_model=OperatorOut)
def me(db: DB, operator: CurrentOperator):
    return operator_out(db, operator)


@router.post("/pause", response_model=OperatorOut)
def pause(db: DB, operator: CurrentOperator):
    operator_service.pause(db, operator)
    db.commit()
    return operator_out(db, operator)


@router.post("/resume", response_model=OperatorOut)
def resume(db: DB, operator: CurrentOperator):
    operator_service.resume(db, operator, utcnow())
    db.commit()
    return operator_out(db, operator)


@router.post("/heartbeat", response_model=OperatorOut)
def heartbeat(db: DB, operator: CurrentOperator):
    operator_service.heartbeat(db, operator, utcnow())
    db.commit()
    return operator_out(db, operator)
