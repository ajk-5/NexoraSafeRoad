import { t } from "../../i18n/messages";
import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router";

import { OperatorStatusBadge } from "../../components/Badges";
import { Icon } from "../../components/Icon";
import { PasswordChecklist } from "../../components/PasswordChecklist";
import { Card, DataView, Disclosure, Notice, PageHeader } from "../../components/ui";
import { formatDateTime, incidentReference, timeAgo } from "../../format";
import { ROLE_DESCRIPTIONS, ROLE_LABELS, ROLES } from "../../labels";
import { workspacePath } from "../../paths";
import { api, errorMessage } from "../../services/api";
import { useOperator } from "../../services/auth";
import { usePolling } from "../../services/usePolling";
import { passwordError } from "../../services/passwordPolicy";
import type { Operator, Role } from "../../types/api";

/** Every account: create new ones, and see who is available and working on what. */
export function SuperadminAccounts() {
  const me = useOperator();
  const operators = usePolling(() => api.operators(), []);
  return (
    <>
      <PageHeader description={t("Create accounts, review unlock requests and see who is available.")} />
      <CreateAccount onCreated={operators.reload} />
      <DataView data={operators.data} error={operators.error} onRetry={operators.reload}>
        {(list) => <OperatorsTable operators={list} me={me} onChanged={operators.reload} />}
      </DataView>
      <Card title={t("How work is assigned")} icon="info">
        <ul className="rules">
          <li>{t("A new incident goes straight to an")} <strong>{t("available")}</strong> {t("operator; with several, the one who waited longest gets it.")}</li>
          <li>
            {t("When nobody is available, incidents wait in a queue and are handed out")} <strong>{t("most severe first")}</strong>{t(", then oldest first.")}
          </li>
          <li>{t("An incident is locked to its operator: other operators can view it but not change it. The server enforces this.")}</li>
          <li>
            <strong>{t("Paused")}</strong> {t("and")} <strong>{t("offline")}</strong> {t("operators get nothing new. Pausing keeps the work in hand; an operator can also return their incident to the queue.")}
          </li>
          <li>
            {t("An operator whose session stops responding (about 2 minutes by default) loses the lock, and the incident goes to the next available operator.")}
          </li>
          <li>{t("Super admins run the platform (accounts, AI training, statistics) and are never assigned incidents.")}</li>
        </ul>
        <Disclosure summary={t("Service operators")} icon="users">
          <p>
            {t("An alert is visible to every operator of its service. The first")} <strong>{t("available")}</strong> {t("one to accept it handles it; police dispatchers can coordinate several interventions. Other services take one at a time.")}
          </p>
        </Disclosure>
      </Card>
    </>
  );
}

const EMPTY = { displayName: "", username: "", role: "ADMIN" as Role, password: "", confirm: "" };

/** The server validates the username and password again when creating the account. */
export function CreateAccount({ onCreated }: { onCreated: () => void }) {
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Operator | null>(null);
  const set = (field: keyof typeof EMPTY) => (event: { target: { value: string } }) => setForm({ ...form, [field]: event.target.value });

  const mismatch = form.confirm !== "" && form.confirm !== form.password;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || mismatch) return;
    const invalid = passwordError(form.password, form.username);
    if (invalid) { setError(invalid); return; }
    setBusy(true);
    setError(null);
    setCreated(null);
    try {
      const account = await api.createOperator({
        displayName: form.displayName.trim(),
        username: form.username.trim(),
        role: form.role,
        password: form.password,
      });
      setCreated(account);
      setForm({ ...EMPTY, role: form.role });
      onCreated();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title={t("Create an account")} icon="user">
      <form className="account-form" onSubmit={(event) => void submit(event)}>
        <div className="field">
          <label className="field-label" htmlFor="acc-name">
            {t("Full name")}
          </label>
          <input id="acc-name" className="input" value={form.displayName} onChange={set("displayName")} maxLength={100} required placeholder={t("e.g. Police Operator 02")} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="acc-username">
            {t("Username")}
          </label>
          <input
            id="acc-username"
            className="input"
            value={form.username}
            onChange={set("username")}
            minLength={3}
            maxLength={64}
            pattern="[a-zA-Z0-9._\-]+"
            required
            autoComplete="off"
            aria-describedby="username-hint"
            placeholder={t("e.g. police2")}
          />
          <span className="field-hint" id="username-hint">
            {t("Letters, numbers, dots, dashes and underscores. Used to sign in.")}
          </span>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="acc-role">
            {t("Role")}
          </label>
          <select id="acc-role" className="select" value={form.role} onChange={set("role")} aria-describedby="new-role-hint">
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </select>
          <span className="field-hint" id="new-role-hint">
            {ROLE_DESCRIPTIONS[form.role]}
          </span>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="acc-password">
            {t("Password")}
          </label>
          <input
            id="acc-password"
            className="input"
            type="password"
            value={form.password}
            onChange={set("password")}
            required
            autoComplete="new-password"
            aria-describedby="password-hint password-rules"
          />
          <PasswordChecklist id="password-rules" password={form.password} username={form.username} />
          <span className="field-hint" id="password-hint">
            {t("Share the password with the operator directly.")}
          </span>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="acc-confirm">
            {t("Confirm password")}
          </label>
          <input
            id="acc-confirm"
            className="input"
            type="password"
            value={form.confirm}
            onChange={set("confirm")}
            required
            autoComplete="new-password"
            aria-invalid={mismatch}
            aria-describedby={mismatch ? "confirm-error" : undefined}
          />
          {mismatch && (
            <span className="error-text" id="confirm-error">
              {t("The two passwords are different.")}
            </span>
          )}
        </div>
        <div className="account-form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy || mismatch}>
            {busy ? <span className="spinner" aria-hidden="true" /> : <Icon name="check" size="sm" />}
            {busy ? t("Creating…") : t("Create account")}
          </button>
        </div>
      </form>
      {error && (
        <Notice tone="error" live="alert">
          {error}
        </Notice>
      )}
      {created && (
        <Notice tone="success" live="status">
          {t("Account")} <strong>{created.username}</strong> {t("created (")}{ROLE_LABELS[created.role]}{t("). They can sign in now.")}
        </Notice>
      )}
    </Card>
  );
}

