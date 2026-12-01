from fastapi import APIRouter

from ..database import utcnow
from ..deps import DB, CurrentOperator, SuperAdminOperator
from ..schemas.statistics import PersonalStatisticsOut, StatisticsOut
from ..errors import Forbidden
from ..services import statistics_service

router = APIRouter(prefix="/statistics", tags=["statistics"])


@router.get("/me", response_model=PersonalStatisticsOut)
def personal_statistics(db: DB, operator: CurrentOperator) -> PersonalStatisticsOut:
    if operator.is_superadmin:
        raise Forbidden("OPERATOR_ONLY", "Use the platform statistics page for this role.")
    return statistics_service.personal(db, operator)


@router.get("", response_model=StatisticsOut)
def statistics(db: DB, _: SuperAdminOperator) -> StatisticsOut:
    return statistics_service.compute(db, utcnow())
