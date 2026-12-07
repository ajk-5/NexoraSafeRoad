import { t } from "../../i18n/messages";
import { Link } from "react-router";

import { isPendingServiceAlert } from "../../domain/alerts";
import { incidentTitle, matchesQueueFilter, needsServiceFollowUp, SEVERITY_RANK } from "../../domain/incidents";
import { incidentReference, locationLabel, timeAgo } from "../../format";
import { SEVERITY_LABELS } from "../../labels";
import { homePath, workspacePath } from "../../paths";
import { useLive } from "../../services/live";
import type { Alert, Incident, Operator } from "../../types/api";
import { Icon } from "../Icon";
import { ErrorState, StaleNotice } from "../ui";
import { usePopover } from "./usePopover";

interface Item {
  key: string;
  to: string;
  title: string;
  detail: string;
  urgent?: boolean;
}

interface Notifications {
  items: Item[];
  count: number;
  empty: string;
}

function incidentNotifications(operator: Operator, incidents: Incident[]): Notifications {
  const waiting = incidents.filter((incident) => matchesQueueFilter(incident, "waiting", operator));
  const serious = waiting.filter((incident) => incident.severity === "HIGH");
  const followUps = incidents.filter(needsServiceFollowUp);
  const assignedId = operator.currentIncidentId;
  const assigned = incidents.find((incident) => incident.id === assignedId);
  const hasAssignment = assignedId !== null && (assigned?.canEdit ?? true);
  const items: Item[] = [];

  if (hasAssignment) {
    items.push({
      key: `assigned-${assignedId}`,
      to: workspacePath(operator.role, assignedId),
      title: t("{0} is assigned to you", assigned?.reference ?? incidentReference(assignedId)),
      detail: assigned ? `${incidentTitle(assigned)} · ${locationLabel(assigned)}` : t("Open it to review"),
      urgent: true,
    });
  }
  for (const incident of serious) {
    items.push({
      key: `serious-${incident.id}`,
      to: workspacePath(operator.role, incident.id),
      title: `${t("Serious accident warning")} · ${incident.reference}`,
      detail: locationLabel(incident),
      urgent: true,
    });
  }
  for (const incident of followUps) {
    items.push({
      key: `follow-up-${incident.id}`,
      to: workspacePath(operator.role, incident.id),
      title: `${t("Service follow-up needed")} · ${incident.reference}`,
      detail: locationLabel(incident),
      urgent: true,
    });
  }
  const otherWaiting = waiting.length - serious.length;
  if (otherWaiting > 0) {
    items.push({
      key: "waiting",
      to: `${homePath(operator.role)}?filter=waiting`,
      title: t("{0} incident{1} waiting for an operator", otherWaiting, otherWaiting === 1 ? "" : "s"),
      detail: operator.status === "PAUSED"
        ? t("You are paused. Resume to receive incidents.")
        : t("They are assigned automatically to the next available operator."),
    });
  }
  return {
    items,
    count: waiting.length + followUps.length + Number(hasAssignment),
    empty: t("Nothing needs your attention."),
  };
}

function serviceNotifications(operator: Operator, alerts: Alert[]): Notifications {
  const now = Date.now();
  const fresh = alerts.filter(isPendingServiceAlert).sort((a, b) =>
    SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
    Date.parse(b.lastRemindedAt ?? b.sentAt) - Date.parse(a.lastRemindedAt ?? a.sentAt),
  );
  const items: Item[] = fresh.map((alert) => ({
    key: `alert-${alert.id}`,
    to: workspacePath(operator.role, alert.incidentId),
    title: t(alert.lastRemindedAt ? "Reminder for {0} · {1} severity" : "New alert {0} · {1} severity", alert.incidentReference, SEVERITY_LABELS[alert.severity]),
    detail: `${locationLabel(alert)} · ${timeAgo(alert.lastRemindedAt ?? alert.sentAt, now)}`,
    urgent: alert.severity === "HIGH",
  }));
  for (const current of alerts.filter((alert) => alert.canUpdate)) {
    items.push({
      key: `current-${current.id}`,
      to: workspacePath(operator.role, current.incidentId),
      title: t("Your intervention: {0}", current.incidentReference),
      detail: locationLabel(current),
    });
  }
  return { items, count: fresh.length, empty: t("No new alerts for your service.") };
}

export function NotificationsMenu({ operator }: { operator: Operator }) {
  const { open, toggle, close, rootRef, buttonRef } = usePopover();
  const { incidents, alerts } = useLive();
  const source = operator.role === "ADMIN" ? incidents : alerts;
  const { items, count, empty } = operator.role === "ADMIN"
    ? incidentNotifications(operator, incidents.data ?? [])
    : serviceNotifications(operator, alerts.data ?? []);
  const name = t("Notifications");
  const label = count === 0 ? name : t("Notifications, {0} need{1} attention", count, count === 1 ? "s" : "");

  return (
    <div className="menu" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="btn btn-ghost btn-icon header-icon-button"
        aria-expanded={open}
        aria-controls="notifications-panel"
        aria-label={label}
        title={name}
        onClick={toggle}
      >
        <Icon name="bell" />
        {count > 0 && (
          <span className="count-pill header-count" aria-hidden="true">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>
      {open && (
        <div className="menu-panel" id="notifications-panel" role="region" aria-label={name}>
          <div className="menu-heading section-title">{t("Needs attention")}</div>
          {source.error && (source.data === undefined
            ? <ErrorState title={t("Could not load notifications")} message={source.error} onRetry={source.reload} />
            : <StaleNotice message={source.error} onRetry={source.reload} />)}
          {items.length === 0 ? (
            !source.error && <div className="menu-empty" role="status">{source.data === undefined ? t("Loading notifications…") : empty}</div>
          ) : (
            <ul className="notification-list">
              {items.map((item) => (
                <li key={item.key}>
                  <Link to={item.to} className={`menu-item notification${item.urgent ? " urgent" : ""}`} onClick={close}>
                    <Icon name={item.urgent ? "alert" : "info"} size="sm" />
                    <span>
                      <span className="notification-title">{item.title}</span>
                      <span className="notification-detail">{item.detail}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
