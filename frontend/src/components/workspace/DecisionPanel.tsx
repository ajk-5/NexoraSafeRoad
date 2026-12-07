import { t } from "../../i18n/messages";
import { suggestionText } from "../../i18n/serverText";
import { useEffect, useState } from "react";

import { incidentTitle, reviewStage, type ReviewAction, type ReviewStage } from "../../domain/incidents";
import { formatTime, incidentReference, locationLabel, stationDistance } from "../../format";
import { SERVICE_LABELS } from "../../labels";
import { api, errorMessage, isConflict, isNetworkError } from "../../services/api";
import type { Incident, Operator, ServiceType, Station, StationChoice } from "../../types/api";
import { AlertProgress } from "../AlertProgress";
import { ConfirmDialog } from "../Dialog";
import { Icon } from "../Icon";
import { Notice } from "../ui";
import { ServiceSelector } from "./ServiceSelector";
import { ReviewClock } from "./ReviewClock";

type NearbyStations = Partial<Record<ServiceType, Station[]>>;

interface Props {
  incident: Incident;
  viewer: Pick<Operator, "status" | "currentIncidentId">;
  selected: ServiceType[];
  onSelect: (services: ServiceType[]) => void;
  nearby: NearbyStations | undefined;
  /** The station that responds for each selected service. */
  chosen: Partial<Record<ServiceType, Station>>;
  onChooseStation: (service: ServiceType, stationId: string) => void;
  /** After an action or a conflict: reload the incident and the queue. */
  onChanged: () => void;
}

interface Result {
  tone: "success" | "error";
  text: string;
}

/**
 * The operator's decision, one step at a time: confirm a real accident (or reject a false alarm),
 * then choose the services, then confirm sending the alert in a dialog. Only the actions
 * valid for the incident's state and this operator are shown, and success is only reported after
 * the backend confirmed it.
 */
