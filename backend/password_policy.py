"""Password rules for account creation and password changes. See docs/SECURITY.md."""
from __future__ import annotations

from unicodedata import category

MIN_PASSWORD_LENGTH = 12
MAX_PASSWORD_LENGTH = 128  # bounds scrypt work and request size
PASSWORD_REQUIREMENTS = (
    f"Use {MIN_PASSWORD_LENGTH}–{MAX_PASSWORD_LENGTH} characters with at least one uppercase letter, "
    "one lowercase letter, one digit and one punctuation mark or symbol (e.g. ! @ # % & *). "
    "Avoid common passwords, repeated patterns and your username."
)
COMMON_PASSWORDS = {
    "passwordpassword", "password123456789", "123456789012345", "12345678901234567890",
    "qwertyuiopasdfgh", "qwertyuiop123456", "letmeinletmeinletmein",
    "correcthorsebatterystaple", "iloveyouiloveyou", "adminadminadmin",
    "saferoadsaferoad", "saferoad123456789", "password1234", "motdepasse1234",
    "azertyuiop123", "qwerty123456", "administrator1", "welcome12345", "password123",
    "saferoad2026", "nexora2026", "azerty123456",
}


def password_problems(password: str, username: str | None = None) -> list[str]:
    """Every rule the password breaks, in plain words (empty when it is acceptable)."""
    problems = []
    if len(password) < MIN_PASSWORD_LENGTH:
        problems.append(f"at least {MIN_PASSWORD_LENGTH} characters")
    if len(password) > MAX_PASSWORD_LENGTH:
        problems.append(f"at most {MAX_PASSWORD_LENGTH} characters")
    categories = {category(character) for character in password}
    if "Lu" not in categories:
        problems.append("an uppercase letter")
    if "Ll" not in categories:
        problems.append("a lowercase letter")
    if "Nd" not in categories:
        problems.append("a digit")
    if not any(kind.startswith(("P", "S")) for kind in categories):
        problems.append("a special character")
    compact = "".join(c for c in password.casefold() if c.isalnum())
    repeated = any(password == password[:size] * (len(password) // size) for size in range(1, 5))
    if not compact or compact in COMMON_PASSWORDS or repeated:
        problems.append("not a common password or repeated pattern")
    if username and len(username.strip()) >= 3 and username.strip().casefold() in password.casefold():
        problems.append("not containing your username")
    return problems


def validate_new_password(password: str, username: str | None = None) -> str:
    if password_problems(password, username):
        raise ValueError(PASSWORD_REQUIREMENTS)
    return password
