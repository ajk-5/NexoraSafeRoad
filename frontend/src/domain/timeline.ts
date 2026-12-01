import { t } from "../i18n/messages";
import { actionText } from "../i18n/serverText";
// The incident's history, built only from timestamps the backend recorded. Steps that have no
// recorded time (e.g. "en route") appear as the current state, never with an invented time.
import { percent } from "../format";
import { ALERT_STATUS_LABELS, SERVICE_SHORT_LABELS } from "../labels";
import type { Incident } from "../types/api";

export type TimelineTone = "ai" | "operator" | "service" | "rejected" | "done" | "pending";

export interface TimelineEvent {
  key: string;
  /** ISO time; null for the current, still pending step. */
  at: string | null;
  title: string;
  detail?: string;
  tone: TimelineTone;
}

export function buildTimeline(incident: Incident): TimelineEvent[] {
  const by = incident.assignedAdmin ? t("by {0}", incident.assignedAdmin) : undefined;
  const events: TimelineEvent[] = [
    {
      key: "detected",
      at: incident.detectedAt,
      title: t("Detected by the AI"),
      detail: t("Camera {0} · {1} model confidence", incident.cameraId, percent(incident.confidence)),
      tone: "ai",
    },
  ];
  if (incident.confirmedAt) {
    events.push({ key: "confirmed", at: incident.confirmedAt, title: t("Confirmed as a real accident"), detail: by, tone: "operator" });
  }
  if (incident.status === "DECLINED" && incident.decidedAt) {
    events.push({ key: "declined", at: incident.decidedAt, title: t("Rejected as a false alarm"), detail: by, tone: "rejected" });
  }
  if (incident.alerts.length > 0 && incident.decidedAt) {
    const services = incident.alerts.map((a) => SERVICE_SHORT_LABELS[a.serviceType]).join(", ");
    events.push({
      key: "sent",
      at: incident.decidedAt,
      title: t("Alert sent"),
      detail: [t("To {0}", services), by].filter(Boolean).join(" · "),
      tone: "operator",
    });
  }
  for (const alert of incident.alerts) {
    const service = SERVICE_SHORT_LABELS[alert.serviceType];
    if (alert.acceptedAt) {
      events.push({
        key: `accepted-${alert.id}`,
        at: alert.acceptedAt,
        title: t("{0} accepted", service),
        detail: alert.assignedOperator ? t("by {0}", alert.assignedOperator) : undefined,
        tone: "service",
      });
    }
    if (alert.resolvedAt) {
      events.push({ key: `resolved-${alert.id}`, at: alert.resolvedAt, title: t("{0} resolved", service), tone: "service" });
    }
  }
  if (incident.status === "RESOLVED" && incident.resolvedAt) {
    events.push({ key: "resolved", at: incident.resolvedAt, title: t("Incident resolved"), tone: "done" });
  }

  // Stable sort: events at the same time keep the order above.
  for (const action of incident.actions ?? []) {
    events.push({ key: `action-${action.id}`, at: action.createdAt, title: actionText(action.message),
      detail: t("by {0}", action.actorName), tone: "operator" });
  }
  const timed = events
    .map((event, index) => ({ event, index }))
    .sort((a, b) => Date.parse(a.event.at ?? "") - Date.parse(b.event.at ?? "") || a.index - b.index)
    .map(({ event }) => event);
  return [...timed, ...pendingSteps(incident)];
}

/** What is happening now, without a time. */
function pendingSteps(incident: Incident): TimelineEvent[] {
  const operator = incident.assignedAdmin ?? t("an operator");
  switch (incident.status) {
    case "DETECTED":
    case "WAITING_FOR_OPERATOR":
      return [{ key: "now", at: null, title: t("Waiting for an available operator"), tone: "pending" }];
    case "ASSIGNED":
      return [{ key: "now", at: null, title: t("Assigned to {0}", operator), detail: t("Not opened yet"), tone: "pending" }];
    case "UNDER_REVIEW":
      return [{ key: "now", at: null, title: t("Being reviewed by {0}", operator), tone: "pending" }];
    case "ALERT_SENT":
    case "IN_PROGRESS":
      return incident.alerts
        .filter((a) => a.status !== "RESOLVED")
        .map((a) => ({
          key: `now-${a.id}`,
          at: null,
          title: `${SERVICE_SHORT_LABELS[a.serviceType]}: ${a.status === "SENT" ? t("waiting for an operator to accept") : ALERT_STATUS_LABELS[a.status].toLowerCase()}`,
          tone: "pending" as const,
        }));
    default:
      return [];
  }
}
