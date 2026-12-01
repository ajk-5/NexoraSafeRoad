import { t } from "../i18n/messages";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";

import { ApiError, errorMessage } from "../services/api";
import { useAuth } from "../services/auth";
import { MAX_PASSWORD_LENGTH, passwordError } from "../services/passwordPolicy";
import { Icon } from "./Icon";
import { PasswordChecklist } from "./PasswordChecklist";
import { Card, Notice } from "./ui";

export function ChangePassword() {
  const { changePassword, operator } = useAuth();
  const navigate = useNavigate();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setSuccess(false);
    const invalid = passwordError(password, operator?.username);
    if (invalid) { setError(invalid); return; }
    if (password !== confirm) { setError(t("The two passwords are different.")); return; }
    setBusy(true);
    try {
      await changePassword(current, password);
      setCurrent(""); setPassword(""); setConfirm("");
      setSuccess(true);
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === "ACCOUNT_LOCKED") {
        void navigate("/unlock", { state: { username: operator?.username, locked: true } });
      } else {
        setError(errorMessage(failure));
      }
    } finally {
      setBusy(false);
    }
  };

  if (operator?.locked) {
    return (
      <Card title={t("Change password")} icon="lock">
        <Notice tone="warning" title={t("Account locked")} actions={
          <Link className="account-help-link" to="/unlock" state={{ username: operator.username, locked: true }}>
            <Icon name="send" size="sm" />
            {t("Contact a super admin to unlock your account")}
          </Link>
        }>
          {t("Password changes are blocked while your account is locked.")}
        </Notice>
      </Card>
    );
  }

  return (
    <Card title={t("Change password")} icon="lock">
      <form className="stack" onSubmit={(event) => void submit(event)}>
        <label className="field"><span className="field-label">{t("Current password")}</span>
          <input className="input" type="password" autoComplete="current-password" maxLength={MAX_PASSWORD_LENGTH * 2} value={current} onChange={(event) => setCurrent(event.target.value)} required />
        </label>
        <div className="field">
          <label className="field-label" htmlFor="new-password">{t("New password")}</label>
          <input id="new-password" className="input" type="password" autoComplete="new-password" aria-describedby="new-password-hint" value={password} onChange={(event) => setPassword(event.target.value)} required />
          <PasswordChecklist id="new-password-hint" password={password} username={operator?.username} />
        </div>
        <label className="field"><span className="field-label">{t("Confirm new password")}</span>
          <input className="input" type="password" autoComplete="new-password" value={confirm} onChange={(event) => setConfirm(event.target.value)} required />
        </label>
        {error && <Notice tone="error" live="alert">{error}</Notice>}
        {success && <Notice tone="success" live="status">{t("Password updated.")}</Notice>}
        <div><button className="btn btn-primary" type="submit" disabled={busy}>{busy ? t("Updating…") : t("Update password")}</button></div>
      </form>
    </Card>
  );
}
