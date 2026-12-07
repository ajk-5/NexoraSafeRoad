import { t } from "../i18n/messages";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { BrandIcon } from "../components/BrandLogo";
import type { Operator } from "../types/api";
import { ApiError, api, hasToken, sessionToken, setToken, setUnauthorizedHandler } from "./api";

const HEARTBEAT_MS = 30_000; // README "Heartbeat": keeps the operator online and their incident locked
const REFRESH_MS = 5_000; // picks up a newly assigned incident quickly

interface Auth {
  operator: Operator | null;
  login: (username: string, password: string) => Promise<Operator>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  /** Replace the operator after an action that returns it (pause, resume). */
  update: (operator: Operator) => void;
}

const AuthContext = createContext<Auth | null>(null);

function same(a: Operator | null, b: Operator | null): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [operator, setOperator] = useState<Operator | null>(null);
  const [restoring, setRestoring] = useState(hasToken);

  const update = useCallback((next: Operator | null) => {
    setOperator((previous) => (same(previous, next) ? previous : next));
  }, []);

  const refresh = useCallback((load: () => Promise<Operator>) => {
    const requestToken = sessionToken();
    void load().then((next) => {
      if (sessionToken() === requestToken) update(next);
    }, () => {}); // a failed refresh is retried on the next tick
  }, [update]);

  useEffect(() => setUnauthorizedHandler(() => update(null)), [update]);

  // Restore the session after a page reload.
  useEffect(() => {
    if (!hasToken()) return;
    api
      .me()
      .then(update, () => setToken(null))
      .finally(() => setRestoring(false));
  }, [update]);

  const signedIn = operator !== null;
  useEffect(() => {
    if (!signedIn) return;
    const timers = [setInterval(() => refresh(api.heartbeat), HEARTBEAT_MS), setInterval(() => refresh(api.me), REFRESH_MS)];
    return () => timers.forEach(clearInterval);
  }, [signedIn, refresh]);

  const auth = useMemo<Auth>(
    () => ({
      operator,
      update,
      login: async (username, password) => {
        const { token, operator: signedInOperator } = await api.login(username, password);
        setToken(token);
        update(signedInOperator);
        return signedInOperator;
      },
      changePassword: async (currentPassword, newPassword) => {
        try {
          const { token, operator: refreshed } = await api.changePassword(currentPassword, newPassword);
          setToken(token);
          // New identity restarts the WebSocket with the rotated token.
          setOperator(refreshed);
        } catch (failure) {
          if (failure instanceof ApiError && failure.code === "ACCOUNT_LOCKED") refresh(api.me);
          throw failure;
        }
      },
      logout: async () => {
        try {
          await api.logout();
        } finally {
          setToken(null);
          update(null);
        }
      },
    }),
    [operator, refresh, update],
  );

  if (restoring) {
    return (
      <div className="splash" role="status">
        <BrandIcon className="mobile-brand-mark" alt="" />
        <span className="spinner" aria-hidden="true" />
        {t("Restoring your session…")}
      </div>
    );
  }
  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (auth === null) throw new Error("useAuth must be used inside <AuthProvider>");
  return auth;
}

/** The signed-in operator, for pages behind the role guard. */
export function useOperator(): Operator {
  const { operator } = useAuth();
  if (operator === null) throw new Error("useOperator must be used on a signed-in page");
  return operator;
}
