"""Resolve missing incident addresses using the IGN Geoplateforme address index."""
from __future__ import annotations

import json
import logging
import math
import time
from http.client import HTTPException
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from sqlalchemy import func, or_, select, update

from ..database import SessionLocal
from ..models import Incident

log = logging.getLogger("saferoad.locations")
GEOCODER = "https://data.geopf.fr/geocodage/reverse"
_retry_after: dict[tuple[float, float], float] = {}
_addresses: dict[tuple[float, float], str] = {}


def reverse_address(latitude: float, longitude: float) -> str | None:
    """Return a nearby postal address. Keep remote matches out of emergency dispatch."""
    query = urlencode({"lat": latitude, "lon": longitude, "index": "address", "limit": 1})
    request = Request(
        f"{GEOCODER}?{query}",
        headers={"User-Agent": "NexoraSafeRoad/0.1 (EFREI incident location)", "Accept": "application/json"},
    )
    with urlopen(request, timeout=3) as response:
        payload = json.load(response)
    features = payload.get("features", []) if isinstance(payload, dict) else []
    if not isinstance(features, list) or not features:
        return None
    first = features[0]
    properties = first.get("properties") if isinstance(first, dict) else None
    if not isinstance(properties, dict):
        return None
    label = properties.get("label")
    distance = properties.get("distance")
    if not isinstance(label, str) or not label.strip() or not isinstance(distance, (int, float)):
        return None
    if not math.isfinite(distance) or not 0 <= distance <= 150:
        return None
    return label.strip()[:200]


def enrich_next_location() -> bool:
    """Fill one camera position per pass, including existing incidents at that position."""
    missing = or_(Incident.location.is_(None), func.trim(Incident.location) == "")
    with SessionLocal() as db:
        positions = db.execute(
            select(Incident.latitude, Incident.longitude)
            .where(missing)
            .group_by(Incident.latitude, Incident.longitude)
            .order_by(func.max(Incident.id).desc())
        ).all()
        now = time.monotonic()
        position = next((tuple(p) for p in positions if _retry_after.get(tuple(p), 0) <= now), None)
        if position is None:
            return False
        latitude, longitude = position
    try:
        address = _addresses.get(position) or reverse_address(latitude, longitude)
    except (OSError, HTTPException, ValueError):
        log.info("Address lookup unavailable for %s, %s", latitude, longitude)
        address = None
    if not address:
        _retry_after[position] = time.monotonic() + 300
        return False
    if position not in _addresses and len(_addresses) >= 1024:
        _addresses.pop(next(iter(_addresses)))
    _addresses[position] = address
    with SessionLocal() as db:
        db.execute(update(Incident).where(
            missing, Incident.latitude == latitude, Incident.longitude == longitude,
        ).values(location=address))
        db.commit()
    _retry_after.pop(position, None)
    return True
