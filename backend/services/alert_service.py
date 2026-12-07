"""Alerts: one per service called to an incident, handled by one service operator.

A sent alert is visible to every operator of its service; the first eligible one to
accept it takes the intervention and moves it through ALERT_FLOW."""
from __future__ import annotations

from collections.abc import Sequence
from datetime import datetime, timedelta

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..errors import Conflict, NotFound
from .. import config
from ..models import ALERT_FLOW, Alert, AlertStatus, Incident, IncidentStatus, Operator, OperatorStatus, Role
from .assignment_service import available_status, set_status
from .incident_service import _set_station, record_action
from . import station_service

_LOAD = (selectinload(Alert.incident), selectinload(Alert.assigned_operator), selectinload(Alert.offered_to_operator))


def visible_to(db: Session, viewer: Operator, status: AlertStatus | None = None, limit: int = 100) -> Sequence[Alert]:
    stmt = select(Alert).options(*_LOAD).where(Alert.cancelled_at.is_(None)).order_by(Alert.sent_at.desc(), Alert.id.desc())
    if not viewer.sees_everything:
        stmt = stmt.where(Alert.service_type == viewer.service)
    if status is not None:
        stmt = stmt.where(Alert.status == status)
    # Keep open work reachable even after many newer alerts have been resolved.
    if status is None:
        recent = stmt.with_only_columns(Alert.id).limit(limit)
        stmt = stmt.where(or_(Alert.status != AlertStatus.RESOLVED, Alert.id.in_(recent)))
    elif status == AlertStatus.RESOLVED:
        stmt = stmt.limit(limit)
    return [a for a in db.scalars(stmt).all() if viewer.sees_everything or viewer.id not in (a.passed_operator_ids or [])]


def get_visible(db: Session, viewer: Operator, alert_id: int, *, for_update: bool = False) -> Alert:
    stmt = select(Alert).options(*_LOAD).where(Alert.id == alert_id, Alert.cancelled_at.is_(None))
    if for_update:
        stmt = stmt.with_for_update(of=Alert).execution_options(populate_existing=True)
    alert = db.scalar(stmt)
    if alert is None or not (viewer.sees_everything or alert.service_type == viewer.service):
        raise NotFound("ALERT_NOT_FOUND", f"Alert {alert_id} does not exist.")
    return alert


def _lock_intervention(db: Session, viewer: Operator, alert_id: int) -> Alert:
    alert = get_visible(db, viewer, alert_id)
    db.get_one(Incident, alert.incident_id, with_for_update=True, populate_existing=True)
    return get_visible(db, viewer, alert_id, for_update=True)


def can_accept(alert: Alert, viewer: Operator) -> bool:
    return (
        alert.cancelled_at is None and alert.status == AlertStatus.SENT
        and viewer.service == alert.service_type and viewer.id not in (alert.passed_operator_ids or [])
        and alert.offered_to_operator_id in (None, viewer.id)
    )


def follow_up_due_at(alert: Alert) -> datetime:
    return (alert.last_reminded_at or alert.sent_at) + timedelta(seconds=config.FOLLOW_UP_SECONDS)


def can_remind(alert: Alert, viewer: Operator, now: datetime) -> bool:
    return can_reassign(alert, viewer) and follow_up_due_at(alert) <= now


def can_reassign(alert: Alert, viewer: Operator) -> bool:
    return (
        viewer.is_admin
        and alert.incident.assigned_admin_id == viewer.id
        and alert.cancelled_at is None
        and alert.status == AlertStatus.SENT
    )


def reassign(
    db: Session,
    alert_id: int,
    operator: Operator,
    now: datetime,
    station_id: str | None = None,
) -> Alert:
    """Reroute an unanswered service alert to another available operator and/or backup station."""
    alert = _lock_intervention(db, operator, alert_id)
    if not can_reassign(alert, operator):
        raise Conflict("REASSIGN_UNAVAILABLE", "Only pending service alerts on your incident can be sent to another unit.")
    incident = alert.incident

    # 1. Pick the target station (explicit pick, or automatically advance to the next nearest one).
    nearby = station_service.nearest(alert.service_type, incident.latitude, incident.longitude, limit=10)
    new_station: station_service.Station | None = None
    if station_id is not None:
        new_station = station_service.get(station_id, alert.service_type)
    elif len(nearby) >= 2:
        ids = [s.id for s in nearby]
        next_index = (ids.index(alert.station_id) + 1) % len(nearby) if alert.station_id in ids else 0
        new_station = nearby[next_index]
    elif nearby:
        new_station = nearby[0]

    if new_station is not None:
        _set_station(alert, new_station)
        selected_stations = dict(incident.selected_stations or {})
        selected_stations[alert.service_type.value] = new_station.id
        incident.selected_stations = selected_stations

    # 2. Route to the next available online operator of this service (or reopen to the whole service queue).
    role = Role(alert.service_type.value)
    eligible = [OperatorStatus.ACTIVE, OperatorStatus.BUSY] if role == Role.POLICE else [OperatorStatus.ACTIVE]
    online = list(
        db.scalars(
            select(Operator)
            .where(
                Operator.role == role,
                Operator.status.in_(eligible),
                Operator.token_hash.is_not(None),
                Operator.last_seen_at >= now - timedelta(seconds=config.OFFLINE_TIMEOUT),
            )
            .order_by(Operator.status != OperatorStatus.ACTIVE, Operator.last_assigned_at.asc().nulls_first(), Operator.id)
            .with_for_update(skip_locked=True)
        ).all()
    )
    passed = list(alert.passed_operator_ids or [])
    if alert.offered_to_operator_id is not None:
        passed = list(dict.fromkeys([*passed, alert.offered_to_operator_id]))
    elif len(online) >= 2 and not passed:
        # The longest-idle operator did not respond to the initial broadcast; offer directly to the next unit.
        passed = [online[0].id]

    recipient = next((op for op in online if op.id not in passed), None)
    if recipient is None:
        passed = []
    alert.passed_operator_ids = passed
    alert.offered_to_operator = recipient

    # 3. Trigger a fresh live/sound/desktop notification and reset the follow-up timer.
    alert.last_reminded_at = now
    alert.reminder_count = (alert.reminder_count or 0) + 1

    parts: list[str] = []
    if new_station is not None:
        parts.append(new_station.name)
    if recipient is not None:
        parts.append(recipient.display_name)
    target = " · ".join(parts) if parts else "the next available unit"
    record_action(incident, operator, f"Reassigned {alert.service_type.value} alert to {target}.", now)
    return alert


