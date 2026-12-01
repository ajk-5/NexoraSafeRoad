"""Incidents: created by the AI, reviewed by the admin who holds the lock."""
from __future__ import annotations

from collections.abc import Sequence
from datetime import datetime

from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from .. import config
from ..errors import Conflict, NotFound
from ..models import LOCKED_STATUSES, Alert, AlertStatus, Incident, IncidentAction, IncidentStatus, Operator, OperatorStatus, ServiceType, Severity
from ..schemas.incident import IncidentCreate
from . import ai_service, station_service
from .assignment_service import assign_waiting_incidents, free_operator, requeue, touch

_LOAD = (
    selectinload(Incident.assigned_admin),
    selectinload(Incident.alerts).selectinload(Alert.assigned_operator),
    selectinload(Incident.alerts).selectinload(Alert.offered_to_operator),
    selectinload(Incident.actions),
)


def create(db: Session, report: IncidentCreate, now: datetime) -> Incident:
    """Store an incident reported by the AI and hand it to an available admin."""
    suggestion = ai_service.suggest(report.vehicles, report.people, report.fire, report.overturned)
    services = [s.value for s, _ in suggestion]
    incident = Incident(
        camera_id=report.camera_id,
        latitude=report.latitude,
        longitude=report.longitude,
        location=report.location,
        severity=report.severity,
        confidence=report.confidence,
        vehicles=report.vehicles,
        people=report.people,
        fire=report.fire,
        overturned=report.overturned,
        detected_at=report.detected_at or now,
        suggested_services=services,
        selected_services=services,
        status=IncidentStatus.WAITING_FOR_OPERATOR,
    )
    db.add(incident)
    db.flush()
    assign_waiting_incidents(db, now)
    return incident


def attach_video(db: Session, incident_id: int, video: bytes) -> Incident:
    incident = db.get(Incident, incident_id)
    if incident is None:
        raise _not_found(incident_id)
    config.MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    path = config.MEDIA_DIR / f"{incident.reference}.mp4"
    path.write_bytes(video)
    incident.video_url = f"/media/{path.name}"
    return incident


def visible_to(db: Session, viewer: Operator, status: IncidentStatus | None = None, limit: int = 100) -> Sequence[Incident]:
    """Admins and the super admin see every incident; a service operator only those their service was alerted to."""
    stmt = select(Incident).options(*_LOAD).order_by(Incident.detected_at.desc(), Incident.id.desc())
    if not viewer.sees_everything:
        stmt = stmt.where(Incident.alerts.any((Alert.service_type == viewer.service) & Alert.cancelled_at.is_(None)))
    if status is not None:
        stmt = stmt.where(Incident.status == status)
    if viewer.is_admin and status is None:
        recent = stmt.with_only_columns(Incident.id).limit(limit)
        stmt = stmt.where(or_(
            Incident.id.in_(recent),
            (Incident.assigned_admin_id == viewer.id) & Incident.status.not_in((IncidentStatus.DECLINED, IncidentStatus.RESOLVED)),
            (Incident.status == IncidentStatus.WAITING_FOR_OPERATOR) & (Incident.severity == Severity.HIGH),
        ))
    else:
        stmt = stmt.limit(limit)
    return db.scalars(stmt).all()


def get_visible(db: Session, viewer: Operator, incident_id: int) -> Incident:
    incident = db.scalar(select(Incident).options(*_LOAD).where(Incident.id == incident_id))
    if incident is None or not (viewer.sees_everything or any(a.service_type == viewer.service and a.cancelled_at is None for a in incident.alerts)):
        raise _not_found(incident_id)
    return incident


def can_edit(incident: Incident, viewer: Operator) -> bool:
    return incident.status in LOCKED_STATUSES and incident.assigned_admin_id == viewer.id


def start_review(db: Session, incident_id: int, admin: Operator, now: datetime) -> Incident:
    """The admin opened the incident."""
    incident = _lock_for(db, incident_id, admin)
    incident.status = IncidentStatus.UNDER_REVIEW
    touch(incident, now)
    return incident


def confirm(db: Session, incident_id: int, admin: Operator, now: datetime) -> Incident:
    """The admin watched the clip and confirms a real accident; choosing the services comes next."""
    incident = _lock_for(db, incident_id, admin)
    if incident.confirmed_at is None:
        incident.confirmed_at = now
    incident.status = IncidentStatus.UNDER_REVIEW
    touch(incident, now)
    return incident


def record_action(incident: Incident, actor: Operator, message: str, now: datetime) -> None:
    incident.actions.append(IncidentAction(actor_id=actor.id, actor_name=actor.display_name, message=message, created_at=now))


