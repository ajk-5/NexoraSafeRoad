from datetime import timedelta

from backend.database import utcnow
from backend.models import Alert, Incident, Operator, Role
from backend.tests.base import ApiTestCase


class ResponseFlowTest(ApiTestCase):
    def setUp(self):
        super().setUp()
        self.admin = self.login("reviewer")
        self.police = self.login("police", Role.POLICE)

    def send(self, services=None):
        incident = self.report()
        return self.post(f"/api/incidents/{incident['id']}/send", self.admin, {"services": services or ["POLICE"]})

    def test_return_to_video_verification_before_dispatch(self):
        incident = self.report()
        path = f"/api/incidents/{incident['id']}"
        self.post(path + "/confirm", self.admin)
        reopened = self.post(path + "/reconsider", self.admin)
        self.assertIsNone(reopened["confirmedAt"])
        self.assertTrue(reopened["canEdit"])
        self.assertEqual(reopened["alerts"], [])
        self.assertEqual(len(reopened["actions"]), 1)

    def test_revise_pending_services_and_preserve_accepted_interventions(self):
        incident = self.send(["POLICE", "AMBULANCE"])
        path = f"/api/incidents/{incident['id']}"
        police_id = incident["alerts"][0]["id"]
        self.post(f"/api/alerts/{police_id}/accept", self.police)
        self.post(path + "/revise", self.admin, {"services": ["AMBULANCE"]}, expect=409)
        revised = self.post(path + "/revise", self.admin, {"services": ["POLICE", "POMPIERS"]})
        self.assertEqual([(a["serviceType"], a["status"]) for a in revised["alerts"]],
                         [("POLICE", "ACCEPTED"), ("POMPIERS", "SENT")])
        self.assertEqual(self.me(self.police)["currentIncidentIds"], [incident["id"]])
        ambulance = self.login("ambulance", Role.AMBULANCE)
        self.assertEqual(self.get("/api/alerts", ambulance), [])
        self.assertEqual(self.client.get(f"/api/alerts/{incident['alerts'][1]['id']}", headers=ambulance).status_code, 404)
        self.assertEqual(self.client.get(path, headers=ambulance).status_code, 404)
        self.assertEqual(self.get("/api/incidents", ambulance), [])
        restored = self.post(path + "/revise", self.admin, {"services": ["POLICE", "POMPIERS", "AMBULANCE"]})
        self.assertEqual(len(restored["alerts"]), 3)
        self.assertEqual(sum(a["serviceType"] == "AMBULANCE" for a in restored["alerts"]), 1)

    def test_withdraw_pending_dispatch_and_reopen_a_false_alarm(self):
        incident = self.send()
        path = f"/api/incidents/{incident['id']}"
        withdrawn = self.post(path + "/revise", self.admin, {"services": []})
        self.assertEqual((withdrawn["status"], withdrawn["alerts"]), ("DECLINED", []))
        reopened = self.post(path + "/reconsider", self.admin)
        self.assertTrue(reopened["canEdit"])
        self.assertIsNone(reopened["confirmedAt"])
        self.assertIsNone(reopened["decidedAt"])
        sent_again = self.post(path + "/send", self.admin, {"services": ["POLICE"]})
        self.assertEqual(len(sent_again["alerts"]), 1)
        self.assertEqual(sent_again["alerts"][0]["id"], incident["alerts"][0]["id"])

    def test_only_responsible_operator_can_revise(self):
        incident = self.send()
        other = self.login("other")
        self.post(f"/api/incidents/{incident['id']}/revise", other, {"services": ["POLICE"]}, expect=409)
        self.post(f"/api/incidents/{incident['id']}/reconsider", other, expect=409)

    def test_manual_follow_up_waits_ninety_seconds_and_records_a_new_notification(self):
        incident = self.send()
        alert_id = incident["alerts"][0]["id"]
        path = f"/api/alerts/{alert_id}"
        self.post(path + "/remind", self.admin, expect=409)
        with self.Session() as db:
            db.get_one(Alert, alert_id).sent_at = utcnow() - timedelta(seconds=91)
            db.commit()
        self.assertTrue(self.get(f"/api/incidents/{incident['id']}", self.admin)["alerts"][0]["canRemind"])
        reminded = self.post(path + "/remind", self.admin)
        self.assertEqual(reminded["reminderCount"], 1)
        self.assertIsNotNone(reminded["lastRemindedAt"])
        self.assertFalse(reminded["canRemind"])
        self.post(path + "/remind", self.admin, expect=409)
        self.post(path + "/remind", self.police, expect=403)
        self.post(path + "/accept", self.police)
        self.post(path + "/remind", self.admin, expect=409)

    def test_police_pass_to_another_available_operator(self):
        other = self.login("police2", Role.POLICE)
        third = self.login("police3", Role.POLICE)
        incident = self.send()
        path = f"/api/alerts/{incident['alerts'][0]['id']}"
        passed = self.post(path + "/pass", self.police)
        self.assertEqual(passed["offeredTo"], "police2")
        self.assertFalse(passed["canAccept"])
        self.assertEqual(self.get("/api/alerts", self.police), [])
        self.post(path + "/accept", self.police, expect=409)
        self.post(path + "/accept", third, expect=409)
        self.post(path + "/accept", other)
        self.post(path + "/pass", other, expect=409)

    def test_pass_with_no_available_recipient_keeps_alert_pending(self):
        incident = self.send()
        path = f"/api/alerts/{incident['alerts'][0]['id']}"
        passed = self.post(path + "/pass", self.police)
        self.assertIsNone(passed["offeredTo"])
        self.assertEqual(passed["status"], "SENT")
        self.assertEqual(self.get(f"/api/incidents/{incident['id']}", self.admin)["alerts"][0]["status"], "SENT")
        replacement = self.login("police2", Role.POLICE)
        self.assertTrue(self.get(path, replacement)["canAccept"])

    def test_admin_can_reassign_unanswered_alert_to_another_unit_and_station(self):
        dep1 = self.login("depannage1", Role.DEPANNAGE)
        dep2 = self.login("depannage2", Role.DEPANNAGE)
        incident = self.send(["DEPANNAGE"])
        first_alert = incident["alerts"][0]
        first_station = first_alert["station"]["id"] if first_alert["station"] else None
        path = f"/api/alerts/{first_alert['id']}"

        # Non-admins cannot reassign.
        self.post(path + "/reassign", dep1, expect=403)

        # First reassign skips the unresponsive first operator, targets depannage2 and switches station.
        reassigned = self.post(path + "/reassign", self.admin)
        self.assertEqual(reassigned["offeredTo"], "depannage2")
        self.assertEqual(reassigned["reminderCount"], 1)
        if first_station is not None and reassigned["station"] is not None:
            self.assertNotEqual(reassigned["station"]["id"], first_station)
        self.assertFalse(self.get(path, dep1)["canAccept"])
        self.assertTrue(self.get(path, dep2)["canAccept"])

        # If depannage2 also does not respond, reassigning again reopens to the entire service queue.
        reopened = self.post(path + "/reassign", self.admin)
        self.assertIsNone(reopened["offeredTo"])
        self.assertTrue(self.get(path, dep1)["canAccept"])
        self.assertTrue(self.get(path, dep2)["canAccept"])

        # Once accepted, reassigning is blocked.
        self.post(path + "/accept", dep2)
        error = self.post(path + "/reassign", self.admin, expect=409)
        self.assertEqual(error["error"], "REASSIGN_UNAVAILABLE")

    def test_personal_statistics_measure_contribution_and_response_time(self):
        first, second = self.send(), self.send()
        other = self.login("other")
        with self.Session() as db:
            other_id = db.query(Operator.id).filter(Operator.username == "other").scalar()
            db.get_one(Incident, second["id"]).assigned_admin_id = other_id
            db.commit()
        stats = self.get("/api/statistics/me", self.admin)
        self.assertEqual((stats["handledCount"], stats["totalHandledCount"], stats["contributionPercentage"]), (1, 2, 50.0))
        self.assertEqual(stats["onTimePercentage"], 100.0)
        self.post(f"/api/alerts/{first['alerts'][0]['id']}/accept", self.police)
        police_stats = self.get("/api/statistics/me", self.police)
        self.assertEqual(police_stats["handledCount"], 1)
        self.assertEqual(police_stats["contributionPercentage"], 100.0)
        self.assertEqual(self.get("/api/statistics/me", other)["handledCount"], 1)
