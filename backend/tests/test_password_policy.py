import unittest

from backend.password_policy import password_problems, validate_new_password


class PasswordPolicyTest(unittest.TestCase):
    def test_weak_passwords_are_rejected(self):
        for password in (
            "short", "Sh0rt!pass", "passwordpassword", "PASSWORD-PASSWORD", "123456789012345",
            "a" * 20, "abcd" * 8, " " * 20, "Aa1!" * 33,
            "alllowercase123!", "ALLUPPERCASE123!", "NoDigitsHere!!!", "NoSpecial123456",
            "Password1234!", "Azerty123456!", "Several otters cross 2 rivers",
        ):
            with self.subTest(password=password), self.assertRaises(ValueError):
                validate_new_password(password)

    def test_strong_passwords_and_passphrases_are_accepted(self):
        for password in ("Three otters cross 2 rivers!", "aB3!dE6@gH9#", "Une longue phrase française n°1", "Bonjour-2026-Paris"):
            with self.subTest(password=password):
                self.assertEqual(validate_new_password(password), password)

    def test_minimum_is_twelve_characters(self):
        self.assertIn("at least 12 characters", password_problems("aB3!dE6@gH9"))
        self.assertEqual(password_problems("aB3!dE6@gH9#"), [])

    def test_each_missing_category_is_reported(self):
        self.assertEqual(password_problems("abcdefghij1!"), ["an uppercase letter"])
        self.assertEqual(password_problems("ABCDEFGHIJ1!"), ["a lowercase letter"])
        self.assertEqual(password_problems("Abcdefghijk!"), ["a digit"])
        self.assertEqual(password_problems("Abcdefghijk1"), ["a special character"])
        self.assertEqual(password_problems("Abcdefghij 1"), ["a special character"])

    def test_password_cannot_contain_the_username(self):
        self.assertIn("not containing your username", password_problems("Police1-is-great!", "police1"))
        with self.assertRaises(ValueError):
            validate_new_password("Police1-is-great!", "police1")
        self.assertEqual(validate_new_password("Police1-is-great!", "admin2"), "Police1-is-great!")


if __name__ == "__main__":
    unittest.main()