def reconsider(db: Session, incident_id: int, admin: Operator, now: datetime) -> Incident:
    """Return to video verification, or reopen the owner's rejected detection."""
    incident = db.get(Incident, incident_id, with_for_update=True, populate_existing=True)
    if incident is None:
        raise _not_found(incident_id)
    if incident.assigned_admin_id != admin.id:
        raise Conflict("INCIDENT_ALREADY_ASSIGNED", "Only the operator responsible for this decision can change it.")
    if incident.status == IncidentStatus.DECLINED:
        from .assignment_service import current_incident_ids
        db.refresh(admin, with_for_update=True)
        if current_incident_ids(db, admin) or admin.status == OperatorStatus.OFFLINE:
            raise Conflict("OPERATOR_NOT_AVAILABLE", "Finish your current review and reconnect before reopening this incident.")
        if admin.status == OperatorStatus.ACTIVE:
            admin.status = OperatorStatus.BUSY
        incident.locked_at = now
        incident.review_started_at = now
        incident.review_completed_at = None
        incident.decided_at = None
    elif incident.status not in LOCKED_STATUSES:
        raise Conflict("INCIDENT_NOT_UNDER_REVIEW", "Use Revise services to change an alert that has already been sent.")
    incident.confirmed_at = None
    incident.status = IncidentStatus.UNDER_REVIEW
    touch(incident, now)
    record_action(incident, admin, "Reopened the accident decision for verification.", now)
    return incident


def can_revise(incident: Incident, viewer: Operator) -> bool:
    return viewer.is_admin and incident.assigned_admin_id == viewer.id and incident.status in (
        IncidentStatus.ALERT_SENT, IncidentStatus.IN_PROGRESS, IncidentStatus.DECLINED,
    )


def revise_dispatch(db: Session, incident_id: int, admin: Operator, services: list[ServiceType],
                    stations: dict[ServiceType, str], reasons: dict[ServiceType, str] | None, now: datetime) -> Incident:
    """Revise pending dispatch while retaining every intervention already accepted."""
    incident = db.get(Incident, incident_id, with_for_update=True, populate_existing=True)
    if incident is None:
        raise _not_found(incident_id)
    if not can_revise(incident, admin) or incident.status == IncidentStatus.DECLINED:
        raise Conflict("INCIDENT_NOT_REVISABLE", "This dispatch can only be revised by its responsible operator while open.")
    alerts = db.scalars(select(Alert).where(Alert.incident_id == incident.id).order_by(Alert.id)
                       .with_for_update().execution_options(populate_existing=True)).all()
    selected = _unique(services)
    protected = [a.service_type for a in alerts if a.cancelled_at is None and a.status != AlertStatus.SENT]
    if any(service not in selected for service in protected):
        raise Conflict("SERVICE_ALREADY_RESPONDING", "Keep services that have already accepted their intervention.")
    final_reasons = _selected_reasons(incident, selected, reasons)
    by_service = {a.service_type: a for a in alerts}
    for service in selected:
        alert = by_service.get(service)
        if alert is not None and alert.status != AlertStatus.SENT:
            previous_reason = (incident.service_reasons or {}).get(service.value)
            if previous_reason:
                final_reasons[service.value] = previous_reason
            else:
                final_reasons.pop(service.value, None)
            continue
        station = station_service.choose(service, incident.latitude, incident.longitude, stations.get(service))
        if alert is None:
            alert = _alert(incident, service, station, now)
            db.add(alert)
        else:
            _alert(incident, service, station, now, alert)
    for alert in alerts:
        if alert.cancelled_at is None and alert.service_type not in selected:
            alert.cancelled_at = now
    incident.selected_services = [s.value for s in selected]
    incident.service_reasons = final_reasons
    incident.status = IncidentStatus.IN_PROGRESS if protected else IncidentStatus.ALERT_SENT
    if not selected:
        incident.status = IncidentStatus.DECLINED
    record_action(incident, admin, "Revised dispatch. Services selected: " + (", ".join(s.value for s in selected) or "none; pending alerts withdrawn"), now)
    db.flush()
    incident.selected_stations = {a.service_type.value: a.station_id for a in incident.alerts
                                  if a.cancelled_at is None and a.station_id is not None}
    if selected and all(a.status == AlertStatus.RESOLVED for a in incident.alerts if a.cancelled_at is None):
        incident.status = IncidentStatus.RESOLVED
        incident.resolved_at = now
    return incident


def release(db: Session, incident_id: int, admin: Operator, now: datetime) -> Incident:
    """The admin hands the incident back to the waiting queue, e.g. before a break.

    It goes to the next available admin right away. Pause first to be sure it does not come
    straight back: an ACTIVE admin is still in the running for it."""
    incident = _lock_for(db, incident_id, admin)
    requeue(db, incident)
    assign_waiting_incidents(db, now)
    return incident


