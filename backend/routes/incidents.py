from typing import Annotated
from datetime import timedelta

from fastapi import APIRouter, Body, Depends
from .. import config

from ..database import utcnow
from ..deps import DB, AdminOperator, CurrentOperator, ai_client
from ..models import Incident, IncidentStatus, Operator, ServiceType
from ..schemas.incident import (
    IncidentAlert,
    IncidentActionOut,
    IncidentCreate,
    IncidentOut,
    SendAlertRequest,
    ServiceSelection,
    SuggestedService,
)
from ..schemas.station import ServiceStations, StationOut
from ..services import ai_service, alert_service, incident_service, station_service

router = APIRouter(prefix="/incidents", tags=["incidents"])


def incident_out(incident: Incident, viewer: Operator | None = None) -> IncidentOut:
    return IncidentOut(
        id=incident.id,
        reference=incident.reference,
        camera_id=incident.camera_id,
        latitude=incident.latitude,
        longitude=incident.longitude,
        location=incident.location,
        severity=incident.severity,
        confidence=incident.confidence,
        vehicles=incident.vehicles,
        people=incident.people,
        possible_injuries=incident.possible_injuries,
        fire=incident.fire,
        overturned=incident.overturned,
        video_url=incident.video_url,
        status=incident.status,
        detected_at=incident.detected_at,
        confirmed_at=incident.confirmed_at,
        decided_at=incident.decided_at,
        resolved_at=incident.resolved_at,
        assigned_admin=incident.assigned_admin.display_name if incident.assigned_admin else None,
        can_edit=viewer is not None and incident_service.can_edit(incident, viewer),
        can_revise=viewer is not None and incident_service.can_revise(incident, viewer),
        review_due_at=((incident.review_started_at or incident.locked_at) + timedelta(seconds=config.REVIEW_TARGET_SECONDS)
                       if incident.locked_at is not None and incident.status in (IncidentStatus.ASSIGNED, IncidentStatus.UNDER_REVIEW) else None),
        suggested_services=[
            SuggestedService(service=s, reason=r) for s, r in ai_service.explain(incident)
        ],
        selected_services=[ServiceType(s) for s in incident.selected_services],
        service_reasons=incident.service_reasons or {},
        selected_stations={ServiceType(s): i for s, i in (incident.selected_stations or {}).items()},
        alerts=[
            IncidentAlert(
                id=a.id,
                service_type=a.service_type,
                dispatch_reason=(incident.service_reasons or {}).get(a.service_type),
                status=a.status,
                assigned_operator=a.assigned_operator.display_name if a.assigned_operator else None,
                station=station_out(station_service.sent_station(a)),
                sent_at=a.sent_at,
                accepted_at=a.accepted_at,
                resolved_at=a.resolved_at,
                last_reminded_at=a.last_reminded_at,
                reminder_count=a.reminder_count or 0,
                follow_up_due_at=alert_service.follow_up_due_at(a),
                can_remind=viewer is not None and alert_service.can_remind(a, viewer, utcnow()),
                can_reassign=viewer is not None and alert_service.can_reassign(a, viewer),
                offered_to=a.offered_to_operator.display_name if a.offered_to_operator else None,
            )
            for a in incident.alerts if a.cancelled_at is None
        ],
        actions=[IncidentActionOut.model_validate(action) for action in incident.actions],
    )


def station_out(station: station_service.Nearby | None) -> StationOut | None:
    return None if station is None else StationOut.model_validate(station)


@router.get("", response_model=list[IncidentOut])
def list_incidents(db: DB, viewer: CurrentOperator, status: IncidentStatus | None = None):
    return [incident_out(i, viewer) for i in incident_service.visible_to(db, viewer, status)]


@router.get("/{incident_id}", response_model=IncidentOut)
def get_incident(incident_id: int, db: DB, viewer: CurrentOperator):
    return incident_out(incident_service.get_visible(db, viewer, incident_id), viewer)


