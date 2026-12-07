import { t } from "../../i18n/messages";
import { suggestionText } from "../../i18n/serverText";
import { useState } from "react";

import { formatTime, incidentReference, stationDistance } from "../../format";
import { ALERT_FLOW, ALERT_STATUS_LABELS, NEXT_STEP, SERVICE_LABELS } from "../../labels";
import { api, errorMessage, isConflict, isNetworkError } from "../../services/api";
import type { Alert, AlertAcceptance, AlertUpdate, Operator } from "../../types/api";
import { ConfirmDialog } from "../Dialog";
import { Icon } from "../Icon";
import { Notice } from "../ui";

interface Props {
  /** This service's alert for the incident; null if the service was not alerted. */
  alert: Alert | null;
  operator: Pick<Operator, "role" | "status">;
  incidentId: number;
  /** After an action or a conflict: reload the alert, the operator and the queue. */
  onChanged: () => void;
}

/** A service operator's side of an incident: accept the alert, then report progress until resolved. */
export function InterventionPanel({ alert, operator, incidentId, onChanged }: Props) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [confirmResolve, setConfirmResolve] = useState(false);
  const [confirmPass, setConfirmPass] = useState(false);
  const [response, setResponse] = useState<AlertAcceptance>("ACCEPTED");

  if (alert === null) {
    return (
      <section className="card decision-card">
        <div className="card-body">
          <Notice tone="info">{t("Your service was not alerted for this incident.")}</Notice>
        </div>
      </section>
    );
  }

  const next = alert.canUpdate ? NEXT_STEP[alert.status] : undefined;
  const reached = ALERT_FLOW.indexOf(alert.status);

  const run = async (call: () => Promise<unknown>, success: string) => {
    if (busy) return;
    setBusy(true);
    setResult(null);
    try {
      await call();
      setConfirmResolve(false);
      setConfirmPass(false);
      setResult({ tone: "success", text: success });
      onChanged();
    } catch (failure) {
      setConfirmResolve(false);
      setConfirmPass(false);
      const text = isNetworkError(failure)
        ? t("Connection lost — the server did not confirm this. Check the status before trying again.")
        : errorMessage(failure);
      setResult({ tone: "error", text });
      if (isConflict(failure)) onChanged();
    } finally {
      setBusy(false);
    }
  };

  const accept = () => run(() => api.acceptAlert(alert.id, response), t("Intervention accepted · {0}.", ALERT_STATUS_LABELS[response]));
  const advance = (status: AlertUpdate) => run(() => api.updateAlert(alert.id, status), t("Status updated: {0}.", ALERT_STATUS_LABELS[status]));

  // Why Accept is not possible right now, if it is not.
  const blocked =
    operator.status === "PAUSED"
      ? t("You are paused. Resume to accept new alerts.")
      : operator.status === "OFFLINE" ? t("Reconnect to accept an alert.")
      : operator.role !== "POLICE" && operator.status === "BUSY"
        ? t("Finish your current intervention before accepting another.")
        : null;
  const takenByOther = reached > 0 && alert.status !== "RESOLVED" && !alert.canUpdate;

  return (
    <section className="card decision-card" aria-labelledby="intervention-title">
      <div className="card-header">
        <h2 id="intervention-title">
          <Icon name="siren" />
          {SERVICE_LABELS[alert.serviceType]} intervention
        </h2>
      </div>
      <div className="card-body decision-body">
        {result && (
          <Notice tone={result.tone} live={result.tone === "error" ? "alert" : "status"}>
            {result.text}
          </Notice>
        )}

        <ol className="intervention-steps" aria-label={t("Status: {0}", ALERT_STATUS_LABELS[alert.status])}>
          {ALERT_FLOW.map((step, index) => (
            <li key={step} className={index < reached ? "done" : index === reached ? "current" : undefined} aria-current={index === reached ? "step" : undefined}>
              <span className="step-number" aria-hidden="true">
                {index < reached ? <Icon name="check" size="sm" /> : index + 1}
              </span>
              {step === "SENT" ? t("Alert received") : ALERT_STATUS_LABELS[step]}
            </li>
          ))}
        </ol>

        {alert.station && (
          <div className="responding-station">
            <span className="visually-hidden">{t("Responding station")}</span>
            <strong>{alert.station.name}</strong>
            <span className="small muted">
              {alert.station.address ? `${alert.station.address} · ` : ""}
              {stationDistance(alert.station)} {t("from the incident (rough estimate)")}
            </span>
          </div>
        )}

        {alert.dispatchReason && <p className="dispatch-note"><strong>{t("Dispatch reason")}</strong>{suggestionText(alert.dispatchReason)}</p>}
        {alert.canAccept && (
          <div className="decision-actions">
            <fieldset className="response-options" disabled={busy || blocked !== null}>
              <legend>{t("Your response")}</legend>
              {(["ACCEPTED", "EN_ROUTE", "ON_SCENE"] as const).map((status) => (
                <label key={status}>
                  <input type="radio" name={t("response")} checked={response === status} onChange={() => setResponse(status)} />
                  {status === "ACCEPTED" ? t("Acknowledge") : ALERT_STATUS_LABELS[status]}
                </label>
              ))}
            </fieldset>
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => void accept()} disabled={busy || blocked !== null} aria-describedby={blocked ? "accept-blocked" : undefined}>
              {busy ? <span className="spinner" aria-hidden="true" /> : <Icon name="check" />}
              {busy ? t("Accepting…") : t("Accept this alert")}
            </button>
            {blocked && (
              <p className="field-hint" id="accept-blocked">
                {blocked}
              </p>
            )}
          </div>
        )}

        {alert.status === "SENT" && alert.offeredTo && !alert.canAccept && (
          <Notice tone="info">{t("Offered to")} {alert.offeredTo}.</Notice>
        )}
        {alert.canPass && <button type="button" className="btn btn-secondary btn-sm" disabled={busy}
          onClick={() => setConfirmPass(true)}>
          <Icon name="users" size="sm" />{t("Pass to another operator")}
        </button>}
        {next && (
          <div className="decision-actions">
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => void advance(next.status)} disabled={busy}>
              {busy && <span className="spinner" aria-hidden="true" />}
              {next.label}
            </button>
            {next.status !== "RESOLVED" && (
              <div className="decision-secondary">
                <button type="button" className="btn btn-secondary" onClick={() => setConfirmResolve(true)} disabled={busy}>
                  {t("Mark resolved now")}
                </button>
              </div>
            )}
          </div>
        )}

        {takenByOther && (
          <div className="lock-notice">
            <Icon name="lock" />
            <div>
              <div className="strong">{t("Accepted by")} {alert.assignedOperator ?? t("another operator")}</div>
              <p className="small muted">{t("Only they can update this intervention.")}</p>
            </div>
          </div>
        )}

        {alert.status === "RESOLVED" && alert.resolvedAt && (
          <Notice tone="success">{t("Resolved at")} {formatTime(alert.resolvedAt)}.</Notice>
        )}
      </div>

      {confirmResolve && (
        <ConfirmDialog
          title={t("Mark the intervention resolved?")}
          icon="check"
          confirmLabel={t("Mark resolved")}
          busyLabel={t("Saving…")}
          busy={busy}
          onConfirm={() => void advance("RESOLVED")}
          onCancel={() => setConfirmResolve(false)}
        >
          <p>
            {t("This skips the remaining steps and ends your intervention on")} <strong className="mono">{incidentReference(incidentId)}</strong>{t(". It cannot be reopened.")}
          </p>
        </ConfirmDialog>
      )}
      {confirmPass && <ConfirmDialog title={t("Pass this alert to another operator?")} icon="users"
        confirmLabel={t("Pass alert")} busyLabel={t("Passing…")} busy={busy} onCancel={() => setConfirmPass(false)}
        onConfirm={() => void run(() => api.passAlert(alert.id),
          t("Alert passed on. The next available service operator receives the offer, or it remains in the service queue."))}>
        <p>{t("The alert stays open for your service. Your acceptance is recorded only if you choose to accept it.")}</p>
      </ConfirmDialog>}
    </section>
  );
}
