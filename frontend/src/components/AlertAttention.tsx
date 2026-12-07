import { t } from "../i18n/messages";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";

import { isPendingServiceAlert } from "../domain/alerts";
import { needsServiceFollowUp, SEVERITY_RANK } from "../domain/incidents";
import { SEVERITY_LABELS } from "../labels";
import { workspacePath } from "../paths";
import { enableSound, playAlertSound, soundReady, stopSound } from "../services/alertSound";
import { useLive } from "../services/live";
import { useSettings } from "../services/settings";
import { useDesktopAlerts } from "../services/desktopNotifications";
import type { Operator } from "../types/api";
import { Icon } from "./Icon";

export function AlertAttention({ operator }: { operator: Operator }) {
  const { incidents, alerts } = useLive();
  const { settings } = useSettings();
  const navigate = useNavigate();
  const open = useCallback((path: string) => { void navigate(path); }, [navigate]);
  const [ready, setReady] = useState(soundReady);
  const [silenced, setSilenced] = useState<Set<string>>(() => new Set());
  const desktopPending = useMemo(() => operator.role === "ADMIN"
    ? (incidents.data ?? []).filter((i) => i.canEdit || (i.severity === "HIGH" && i.status === "WAITING_FOR_OPERATOR"))
      .map((i) => ({ key: `incident-${i.id}`, id: i.id, reference: i.reference, severity: i.severity,
        time: i.detectedAt, pending: i.status === "ASSIGNED" || (i.severity === "HIGH" && !i.confirmedAt) }))
    : operator.role === "SUPERADMIN" ? []
    : (alerts.data ?? []).filter(isPendingServiceAlert)
      .map((a) => ({ key: `alert-${a.id}-${a.sentAt}${a.lastRemindedAt ? `-reminder-${a.lastRemindedAt}` : ""}${a.offeredTo ? `-offer-${a.offeredTo}` : ""}`, id: a.incidentId, reference: a.incidentReference, severity: a.severity,
        time: a.sentAt, pending: true })), [operator.role, incidents.data, alerts.data]);
  const pending = desktopPending.filter((item) => item.pending).sort((a, b) =>
    SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || Date.parse(a.time) - Date.parse(b.time));
  const desktopAlerts = useMemo(() => desktopPending.map((item) => ({
    key: `${operator.id}-${item.key}`,
    title: item.severity === "HIGH" ? t("SafeRoad — Serious accident warning")
      : operator.role === "ADMIN" ? t("SafeRoad — Incident assigned to you") : t("SafeRoad — New emergency alert"),
    body: t("{0} · {1} severity. Open SafeRoad to respond.", item.reference, SEVERITY_LABELS[item.severity].toLowerCase()),
    path: workspacePath(operator.role, item.id),
  })), [desktopPending, operator.id, operator.role]);
  useDesktopAlerts(operator.id, settings.desktopNotifications, desktopAlerts, open);
  const audible = pending.filter((item) => !silenced.has(item.key));
  const serious = pending.filter((item) => item.severity === "HIGH");
  const signature = audible.map((item) => item.key).sort().join(",");
  const severity = audible[0]?.severity ?? "LOW";
  const followUps = operator.role === "ADMIN" ? (incidents.data ?? []).filter(needsServiceFollowUp) : [];

  useEffect(() => {
    const unlock = () => { void enableSound().then(setReady); };
    // Let the clicked control receive its action before removing the sound banner.
    document.addEventListener("click", unlock);
    document.addEventListener("keydown", unlock);
    return () => {
      document.removeEventListener("click", unlock);
      document.removeEventListener("keydown", unlock);
    };
  }, []);

  useEffect(() => {
    if (!settings.sound || !signature || !ready) return;
    const play = () => { if (!playAlertSound(settings.volume, severity)) setReady(false); };
    play();
    const timer = settings.repeat ? setInterval(play, severity === "HIGH" ? 4_000 : severity === "MEDIUM" ? 8_000 : 12_000) : undefined;
    return () => { clearInterval(timer); stopSound(); };
  }, [signature, severity, ready, settings.sound, settings.volume, settings.repeat]);

  if (operator.role === "SUPERADMIN") return null;
  return (
    <>
      {settings.sound && !ready && (
        <div className="sound-banner" role="status">
          <Icon name="volume" />
          <button className="btn btn-secondary btn-sm" type="button" onClick={() => void enableSound().then(setReady)}>{t("Enable alert sound")}</button>
        </div>
      )}
      {followUps.length > 0 && <div className="attention-banner follow-up-banner" role="alert">
        <Icon name="bell" />
        <strong>{t("Service follow-up needed")}</strong>
        {followUps.map((incident) => <Link key={incident.id} className="btn btn-primary btn-sm"
          to={workspacePath(operator.role, incident.id)}>{incident.reference}</Link>)}
      </div>}
      {(serious.length > 0 || audible.length > 0) && (
        <div className={`attention-banner${serious.length ? " serious" : ""}`} role="alert">
          <Icon name={serious.length ? "alert" : "bell"} />
          {serious.length > 0 ? <>
            <strong>{serious.length === 1 ? t("Serious accident warning") : t("{0} serious accident warnings", serious.length)}</strong>
            {serious.map((item) => (
              <Link key={item.key} className="btn btn-secondary btn-sm mono" to={workspacePath(operator.role, item.id)}>{item.reference}</Link>
            ))}
          </> : <>
            <strong>{audible.length} {operator.role === "ADMIN" ? t(audible.length === 1 ? "assigned incident" : "assigned incidents") : t(audible.length === 1 ? "new alert" : "new alerts")}</strong>
            <Link className="btn btn-secondary btn-sm" to={workspacePath(operator.role, audible[0]!.id)}>{t("Open alert")}</Link>
          </>}
          {audible.length > 0 && <button className="btn btn-secondary btn-icon btn-sm" type="button" aria-label={t("Silence these alerts")} title={t("Silence these alerts")} onClick={() => {
            stopSound();
            setSilenced((previous) => new Set([...previous, ...pending.map((item) => item.key)]));
          }}><Icon name="mute" size="sm" /></button>}
        </div>
      )}
    </>
  );
}