export function DecisionPanel({ incident, viewer, selected, onSelect, nearby, chosen, onChooseStation, onChanged }: Props) {
  const [revising, setRevising] = useState(false);
  const stage: ReviewStage = revising ? { kind: "dispatch" } : reviewStage(incident);
  const [busy, setBusy] = useState<ReviewAction | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [dialog, setDialog] = useState<"dispatch" | "reject" | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [edits, setEdits] = useState<Incident["serviceReasons"]>({});

  // The incident left this operator's hands (decided, or the lock moved): close any open dialog.
  const editable = stage.kind === "verify" || stage.kind === "dispatch";
  useEffect(() => {
    if (!editable) setDialog(null);
  }, [editable]);

  const run = async (action: ReviewAction, call: () => Promise<unknown>, success: string) => {
    if (busy !== null) return; // never two submissions at once
    setBusy(action);
    setDialogError(null);
    setResult(null);
    try {
      await call();
      if (action === "dispatch" || action === "reject") setRevising(false);
      setDialog(null);
      setResult({ tone: "success", text: success });
      onChanged();
    } catch (failure) {
      const text = failureMessage(action, failure);
      if (isConflict(failure)) {
        setDialog(null); // someone else changed it: show the current state, not the dialog
        setResult({ tone: "error", text });
        onChanged();
      } else if (dialog !== null) {
        setDialogError(text);
      } else {
        setResult({ tone: "error", text });
      }
    } finally {
      setBusy(null);
    }
  };

  const services = selected.map((s) => SERVICE_LABELS[s]).join(", ");
  const stations = stationIds(selected, chosen);
  const reasons: Incident["serviceReasons"] = {};
  const displayReasons: Incident["serviceReasons"] = {};
  for (const service of selected) {
    const reason = edits[service] ?? incident.serviceReasons[service]
      ?? incident.suggestedServices.find((item) => item.service === service)?.reason ?? "";
    reasons[service] = reason;
    displayReasons[service] = edits[service] ?? suggestionText(reason);
  }
  const lockedServices = revising ? incident.alerts.filter((a) => a.status !== "SENT").map((a) => a.serviceType) : [];
  const missingReason = selected.some((service) => !lockedServices.includes(service) && !reasons[service]?.trim());
  const draftReasons = Object.fromEntries(Object.entries(reasons).filter(([, reason]) => reason.trim()));
  const confirm = () => run("confirm", () => api.confirm(incident.id), t("Confirmed as a real accident. Now choose who to alert."));
  const save = () => run("save", () => api.saveDraft(incident.id, selected, stations, draftReasons), t("Review saved at {0}.", formatTime(new Date().toISOString())));
  const dispatch = () => run("dispatch", () => revising
    ? api.reviseDispatch(incident.id, selected, stations, draftReasons)
    : api.sendAlert(incident.id, selected, stations, reasons), t("Alert sent to {0}.", services));
  const reject = () => run("reject", () => revising
    ? api.reviseDispatch(incident.id, [], {}, {})
    : api.decline(incident.id), revising ? t("Pending alerts withdrawn.") : t("Rejected as a false alarm. No service was alerted."));
  const reconsider = () => run("reconsider", () => api.reconsider(incident.id), t("Decision reopened for verification."));

  return (
    <section className="card decision-card" aria-labelledby="decision-title">
      <div className="card-header">
        <h2 id="decision-title">
          <Icon name="shieldCheck" />
          {stage.kind === "decided" ? t("Outcome") : editable ? t("Your decision") : t("Decision")}
        </h2>
        <ReviewClock dueAt={incident.canEdit ? incident.reviewDueAt : null} />
      </div>
      <div className="card-body decision-body">
        {result && (
          result.tone === "error" ? <Notice tone="error" live="alert">{result.text}</Notice>
            : <p className={stage.kind === "decided" ? "visually-hidden" : "decision-feedback"} role="status" title={result.text}>{result.text}</p>
        )}

        {stage.kind === "verify" && (
          <>
            <Steps current={1} />
            <p className="decision-prompt">{t("Watch the clip. Is this a real accident?")}</p>
            <div className="decision-actions verification-actions">
              <button type="button" className="btn btn-primary btn-lg btn-block" aria-label={busy === "confirm" ? t("Confirming accident") : t("Confirm accident")} onClick={() => void confirm()} disabled={busy !== null}>
                {busy === "confirm" ? <span className="spinner" aria-hidden="true" /> : <Icon name="check" />}
                {busy === "confirm" ? t("Confirming…") : t("Confirm")}
              </button>
              <button type="button" className="btn btn-danger-outline btn-lg btn-block" onClick={() => setDialog("reject")} disabled={busy !== null}>
                <Icon name="x" />
                {t("False alarm")}
              </button>
            </div>
          </>
        )}

        {stage.kind === "dispatch" && (
          <>
            <div className="decision-navigation">
              {revising ? <span className="assessment-chip">{t("Revising pending services")}</span> : <Steps current={2} />}
              <button type="button" className="btn btn-ghost btn-sm" disabled={busy !== null}
                onClick={() => {
                  if (revising) {
                    onSelect(incident.selectedServices);
                    setEdits({});
                    setRevising(false);
                  } else void reconsider();
                }}>
                <Icon name="chevronLeft" size="sm" />
                {revising ? t("Cancel changes") : t("Change decision")}
              </button>
            </div>
            <ServiceSelector
              suggested={incident.suggestedServices}
              selected={selected}
              reasons={displayReasons}
              onReason={(service, value) => setEdits((previous) => ({ ...previous, [service]: value }))}
              onChange={onSelect}
              nearby={nearby}
              chosen={chosen}
              onChooseStation={onChooseStation}
              disabled={busy !== null}
              locked={lockedServices}
            />
            <div className="decision-actions pinned">
              <button
                type="button"
                className="btn btn-primary btn-lg btn-block"
                onClick={() => setDialog("dispatch")}
                disabled={busy !== null || selected.length === 0 || missingReason}
                aria-describedby={selected.length === 0 ? "no-service-hint" : undefined}
              >
                <Icon name="send" />
                {revising ? t("Update alerts…") : t("Send alert…")}
              </button>
              {missingReason && <p className="field-hint">{t("Add a reason for each selected service.")}</p>}
              {selected.length === 0 && (
                <p className="field-hint" id="no-service-hint">
                  {t("Select at least one service, or reject the incident as a false alarm.")}
                </p>
              )}
              <div className="decision-secondary">
                {!revising && <button type="button" className="btn btn-secondary" onClick={() => void save()} disabled={busy !== null}>
                  {busy === "save" && <span className="spinner" aria-hidden="true" />}
                  {t("Save review")}
                </button>}
                {lockedServices.length === 0 && <button type="button" className="btn btn-danger-outline" onClick={() => setDialog("reject")} disabled={busy !== null}>
                  {t("False alarm")}
                </button>}
              </div>
            </div>
          </>
        )}

        {stage.kind === "waiting" && <WaitingNotice incident={incident} viewer={viewer} />}
        {stage.kind === "readOnly" && <ReadOnlyNotice stage={stage} />}
        {stage.kind === "decided" && <>
          <Outcome incident={incident} nearby={nearby} onChanged={incident.canRevise ? onChanged : undefined} />
          {incident.canRevise && <button type="button" className="btn btn-secondary btn-sm revise-button" disabled={busy !== null}
            onClick={() => incident.status === "DECLINED" ? void reconsider() : setRevising(true)}>
            <Icon name="replay" size="sm" />{incident.status === "DECLINED" ? t("Reopen decision") : t("Revise services")}
          </button>}
        </>}
      </div>

      {dialog === "dispatch" && (
        <ConfirmDialog
          title={revising ? t("Update the service alerts?") : t("Send the alert?")}
          icon="send"
          confirmLabel={revising ? t("Update alerts") : t("Send alert")}
          busyLabel={t("Sending…")}
          busy={busy === "dispatch"}
          error={dialogError}
          onConfirm={() => void dispatch()}
          onCancel={() => setDialog(null)}
        >
          <dl className="summary-list">
            <dt>Incident</dt>
            <dd>
              <span className="mono">{incident.reference}</span> · {incidentTitle(incident)}
            </dd>
            <dt>{t("Location")}</dt>
            <dd>{locationLabel(incident)}</dd>
            <dt>{t("Alert")}</dt>
            <dd>
              <ul>
                {selected.map((service) => {
                  const station = chosen[service];
                  return (
                    <li key={service}>
                      <strong>{SERVICE_LABELS[service]}</strong>
                      {station ? ` — ${station.name} (${stationDistance(station)})` : t(" — no station on record")}
                      <span className="cell-sub">{displayReasons[service]}</span>
                    </li>
                  );
                })}
              </ul>
            </dd>
          </dl>
          <p>{revising ? t("Pending alerts follow your updated selection. Accepted interventions keep their operator and progress.")
            : t("The selected services receive the alert in their console. You can later revise services awaiting acceptance.")}</p>
        </ConfirmDialog>
      )}

      {dialog === "reject" && (
        <ConfirmDialog
          title={t("Reject as a false alarm?")}
          icon="x"
          tone="danger"
          confirmLabel={t("Reject as false alarm")}
          busyLabel={t("Rejecting…")}
          busy={busy === "reject"}
          error={dialogError}
          onConfirm={() => void reject()}
          onCancel={() => setDialog(null)}
        >
          {revising ? <p>{t("Withdraw all pending service alerts for")} <strong>{incident.reference}</strong> {t("and mark this detection as a false alarm.")}</p> : <p>
            <strong className="mono">{incident.reference}</strong> {t("will be closed and")} <strong>{t("no service will be alerted")}</strong>{t(". This You can reopen the decision from its outcome.")}
          </p>}
          <p>{t("Its clip may later be used as a false-alarm example when the AI is retrained.")}</p>
        </ConfirmDialog>
      )}
    </section>
  );
}

