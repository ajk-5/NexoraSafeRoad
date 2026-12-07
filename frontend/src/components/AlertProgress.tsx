import { t } from "../i18n/messages";
import { suggestionText } from "../i18n/serverText";
import { formatTime, stationDistance } from "../format";
import { ALERT_FLOW, ALERT_STATUS_LABELS, SERVICE_SHORT_LABELS } from "../labels";
import type { IncidentAlert, ServiceType, Station } from "../types/api";
import { AlertStatusBadge } from "./Badges";
import { AlertFollowUp } from "./AlertFollowUp";

/** Where each alerted service is in its intervention: Sent → Accepted → En route → On scene → Resolved. */
export function AlertProgress({
  alerts,
  nearby,
  onChanged,
}: {
  alerts: IncidentAlert[];
  nearby?: Partial<Record<ServiceType, Station[]>>;
  onChanged?: () => void;
}) {
  if (alerts.length === 0) return null;
  return (
    <ul className="alert-progress">
      {alerts.map((alert) => {
        const reached = ALERT_FLOW.indexOf(alert.status);
        const reason = alert.dispatchReason && suggestionText(alert.dispatchReason);
        return (
          <li key={alert.id}>
            <div className="progress-head">
              <div className="progress-service">
                <strong>{SERVICE_SHORT_LABELS[alert.serviceType]}</strong>
                <AlertStatusBadge status={alert.status} />
              </div>
              <span className="progress-handler" title={t("Sent {0}{1}", formatTime(alert.sentAt), alert.acceptedAt ? t(" · accepted {0}", formatTime(alert.acceptedAt)) : "")}>
                {alert.assignedOperator ?? (alert.offeredTo ? t("Offered to {0}", alert.offeredTo) : t("Waiting for response"))}
              </span>
              {alert.station && (
                <span className="progress-station" title={`${alert.station.name} · ${stationDistance(alert.station)}${alert.station.address ? ` · ${alert.station.address}` : ""}`}>
                  {alert.station.name} · {stationDistance(alert.station)}
                </span>
              )}
              {reason && <span className="progress-reason assessment-chip">{reason}</span>}
            </div>
            <ol className="steps" aria-label={`${SERVICE_SHORT_LABELS[alert.serviceType]}: ${ALERT_STATUS_LABELS[alert.status]}`}>
              {ALERT_FLOW.map((step, index) => (
                <li key={step} title={step === "SENT" ? t("Sent") : ALERT_STATUS_LABELS[step]}
                  aria-current={index === reached ? "step" : undefined}
                  className={index < reached ? "done" : index === reached ? "current" : undefined}>
                  {step === "SENT" ? t("Sent") : ALERT_STATUS_LABELS[step]}
                </li>
              ))}
            </ol>
            {alert.status === "SENT" && onChanged && (
              <AlertFollowUp alert={alert} stations={nearby?.[alert.serviceType]} onChanged={onChanged} />
            )}
          </li>
        );
      })}
    </ul>
  );
}