def save_draft(
    db: Session,
    incident_id: int,
    admin: Operator,
    services: list[ServiceType],
    stations: dict[ServiceType, str],
    now: datetime,
    reasons: dict[ServiceType, str] | None = None,
) -> Incident:
    incident = _lock_for(db, incident_id, admin)
    services = _unique(services)
    incident.selected_services = [s.value for s in services]
    incident.service_reasons = _selected_reasons(incident, services, reasons)
    incident.selected_stations = {
        s.value: station_service.get(stations[s], s).id for s in services if s in stations
    }
    incident.status = IncidentStatus.UNDER_REVIEW
    touch(incident, now)
    return incident


def send_alert(
    db: Session,
    incident_id: int,
    admin: Operator,
    services: list[ServiceType],
    stations: dict[ServiceType, str],
    now: datetime,
    reasons: dict[ServiceType, str] | None = None,
) -> Incident:
    """Alert the selected services, each at the station the admin picked or the nearest one.
    This ends the admin's review."""
    incident = _lock_for(db, incident_id, admin)
    services = _unique(services)
    previous = {a.service_type: a for a in incident.alerts}
    if any(a.cancelled_at is None for a in previous.values()):
        raise Conflict("INCIDENT_ALREADY_ALERTED", "Use Revise services for this incident.")
    alerts = [
        _alert(incident, s, station_service.choose(s, incident.latitude, incident.longitude, stations.get(s)), now, previous.get(s))
        for s in services
    ]
    incident.selected_services = [s.value for s in services]
    incident.service_reasons = _selected_reasons(incident, services, reasons)
    incident.selected_stations = {a.service_type.value: a.station_id for a in alerts if a.station_id is not None}
    if incident.confirmed_at is None:
        incident.confirmed_at = now  # alerting a service confirms the accident
    db.add_all(alerts)
    _close_review(db, incident, admin, IncidentStatus.ALERT_SENT, now)
    return incident


def decline(db: Session, incident_id: int, admin: Operator, now: datetime) -> Incident:
    """False positive, or no intervention needed."""
    incident = _lock_for(db, incident_id, admin)
    record_action(incident, admin, "Rejected the detection as a false alarm.", now)
    _close_review(db, incident, admin, IncidentStatus.DECLINED, now)
    return incident


def _lock_for(db: Session, incident_id: int, admin: Operator) -> Incident:
    """Load an incident for modification, checking that `admin` holds its lock."""
    incident = db.scalar(
        select(Incident)
        .where(Incident.id == incident_id)
        .with_for_update()
        .execution_options(populate_existing=True)  # use the row as locked, not a cached copy
    )
    if incident is None:
        raise _not_found(incident_id)
    if incident.status not in LOCKED_STATUSES:
        raise Conflict("INCIDENT_NOT_UNDER_REVIEW", f"{incident.reference} is {incident.status} and can no longer be changed.")
    if incident.assigned_admin_id != admin.id:
        raise Conflict("INCIDENT_ALREADY_ASSIGNED", "This incident is currently handled by another operator.")
    return incident


def _close_review(db: Session, incident: Incident, admin: Operator, status: IncidentStatus, now: datetime) -> None:
    incident.status = status
    incident.decided_at = now
    incident.review_completed_at = now
    incident.locked_at = None
    db.flush()
    free_operator(db, admin)
    assign_waiting_incidents(db, now)


def _alert(incident: Incident, service: ServiceType, station: station_service.Station | None, now: datetime, existing: Alert | None = None) -> Alert:
    alert = existing or Alert(incident=incident, service_type=service)
    alert.status = AlertStatus.SENT
    alert.sent_at = now
    alert.cancelled_at = None
    alert.last_reminded_at = None
    alert.reminder_count = 0
    alert.passed_operator_ids = []
    alert.offered_to_operator = None
    _set_station(alert, station)
    return alert


def _set_station(alert: Alert, station: station_service.Station | None) -> None:
    alert.station_id = station.id if station else None
    alert.station_name = station.name if station else None
    alert.station_address = station.address if station else None
    alert.station_latitude = station.latitude if station else None
    alert.station_longitude = station.longitude if station else None


def _unique(services: list[ServiceType]) -> list[ServiceType]:
    return list(dict.fromkeys(services))


def _selected_reasons(incident: Incident, services: list[ServiceType], reasons: dict[ServiceType, str] | None) -> dict[str, str]:
    # Older clients can send a saved draft without repeating its reasons.
    if reasons is not None:
        return {s.value: reasons[s] for s in services if s in reasons}
    choices = dict(ai_service.explain(incident))
    choices.update({ServiceType(s): reason for s, reason in (incident.service_reasons or {}).items()})
    return {s.value: choices[s] for s in services if s in choices}


def _not_found(incident_id: int) -> NotFound:
    return NotFound("INCIDENT_NOT_FOUND", f"Incident {incident_id} does not exist.")