@router.get("/{incident_id}/stations", response_model=list[ServiceStations])
def nearest_stations(incident_id: int, db: DB, admin: AdminOperator):
    """For each service, the stations nearest to the incident, nearest first: the admin picks
    who responds (the nearest one unless they choose another)."""
    incident = incident_service.get_visible(db, admin, incident_id)
    return [
        ServiceStations(
            service=service,
            stations=[
                StationOut.model_validate(n)
                for n in station_service.nearest(service, incident.latitude, incident.longitude)
            ],
        )
        for service in ServiceType
    ]


@router.post("", response_model=IncidentOut, status_code=201, dependencies=[Depends(ai_client)])
def report_incident(body: IncidentCreate, db: DB):
    """Called by the AI pipeline (X-API-Key header) when it confirms an accident."""
    incident = incident_service.create(db, body, utcnow())
    db.commit()
    return incident_out(incident)


@router.put("/{incident_id}/video", response_model=IncidentOut, dependencies=[Depends(ai_client)])
def upload_video(incident_id: int, video: Annotated[bytes, Body(media_type="video/mp4")], db: DB):
    """Called by the AI pipeline with the raw MP4 clip as the request body."""
    incident = incident_service.attach_video(db, incident_id, video)
    db.commit()
    return incident_out(incident)


@router.post("/{incident_id}/review", response_model=IncidentOut)
def start_review(incident_id: int, db: DB, admin: AdminOperator):
    """The admin opened the incident page (ASSIGNED -> UNDER_REVIEW)."""
    incident = incident_service.start_review(db, incident_id, admin, utcnow())
    db.commit()
    return incident_out(incident, admin)


@router.post("/{incident_id}/confirm", response_model=IncidentOut)
def confirm(incident_id: int, db: DB, admin: AdminOperator):
    """The admin confirms a real accident; choosing the services to alert comes next."""
    incident = incident_service.confirm(db, incident_id, admin, utcnow())
    db.commit()
    return incident_out(incident, admin)


@router.post("/{incident_id}/reconsider", response_model=IncidentOut)
def reconsider(incident_id: int, db: DB, admin: AdminOperator):
    incident = incident_service.reconsider(db, incident_id, admin, utcnow())
    db.commit()
    return incident_out(incident, admin)


@router.post("/{incident_id}/revise", response_model=IncidentOut)
def revise(incident_id: int, body: ServiceSelection, db: DB, admin: AdminOperator):
    incident = incident_service.revise_dispatch(db, incident_id, admin, body.services, body.stations, body.reasons, utcnow())
    db.commit()
    return incident_out(incident, admin)


@router.post("/{incident_id}/release", response_model=IncidentOut)
def release(incident_id: int, db: DB, admin: AdminOperator):
    """Hand the incident back to the waiting queue for another admin (pause first)."""
    incident = incident_service.release(db, incident_id, admin, utcnow())
    db.commit()
    return incident_out(incident, admin)


@router.post("/{incident_id}/draft", response_model=IncidentOut)
def save_draft(incident_id: int, body: ServiceSelection, db: DB, admin: AdminOperator):
    incident = incident_service.save_draft(db, incident_id, admin, body.services, body.stations, utcnow(), body.reasons)
    db.commit()
    return incident_out(incident, admin)


@router.post("/{incident_id}/send", response_model=IncidentOut)
def send_alert(incident_id: int, body: SendAlertRequest, db: DB, admin: AdminOperator):
    incident = incident_service.send_alert(db, incident_id, admin, body.services, body.stations, utcnow(), body.reasons)
    db.commit()
    return incident_out(incident, admin)


@router.post("/{incident_id}/decline", response_model=IncidentOut)
def decline(incident_id: int, db: DB, admin: AdminOperator):
    incident = incident_service.decline(db, incident_id, admin, utcnow())
    db.commit()
    return incident_out(incident, admin)
