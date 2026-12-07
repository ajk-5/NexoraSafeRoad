from fastapi import APIRouter

from ..database import utcnow
from ..deps import DB, AdminOperator, CurrentOperator, ServiceOperator
from ..models import Alert, AlertStatus, Operator
from ..schemas.alert import AlertAcceptance, AlertOut, AlertReassign, AlertStatusUpdate
from ..services import alert_service, station_service
from .incidents import station_out

router = APIRouter(prefix="/alerts", tags=["alerts"])


def alert_out(alert: Alert, viewer: Operator) -> AlertOut:
    incident = alert.incident
    return AlertOut(
        id=alert.id,
        incident_id=incident.id,
        incident_reference=incident.reference,
        camera_id=incident.camera_id,
        video_url=incident.video_url,
        service_type=alert.service_type,
        dispatch_reason=(incident.service_reasons or {}).get(alert.service_type),
        status=alert.status,
        severity=incident.severity,
        location=incident.location,
        latitude=incident.latitude,
        longitude=incident.longitude,
        vehicles=incident.vehicles,
        possible_injuries=incident.possible_injuries,
        assigned_operator=alert.assigned_operator.display_name if alert.assigned_operator else None,
        station=station_out(station_service.sent_station(alert)),
        sent_at=alert.sent_at,
        accepted_at=alert.accepted_at,
        resolved_at=alert.resolved_at,
        can_accept=alert_service.can_accept(alert, viewer),
        can_update=alert.assigned_operator_id == viewer.id and alert.status != AlertStatus.RESOLVED,
        can_pass=alert_service.can_accept(alert, viewer),
        offered_to=alert.offered_to_operator.display_name if alert.offered_to_operator else None,
        last_reminded_at=alert.last_reminded_at,
        reminder_count=alert.reminder_count or 0,
        follow_up_due_at=alert_service.follow_up_due_at(alert),
        can_remind=alert_service.can_remind(alert, viewer, utcnow()),
        can_reassign=alert_service.can_reassign(alert, viewer),
    )


@router.get("", response_model=list[AlertOut])
def list_alerts(db: DB, viewer: CurrentOperator, status: AlertStatus | None = None):
    """Admins see every alert; a service operator only their service's."""
    return [alert_out(a, viewer) for a in alert_service.visible_to(db, viewer, status)]


@router.get("/{alert_id}", response_model=AlertOut)
def get_alert(alert_id: int, db: DB, viewer: CurrentOperator):
    return alert_out(alert_service.get_visible(db, viewer, alert_id), viewer)


@router.post("/{alert_id}/accept", response_model=AlertOut)
def accept(alert_id: int, db: DB, operator: ServiceOperator, body: AlertAcceptance | None = None):
    alert = alert_service.accept(db, alert_id, operator, utcnow(), body.status if body else AlertStatus.ACCEPTED)
    db.commit()
    return alert_out(alert, operator)


@router.post("/{alert_id}/status", response_model=AlertOut)
def update_status(alert_id: int, body: AlertStatusUpdate, db: DB, operator: ServiceOperator):
    alert = alert_service.advance(db, alert_id, operator, body.status, utcnow())
    db.commit()
    return alert_out(alert, operator)


@router.post("/{alert_id}/remind", response_model=AlertOut)
def remind(alert_id: int, db: DB, operator: AdminOperator):
    alert = alert_service.remind(db, alert_id, operator, utcnow())
    db.commit()
    return alert_out(alert, operator)


@router.post("/{alert_id}/reassign", response_model=AlertOut)
def reassign(alert_id: int, db: DB, operator: AdminOperator, body: AlertReassign | None = None):
    alert = alert_service.reassign(db, alert_id, operator, utcnow(), body.station_id if body else None)
    db.commit()
    return alert_out(alert, operator)


@router.post("/{alert_id}/pass", response_model=AlertOut)
def pass_alert(alert_id: int, db: DB, operator: ServiceOperator):
    alert = alert_service.pass_to_another(db, alert_id, operator, utcnow())
    db.commit()
    return alert_out(alert, operator)
