from __future__ import annotations

from datetime import datetime
from typing import Literal

from ..models import AlertStatus, ServiceType, Severity
from . import Schema
from .station import StationOut


class AlertAcceptance(Schema):
    status: Literal[AlertStatus.ACCEPTED, AlertStatus.EN_ROUTE, AlertStatus.ON_SCENE] = AlertStatus.ACCEPTED


class AlertStatusUpdate(Schema):
    # SENT -> ACCEPTED goes through POST /alerts/{id}/accept.
    status: Literal[AlertStatus.EN_ROUTE, AlertStatus.ON_SCENE, AlertStatus.RESOLVED]


class AlertReassign(Schema):
    station_id: str | None = None


class AlertOut(Schema):
    id: int
    incident_id: int
    incident_reference: str
    camera_id: str
    video_url: str | None = None
    service_type: ServiceType
    dispatch_reason: str | None
    status: AlertStatus
    severity: Severity
    location: str | None
    latitude: float
    longitude: float
    vehicles: int
    possible_injuries: bool
    assigned_operator: str | None  # display name
    station: StationOut | None  # the station called; None when there was no station data
    sent_at: datetime
    accepted_at: datetime | None
    resolved_at: datetime | None
    can_accept: bool
    can_update: bool
    can_pass: bool
    offered_to: str | None
    last_reminded_at: datetime | None
    reminder_count: int
    follow_up_due_at: datetime
    can_remind: bool
    can_reassign: bool = False
