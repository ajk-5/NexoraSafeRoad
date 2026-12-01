import { t } from "../i18n/messages";
// Mirror of backend/password_policy.py, for instant feedback. The backend enforces it.
// See docs/SECURITY.md for the policy rationale.
export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 128;
export const PASSWORD_REQUIREMENTS =
  t("Use {0}–{1} characters with at least one uppercase letter, one lowercase letter, ", MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH) +
  t("one digit and one punctuation mark or symbol (e.g. ! @ # % & *). Avoid common passwords, repeated patterns and your username.");
const COMMON_PASSWORDS = new Set([
  "passwordpassword", "password123456789", "123456789012345", "12345678901234567890",
  "qwertyuiopasdfgh", "qwertyuiop123456", "letmeinletmeinletmein",
  "correcthorsebatterystaple", "iloveyouiloveyou", "adminadminadmin",
  "saferoadsaferoad", "saferoad123456789", "password1234", "motdepasse1234",
  "azertyuiop123", "qwerty123456", "administrator1", "welcome12345", "password123",
  "saferoad2026", "nexora2026", "azerty123456",
]);

export interface PasswordRule {
  label: string;
  met: boolean;
}

/** Each rule and whether the password meets it, for the live checklist under the field. */
export function passwordRules(password: string, username?: string): PasswordRule[] {
  const characters = [...password];
  const compact = password.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const repeated = [1, 2, 3, 4].some((size) => password === characters.slice(0, size).join("").repeat(Math.floor(characters.length / size)));
  const name = username?.trim().toLowerCase() ?? "";
  return [
    { label: t("{0} to {1} characters", MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH), met: characters.length >= MIN_PASSWORD_LENGTH && characters.length <= MAX_PASSWORD_LENGTH },
    { label: t("An uppercase letter"), met: /\p{Lu}/u.test(password) },
    { label: t("A lowercase letter"), met: /\p{Ll}/u.test(password) },
    { label: t("A digit"), met: /\p{Nd}/u.test(password) },
    { label: t("A symbol such as ! @ # % & *"), met: /[\p{P}\p{S}]/u.test(password) },
    {
      label: t("Not a common password, a repeated pattern or your username"),
      met: compact !== "" && !COMMON_PASSWORDS.has(compact) && !repeated && !(name.length >= 3 && password.toLowerCase().includes(name)),
    },
  ];
}

export function passwordError(password: string, username?: string): string | null {
  return passwordRules(password, username).every((rule) => rule.met) ? null : PASSWORD_REQUIREMENTS;
}
