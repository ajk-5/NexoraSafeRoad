import { t } from "../i18n/messages";
import { useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";

import emblem from "../assets/nexora-emblem.webp";
import logo from "../assets/nexora-logo.webp";
import { Icon } from "../components/Icon";
import { Notice } from "../components/ui";
import { homePath } from "../paths";
import { api, errorMessage } from "../services/api";
import { useAuth } from "../services/auth";
import { MAX_PASSWORD_LENGTH } from "../services/passwordPolicy";

function SignInLayout({ children }: { children: ReactNode }) {
  return (
    <div className="login-page">
      <section className="login-brand" aria-label="Nexora SafeRoad">
        <img className="login-logo" src={logo} alt="Nexora" />
        <div className="login-pitch">
          <h1>SafeRoad</h1>
          <p>{t("AI-assisted road accident detection and response. The AI spots possible accidents; people confirm them and decide who to alert.")}</p>
        </div>
        <img className="login-emblem" src={emblem} alt="" />
      </section>
      <main className="login-main">{children}</main>
    </div>
  );
}

export function Login() {
  const { operator, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (operator) return <Navigate to={homePath(operator.role)} replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const signedIn = await login(username.trim(), password);
      void navigate(homePath(signedIn.role), { replace: true });
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  };

  return (
    <SignInLayout>
      <form className="login-card" onSubmit={(event) => void submit(event)} aria-labelledby="login-title">
        <div>
          <h2 id="login-title">{t("Sign in")}</h2>
          <p className="muted">{t("Enter your credentials to access your account.")}</p>
        </div>

        <label className="field">
          <span className="field-label">{t("Username")}</span>
          <input className="input" value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" maxLength={64} autoCapitalize="none" spellCheck={false} required />
        </label>
        <label className="field">
          <span className="field-label">{t("Password")}</span>
          <input
            className="input"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            maxLength={MAX_PASSWORD_LENGTH * 2}
            required
          />
        </label>

        {error && (
          <Notice tone="error" live="alert">
            {error}
          </Notice>
        )}
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
          {busy && <span className="spinner" aria-hidden="true" />}
          {busy ? t("Signing in…") : t("Sign in")}
        </button>
        <Link className="account-help-link" to="/unlock" state={{ username: username.trim() }}>
          <Icon name="lock" size="sm" />
          {t("Contact a super admin to unlock your account")}
        </Link>
      </form>
    </SignInLayout>
  );
}

export function UnlockAccount() {
  const { state } = useLocation();
  const { operator } = useAuth();
  const [username, setUsername] = useState(typeof state?.username === "string" ? state.username : operator?.username ?? "");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || sent) return;
    const name = username.trim();
    if (!name) {
      setError(t("Enter your username."));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.requestUnlock(name);
      setSent(true);
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SignInLayout>
      <form className="login-card" onSubmit={(event) => void submit(event)} aria-labelledby="unlock-title">
        <div>
          <h2 id="unlock-title" className="account-help-title"><Icon name="lock" /> {t("Request an account unlock")}</h2>
          <p className="muted">
            {state?.locked === true && t("Your account is locked. ")}
            {t("Send your username to a super admin for review.")}
          </p>
        </div>
        {sent ? (
          <Notice tone="success" title={t("Request submitted")} live="status">
            {t("If the account is locked, a super admin can now review your request.")}
          </Notice>
        ) : (
          <>
            <label className="field">
              <span className="field-label">{t("Username")}</span>
              <input className="input" value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" maxLength={64} autoCapitalize="none" spellCheck={false} required />
            </label>
            {error && <Notice tone="error" live="alert">{error}</Notice>}
            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
              {busy ? <span className="spinner" aria-hidden="true" /> : <Icon name="send" size="sm" />}
              {busy ? t("Sending…") : t("Send unlock request")}
            </button>
          </>
        )}
        <Link className="account-help-link" to={operator ? homePath(operator.role) : "/login"}>
          {operator ? t("Back to dashboard") : t("Back to sign in")}
        </Link>
      </form>
    </SignInLayout>
  );
}
