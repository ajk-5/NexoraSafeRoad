"""Figures for the admin Statistics page and dashboard."""
from __future__ import annotations

from collections import Counter
from datetime import datetime, timedelta
from typing import TypeVar

from sqlalchemy import func, select
from sqlalchemy.orm import InstrumentedAttribute, Session

from ..models import Alert, AlertStatus, Incident, IncidentStatus, Operator, OperatorStatus, ServiceType, Severity
from ..schemas.statistics import DayCount, PersonalStatisticsOut, StatisticsOut
from .. import config

K = TypeVar("K")


def _count_by(db: Session, column: InstrumentedAttribute[K]) -> dict[K, int]:
    return {key: count for key, count in db.execute(select(column, func.count()).group_by(column))}


def compute(db: Session, now: datetime, days: int = 7) -> StatisticsOut:
    by_status = _count_by(db, Incident.status)
    by_severity = _count_by(db, Incident.severity)
    by_service = dict(db.execute(select(Alert.service_type, func.count()).where(Alert.cancelled_at.is_(None)).group_by(Alert.service_type)).all())
    operators = _count_by(db, Operator.status)

    first_day = (now - timedelta(days=days - 1)).date()
    since = datetime.combine(first_day, datetime.min.time(), tzinfo=now.tzinfo)
    per_day = Counter(d.date() for d in db.scalars(select(Incident.detected_at).where(Incident.detected_at >= since)))

    # Response time: from the alert being sent to a service operator accepting it.
    response_times = [
        (accepted - sent).total_seconds()
        for sent, accepted in db.execute(select(Alert.sent_at, Alert.accepted_at).where(Alert.accepted_at.is_not(None)))
        if accepted is not None
    ]

    return StatisticsOut(
        total_incidents=sum(by_status.values()),
        resolved_incidents=by_status.get(IncidentStatus.RESOLVED, 0),
        incidents_by_status={s: by_status.get(s, 0) for s in IncidentStatus},
        incidents_by_severity={s: by_severity.get(s, 0) for s in Severity},
        incidents_by_camera=_count_by(db, Incident.camera_id),
        incidents_per_day=[
            DayCount(date=day, count=per_day.get(day, 0)) for day in (first_day + timedelta(days=i) for i in range(days))
        ],
        alerts_by_service={s: by_service.get(s, 0) for s in ServiceType},
        average_response_seconds=sum(response_times) / len(response_times) if response_times else None,
        operators_by_status={s: operators.get(s, 0) for s in OperatorStatus},
    )


def personal(db: Session, operator: Operator) -> PersonalStatisticsOut:
    if operator.is_admin:
        records = db.scalars(select(Incident).where(
            Incident.assigned_admin_id == operator.id, Incident.decided_at.is_not(None),
        )).all()
        total = db.scalar(select(func.count()).select_from(Incident).where(Incident.decided_at.is_not(None))) or 0
        times = [(i.review_completed_at - i.review_started_at).total_seconds() for i in records
                 if i.review_completed_at is not None and i.review_started_at is not None]
        completed = sum(i.status == IncidentStatus.RESOLVED for i in records)
        scope = "reviewed incidents"
    else:
        records = db.scalars(select(Alert).where(
            Alert.assigned_operator_id == operator.id, Alert.accepted_at.is_not(None), Alert.cancelled_at.is_(None),
        )).all()
        total = db.scalar(select(func.count()).select_from(Alert).where(
            Alert.service_type == operator.service, Alert.accepted_at.is_not(None), Alert.cancelled_at.is_(None),
        )) or 0
        times = [(a.accepted_at - a.sent_at).total_seconds() for a in records if a.accepted_at is not None]
        completed = sum(a.status == AlertStatus.RESOLVED for a in records)
        scope = "accepted alerts for your service"
    on_time = sum(0 <= seconds <= config.REVIEW_TARGET_SECONDS for seconds in times)
    return PersonalStatisticsOut(
        scope=scope, handled_count=len(records), total_handled_count=total, completed_count=completed,
        contribution_percentage=round(len(records) / total * 100, 1) if total else 0,
        on_time_count=on_time, timed_count=len(times),
        on_time_percentage=round(on_time / len(times) * 100, 1) if times else None,
    )