def remind(db: Session, alert_id: int, operator: Operator, now: datetime) -> Alert:
    alert = _lock_intervention(db, operator, alert_id)
    if not can_remind(alert, operator, now):
        raise Conflict("FOLLOW_UP_UNAVAILABLE", "Follow up your pending service alert after its 90-second response window.")
    alert.last_reminded_at = now
    alert.reminder_count = (alert.reminder_count or 0) + 1
    alert.offered_to_operator = None
    alert.passed_operator_ids = []
    record_action(alert.incident, operator, f"Followed up {alert.service_type.value}; reminder {alert.reminder_count}.", now)
    return alert


def pass_to_another(db: Session, alert_id: int, operator: Operator, now: datetime) -> Alert:
    alert = _lock_intervention(db, operator, alert_id)
    if not can_accept(alert, operator):
        raise Conflict("HANDOFF_UNAVAILABLE", "This alert can only be passed before you accept it.")
    passed = list(dict.fromkeys([*(alert.passed_operator_ids or []), operator.id]))
    eligible = [OperatorStatus.ACTIVE, OperatorStatus.BUSY] if operator.role == Role.POLICE else [OperatorStatus.ACTIVE]
    recipient = db.scalar(select(Operator).where(
        Operator.role == operator.role, Operator.id.not_in(passed), Operator.status.in_(eligible),
        Operator.token_hash.is_not(None), Operator.last_seen_at >= now - timedelta(seconds=config.OFFLINE_TIMEOUT),
    ).order_by(Operator.status != OperatorStatus.ACTIVE, Operator.last_assigned_at.asc().nulls_first(), Operator.id)
        .limit(1).with_for_update(skip_locked=True))
    alert.passed_operator_ids = passed
    alert.offered_to_operator = recipient
    target = recipient.display_name if recipient else "the service queue; no other operator is currently available"
    record_action(alert.incident, operator, f"Passed {alert.service_type.value} alert to {target}.", now)
    return alert


def accept(db: Session, alert_id: int, operator: Operator, now: datetime, status: AlertStatus) -> Alert:
    alert = _lock_intervention(db, operator, alert_id)
    if alert.status != AlertStatus.SENT:
        raise Conflict("ALERT_ALREADY_ACCEPTED", "Another operator already accepted this alert.")
    if not can_accept(alert, operator):
        raise Conflict("ALERT_OFFERED_ELSEWHERE", "This alert has been passed to another operator.")
    eligible = [OperatorStatus.ACTIVE, OperatorStatus.BUSY] if operator.role == Role.POLICE else [OperatorStatus.ACTIVE]
    if not set_status(db, operator, OperatorStatus.BUSY, only_from=eligible):
        raise Conflict("OPERATOR_NOT_AVAILABLE", "Your availability prevents you from accepting this alert.")
    alert.status = status
    alert.assigned_operator = operator
    alert.accepted_at = now
    if alert.incident.status == IncidentStatus.ALERT_SENT:
        alert.incident.status = IncidentStatus.IN_PROGRESS
    return alert


def advance(db: Session, alert_id: int, operator: Operator, status: AlertStatus, now: datetime) -> Alert:
    """Move an accepted intervention forward: EN_ROUTE, ON_SCENE, RESOLVED (steps may be skipped)."""
    alert = _lock_intervention(db, operator, alert_id)
    if alert.assigned_operator_id != operator.id:
        raise Conflict("ALERT_ALREADY_ASSIGNED", "This intervention is handled by another operator.")
    if ALERT_FLOW.index(status) <= ALERT_FLOW.index(alert.status):
        raise Conflict("INVALID_STATUS_CHANGE", f"Cannot go from {alert.status} to {status}.")
    alert.status = status
    if status == AlertStatus.RESOLVED:
        alert.resolved_at = now
        # Serialize the open-work count with accepts and other resolutions by this operator.
        db.get_one(Operator, operator.id, with_for_update=True, populate_existing=True)
        db.flush()
        set_status(db, operator, available_status(db, operator), only_from=[OperatorStatus.BUSY])
        _resolve_incident_if_done(db, alert.incident_id, now)
    return alert


def _resolve_incident_if_done(db: Session, incident_id: int, now: datetime) -> None:
    # Lock the incident first so two services resolving at the same moment cannot
    # both miss each other's update and leave the incident open.
    incident = db.get_one(Incident, incident_id, with_for_update=True, populate_existing=True)
    unresolved = db.scalar(
        select(func.count()).where(Alert.incident_id == incident_id, Alert.cancelled_at.is_(None), Alert.status != AlertStatus.RESOLVED)
    )
    if unresolved == 0:
        incident.status = IncidentStatus.RESOLVED
        incident.resolved_at = now
