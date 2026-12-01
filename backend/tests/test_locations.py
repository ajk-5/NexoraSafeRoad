import io
import json
from unittest import mock
from urllib.parse import parse_qs, urlsplit

from backend.models import Incident
from backend.services import location_service
from backend.tests.base import ApiTestCase


ADDRESS = "8 Place de l'Hôtel de Ville-esplanade de la Libération 75004 Paris"


class LocationTest(ApiTestCase):
    def setUp(self):
        super().setUp()
        for patcher in (
            mock.patch.object(location_service, "SessionLocal", self.Session),
            mock.patch.dict(location_service._addresses, {}, clear=True),
            mock.patch.dict(location_service._retry_after, {}, clear=True),
        ):
            patcher.start()
            self.addCleanup(patcher.stop)

    def test_resolves_existing_and_new_incidents_without_overwriting_camera_labels(self):
        first = self.report()
        second = self.report(location=" ")
        labelled = self.report(location="Camera label")
        with mock.patch.object(location_service, "reverse_address", return_value=ADDRESS) as lookup:
            self.assertTrue(location_service.enrich_next_location())
            self.report()
            self.assertTrue(location_service.enrich_next_location())
            self.assertFalse(location_service.enrich_next_location())
            lookup.assert_called_once_with(48.8566, 2.3522)
        with self.Session() as db:
            self.assertEqual(db.get_one(Incident, first["id"]).location, ADDRESS)
            self.assertEqual(db.get_one(Incident, second["id"]).location, ADDRESS)
            self.assertEqual(db.get_one(Incident, labelled["id"]).location, "Camera label")
        viewer = self.login("admin1")
        self.assertEqual(self.get(f"/api/incidents/{first['id']}", viewer)["location"], ADDRESS)

    def test_unavailable_lookup_keeps_gps_and_allows_other_cameras_to_resolve(self):
        first = self.report(latitude=48.85, longitude=2.35)
        failed = self.report(latitude=48.86, longitude=2.36)
        with mock.patch.object(location_service, "reverse_address", side_effect=[TimeoutError(), ADDRESS]) as lookup:
            self.assertFalse(location_service.enrich_next_location())
            self.assertTrue(location_service.enrich_next_location())
            self.assertFalse(location_service.enrich_next_location())
            self.assertEqual(lookup.call_count, 2)
        with self.Session() as db:
            incident = db.get_one(Incident, failed["id"])
            self.assertIsNone(incident.location)
            self.assertEqual((incident.latitude, incident.longitude), (48.86, 2.36))
            self.assertEqual(db.get_one(Incident, first["id"]).location, ADDRESS)

    def test_reverse_lookup_uses_the_correct_coordinates_and_a_nearby_match(self):
        payload = {"features": [{"properties": {"label": ADDRESS, "distance": 17}}]}
        with mock.patch.object(location_service, "urlopen", return_value=io.BytesIO(json.dumps(payload).encode())) as request:
            self.assertEqual(location_service.reverse_address(48.8566, 2.3522), ADDRESS)
            query = parse_qs(urlsplit(request.call_args.args[0].full_url).query)
            self.assertEqual(query["lat"], ["48.8566"])
            self.assertEqual(query["lon"], ["2.3522"])

    def test_distant_or_malformed_results_do_not_become_addresses(self):
        for payload in (
            {"features": []},
            {"features": [{"properties": {"label": ADDRESS, "distance": 5000}}]},
            {"features": [{"properties": {"label": ADDRESS}}]},
            {"features": [None]},
            [],
        ):
            with self.subTest(payload=payload):
                with mock.patch.object(location_service, "urlopen", return_value=io.BytesIO(json.dumps(payload).encode())):
                    self.assertIsNone(location_service.reverse_address(48.8566, 2.3522))