function failureMessage(action: ReviewAction, failure: unknown): string {
  if (isNetworkError(failure)) {
    return action === "dispatch"
      ? t("Alert not confirmed — the server did not answer. Check the incident's status before trying again.")
      : t("Connection lost — the server did not confirm this action. Check the incident's status before trying again.");
  }
  if (isConflict(failure)) return t("{0} The latest state is shown.", errorMessage(failure));
  return errorMessage(failure);
}

const STEPS = [t("Verify the clip"), t("Choose services"), t("Send the alert")];

function Steps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol className="decision-steps" aria-label={t("Step {0} of {1}", current, STEPS.length)}>
      {STEPS.map((label, index) => {
        const n = index + 1;
        return (
          <li key={label} className={n < current ? "done" : n === current ? "current" : undefined} aria-current={n === current ? "step" : undefined}>
            <span className="step-number" aria-hidden="true">
              {n < current ? <Icon name="check" size="sm" /> : n}
            </span>
            {label}
          </li>
        );
      })}
    </ol>
  );
}

function WaitingNotice({ incident, viewer }: { incident: Incident; viewer: Props["viewer"] }) {
  let extra = "";
  if (viewer.status === "PAUSED") extra = t(" You are paused: resume to receive incidents.");
  else if (viewer.currentIncidentId !== null && viewer.currentIncidentId !== incident.id) {
    extra = t(" You will receive new incidents after you finish {0}.", incidentReference(viewer.currentIncidentId));
  }
  return (
    <Notice tone="info" title={t("Waiting for an available operator")}>
      {t("It is assigned automatically to the next available operator, most severe first.")}{extra}
    </Notice>
  );
}

function ReadOnlyNotice({ stage }: { stage: Extract<ReviewStage, { kind: "readOnly" }> }) {
  return (
    <div className="lock-notice">
      <Icon name="lock" />
      <div>
        <div className="strong">{t("Currently handled by")} {stage.by ?? t("another operator")}</div>
        <p className="small muted">{t("You can view this incident, but only the operator it is assigned to can decide. Nothing you do here changes it.")}</p>
      </div>
    </div>
  );
}

function Outcome({ incident, nearby, onChanged }: { incident: Incident; nearby?: NearbyStations; onChanged?: () => void }) {
  const by = incident.assignedAdmin ? t(" by {0}", incident.assignedAdmin) : "";
  const at = incident.decidedAt ? t(" at {0}", formatTime(incident.decidedAt)) : "";
  if (incident.status === "DECLINED") {
    return (
      <div className="outcome">
        <div className="outcome-title">
          <Icon name="x" />
          {t("Rejected as a false alarm")}{by}
          {at}
        </div>
        <p className="small muted">{t("No service was alerted.")}</p>
      </div>
    );
  }
  return (
    <div className="outcome">
      <div className="outcome-title dispatch-sent">
        <Icon name="send" />
        {t("Alert sent")}{by}
        {at}
      </div>
      {incident.status === "RESOLVED" && <span className="assessment-chip confirmed-chip">{t("All services resolved")}</span>}
      <AlertProgress alerts={incident.alerts} nearby={nearby} onChanged={onChanged} />
    </div>
  );
}

/** The station picked for each selected service, by id, as the backend expects. */
function stationIds(services: ServiceType[], chosen: Partial<Record<ServiceType, Station>>): StationChoice {
  const ids: StationChoice = {};
  for (const service of services) {
    const station = chosen[service];
    if (station) ids[service] = station.id;
  }
  return ids;
}