function OperatorsTable({ operators, me, onChanged }: { operators: Operator[]; me: Operator; onChanged: () => void }) {
  const [unlocking, setUnlocking] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [unlockedName, setUnlockedName] = useState<string | null>(null);
  const pendingRequests = operators.filter((operator) => operator.locked && operator.unlockRequestedAt).length;
  const byRole = useMemo(() => {
    const groups = new Map<Role, Operator[]>();
    for (const role of ROLES) groups.set(role, operators.filter((o) => o.role === role));
    return groups;
  }, [operators]);
  const unlock = async (operator: Operator) => {
    if (unlocking !== null) return;
    setUnlocking(operator.id);
    setError(null);
    setUnlockedName(null);
    try {
      await api.unlockOperator(operator.id);
      setUnlockedName(operator.username);
      onChanged();
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setUnlocking(null);
    }
  };

  return (
    <Card flush title={t("Accounts ({0})", operators.length)} icon="users" actions={pendingRequests > 0 && (
      <span className="account-lock-tag">
        <Icon name="inbox" size="sm" />
        {t(pendingRequests === 1 ? "{0} unlock request" : "{0} unlock requests", pendingRequests)}
      </span>
    )}>
      {error && <Notice tone="error" live="alert">{error}</Notice>}
      {unlockedName && <Notice tone="success" live="status">{t("Account")} <strong>{unlockedName}</strong> {t("unlocked.")}</Notice>}
      <div className="table-wrap">
        <table className="table">
          <caption className="visually-hidden">{t("Accounts and their availability")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("Name")}</th>
              <th scope="col">{t("Role")}</th>
              <th scope="col">{t("Availability")}</th>
              <th scope="col">{t("Working on")}</th>
              <th scope="col">{t("Last seen")}</th>
              <th scope="col">{t("Sign-in")}</th>
            </tr>
          </thead>
          <tbody>
            {ROLES.flatMap((role) => byRole.get(role) ?? []).map((operator) => (
              <tr key={operator.id}>
                <td>
                  <span className="strong">{operator.displayName}</span>
                  {operator.id === me.id && <span className="you-tag"> {t("You")}</span>}
                  <span className="cell-sub mono">{operator.username}</span>
                </td>
                <td>{ROLE_LABELS[operator.role]}</td>
                <td>
                  <OperatorStatusBadge status={operator.status} />
                </td>
                <td>
                  {operator.currentIncidentIds.length === 0 ? (
                    <span className="subtle">—</span>
                  ) : operator.currentIncidentIds.map((id) => (
                    <Link key={id} to={workspacePath("SUPERADMIN", id)} className="cell-sub mono">
                      {incidentReference(id)}
                    </Link>
                  ))}
                </td>
                <td>{operator.lastSeenAt ? timeAgo(operator.lastSeenAt) : <span className="subtle">{t("Never")}</span>}</td>
                <td>
                  {operator.locked ? (
                    <div className="account-lock">
                      <span className="account-lock-tag">
                        <Icon name="lock" size="sm" />
                        {operator.lockedUntil ? t("Locked until {0}", formatDateTime(operator.lockedUntil)) : t("Locked")}
                      </span>
                      {operator.unlockRequestedAt && (
                        <time className="cell-sub" dateTime={operator.unlockRequestedAt}>
                          {t("Requested")} {formatDateTime(operator.unlockRequestedAt)}
                        </time>
                      )}
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => void unlock(operator)} disabled={unlocking !== null} aria-label={t("Unlock {0}", operator.username)}>
                        <Icon name="shieldCheck" size="sm" />
                        {unlocking === operator.id ? t("Unlocking…") : t("Unlock")}
                      </button>
                    </div>
                  ) : (operator.failedLoginAttempts ?? 0) > 0 ? (
                    <span className="small muted">{operator.failedLoginAttempts} {t("failed attempt")}{(operator.failedLoginAttempts ?? 0) > 1 ? "s" : ""}</span>
                  ) : (
                    <span className="subtle">{t("Allowed")}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
