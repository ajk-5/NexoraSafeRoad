import unittest
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier
from unittest import mock

from sqlalchemy.orm import sessionmaker

from backend.database import Base, make_engine, utcnow
from backend.models import Operator, Role
from backend.tests.base import PASSWORD, ApiTestCase


class LockoutTest(ApiTestCase):
    def fail_login(self, username: str, expect: int = 401):
        response = self.client.post("/api/auth/login", json={"username": username, "password": "wrong-password"})
        self.assertEqual(response.status_code, expect, response.text)
        return response.json()

    def test_three_wrong_passwords_lock_the_account(self):
        self.add_operator("admin1", Role.ADMIN)
        self.fail_login("admin1")
        self.fail_login("admin1")
        locked = self.fail_login("admin1", expect=423)
        self.assertEqual(locked["error"], "ACCOUNT_LOCKED")
        # Even the right password is refused while locked.
        response = self.client.post("/api/auth/login", json={"username": "admin1", "password": PASSWORD})
        self.assertEqual(response.status_code, 423)

    def test_superadmins_can_sign_in_after_repeated_wrong_passwords(self):
        self.add_operator("boss", Role.SUPERADMIN)
        for _ in range(5):
            error = self.fail_login("boss")
            self.assertEqual(error["message"], "Wrong username or password.")
        response = self.client.post("/api/auth/login", json={"username": "boss", "password": PASSWORD})
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["operator"]["locked"])
        self.assertEqual(response.json()["operator"]["failedLoginAttempts"], 0)

    def test_existing_superadmin_locks_do_not_prevent_sign_in(self):
        operator_id = self.add_operator("boss", Role.SUPERADMIN)
        with self.Session() as db:
            operator = db.get_one(Operator, operator_id)
            operator.locked_at = utcnow()
            operator.locked_until = utcnow() + timedelta(minutes=15)
            operator.unlock_requested_at = utcnow()
            operator.failed_login_attempts = 3
            db.commit()
        response = self.client.post("/api/auth/login", json={"username": "boss", "password": PASSWORD})
        self.assertEqual(response.status_code, 200)
        with self.Session() as db:
            operator = db.get_one(Operator, operator_id)
            self.assertIsNone(operator.locked_at)
            self.assertIsNone(operator.locked_until)
            self.assertIsNone(operator.unlock_requested_at)
            self.assertEqual(operator.failed_login_attempts, 0)

    def test_wrong_current_passwords_do_not_lock_superadmins_or_end_their_session(self):
        headers = self.login("boss", Role.SUPERADMIN)
        for _ in range(5):
            self.post("/api/auth/password", headers, {
                "currentPassword": "wrong", "newPassword": "Three otters cross 2 rivers!",
            }, expect=403)
        account = self.me(headers)
        self.assertFalse(account["locked"])
        self.assertEqual(account["failedLoginAttempts"], 0)
        self.post("/api/auth/password", headers, {
            "currentPassword": PASSWORD, "newPassword": "Three otters cross 2 rivers!",
        })

    def test_legacy_timed_lock_still_expires(self):
        operator_id = self.add_operator("admin1", Role.ADMIN)
        with self.Session() as db:
            operator = db.get_one(Operator, operator_id)
            operator.failed_login_attempts = 3
            operator.locked_until = utcnow() + timedelta(minutes=15)
            db.commit()
        self.fail_login("admin1", expect=423)
        with self.Session() as db:
            operator = db.get_one(Operator, operator_id)
            operator.locked_until = utcnow() - timedelta(seconds=1)
            db.commit()
        self.fail_login("admin1")
        response = self.client.post("/api/auth/login", json={"username": "admin1", "password": PASSWORD})
        self.assertEqual(response.status_code, 200)

    def test_concurrent_wrong_passwords_count_toward_the_same_lock(self):
        engine = make_engine(f"sqlite:///{self.media_dir / 'concurrent.db'}")
        self.addCleanup(engine.dispose)
        Base.metadata.create_all(engine)
        self.Session = sessionmaker(bind=engine, expire_on_commit=False)
        self.add_operator("admin1", Role.ADMIN)
        ready = Barrier(3)

        def attempt(username: str) -> int:
            ready.wait(timeout=5)
            return self.client.post("/api/auth/login", json={"username": username, "password": "wrong"}).status_code

        with ThreadPoolExecutor(max_workers=3) as executor:
            self.assertEqual(sorted(executor.map(attempt, ("admin1", "ADMIN1", "Admin1"))), [401, 401, 423])

    def test_a_successful_login_resets_the_counter(self):
        self.add_operator("admin1", Role.ADMIN)
        self.fail_login("admin1")
        self.fail_login("admin1")
        self.assertEqual(self.client.post("/api/auth/login", json={"username": "admin1", "password": PASSWORD}).status_code, 200)
        self.fail_login("admin1")
        self.fail_login("admin1")  # 2 in a row again: still not locked
        self.assertEqual(self.client.post("/api/auth/login", json={"username": "admin1", "password": PASSWORD}).status_code, 200)

    def test_unknown_usernames_never_reveal_a_lock(self):
        for _ in range(5):
            self.fail_login("ghost")

    def test_superadmin_sees_queued_request_and_unlocks_account(self):
        operator_id = self.add_operator("police1", Role.POLICE)
        self.fail_login("police1")
        self.fail_login("police1")
        self.fail_login("police1", expect=423)
        boss = self.login("boss", Role.SUPERADMIN)

        def locked_account():
            return next(account for account in self.get("/api/operators", boss) if account["id"] == operator_id)

        before_request = locked_account()
        self.assertTrue(before_request["locked"])
        self.assertIsNone(before_request["lockedUntil"])
        self.assertIsNone(before_request["unlockRequestedAt"])
        for username in ("POLICE1", "boss", "unknown"):
            response = self.client.post("/api/auth/unlock-request", json={"username": username})
            self.assertEqual((response.status_code, response.content), (204, b""))
        requested_at = locked_account()["unlockRequestedAt"]
        self.assertIsNotNone(requested_at)
        self.assertEqual(self.client.post("/api/auth/unlock-request", json={"username": "police1"}).status_code, 204)
        self.assertEqual(locked_account()["unlockRequestedAt"], requested_at)
        unlocked = self.post(f"/api/operators/{operator_id}/unlock", boss)
        self.assertFalse(unlocked["locked"])
        self.assertIsNone(unlocked["unlockRequestedAt"])
        self.assertEqual(unlocked["failedLoginAttempts"], 0)
        self.assertEqual(self.client.post("/api/auth/login", json={"username": "police1", "password": PASSWORD}).status_code, 200)

    def test_only_the_superadmin_can_unlock(self):
        operator_id = self.add_operator("police1", Role.POLICE)
        admin = self.login("admin1", Role.ADMIN)
        self.post(f"/api/operators/{operator_id}/unlock", admin, expect=403)

    def test_wrong_current_passwords_also_lock_and_end_the_session(self):
        headers = self.login("admin1")
        body = {"currentPassword": "wrong", "newPassword": "Three otters cross 2 rivers!"}
        self.post("/api/auth/password", headers, body, expect=403)
        self.post("/api/auth/password", headers, body, expect=403)
        self.post("/api/auth/password", headers, body, expect=423)
        self.assertEqual(self.client.get("/api/operators/me", headers=headers).status_code, 401)

    def test_an_attacker_cannot_disconnect_a_signed_in_operator(self):
        headers = self.login("admin1")
        for _ in range(3):
            self.client.post("/api/auth/login", json={"username": "admin1", "password": "nope"})
        self.me(headers)

    def test_limits_come_from_the_settings(self):
        from backend import config

        self.add_operator("admin1", Role.ADMIN)
        with mock.patch.object(config, "MAX_FAILED_LOGINS", 5):
            for _ in range(4):
                self.fail_login("admin1")
            self.fail_login("admin1", expect=423)


if __name__ == "__main__":
    unittest.main()
