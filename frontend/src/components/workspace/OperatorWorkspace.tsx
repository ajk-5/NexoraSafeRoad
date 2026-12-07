import { t } from "../../i18n/messages";
import { Link } from "react-router";

import { homePath } from "../../paths";
import { SERVICE_SHORT_LABELS } from "../../labels";
import { api } from "../../services/api";
import { useAuth, useOperator } from "../../services/auth";
import { useLive } from "../../services/live";
import { usePolling } from "../../services/usePolling";
import type { Alert, Incident } from "../../types/api";
import { AlertProgress } from "../AlertProgress";
import { AlertStatusBadge } from "../Badges";
import { Icon } from "../Icon";
import { Card, ErrorState, StaleNotice } from "../ui";
import { AIInsights, AIInsightsDetails } from "./AIInsights";
import { IncidentSummary } from "./IncidentSummary";
import { IncidentTimeline } from "./IncidentTimeline";
import { InterventionPanel } from "./InterventionPanel";
import { LocationPanel } from "./LocationPanel";
import { VideoEvidence } from "./VideoEvidencePlayer";
import { WorkspaceSkeleton } from "./WorkspaceSkeleton";

/** A service operator's view of one incident: the evidence, where to go, and their intervention. */
export function OperatorWorkspace({ id, backTo, backLabel = t("Back to alerts") }: { id: number; backTo?: string; backLabel?: string }) {
  const operator = useOperator();
  const { update } = useAuth();
  const live = useLive();
  // The incident, plus this service's alert with the accept/update permissions.
  const { data, error, reload } = usePolling(async (): Promise<{ incident: Incident; alert: Alert | null }> => {
    const incident = await api.incident(id);
    const ours = incident.alerts.find((a) => a.serviceType === operator.role);
    return { incident, alert: ours ? await api.alert(ours.id) : null };
  }, [id, operator.role]);

  if (data === undefined) {
    return error ? <ErrorState title={t("Could not load this incident")} message={error} onRetry={reload} /> : <WorkspaceSkeleton />;
  }
  const { incident, alert } = data;

  const refresh = () => {
    reload();
    live.alerts.reload();
    live.incidents.reload();
    void api.me().then(update, () => {}); // BUSY after accepting, free after resolving
  };

  // Once accepted, collapse the video into a compact "Review accident video" button and move the
  // intervention panel into its place, matching the operator workspace after confirmation.
  const interventionInMain = alert !== null && alert.status !== "SENT";
  const intervention = (
    <div className="ws-area-decision">
      <InterventionPanel alert={alert} operator={operator} incidentId={incident.id} onChanged={refresh} />
    </div>
  );

  return (
    <article className={`workspace service-workspace${interventionInMain ? " confirmed-workspace" : ""}`} aria-labelledby="ws-title">
      <Link to={backTo ?? homePath(operator.role)} className={`btn btn-ghost btn-sm ws-back${backTo ? " always" : ""}`}>
        <Icon name="chevronLeft" size="sm" />
        {backLabel}
      </Link>
      {error && <StaleNotice message={error} onRetry={reload} />}
      <div className="workspace-primary">
        <IncidentSummary
          incident={incident}
          handledBy={alert?.canUpdate ? t("You") : (alert?.assignedOperator ?? null)}
          headingId="ws-title"
        />
        <div className="workspace-grid">
          <div className="ws-col ws-col-main">
            <div className="ws-area-ai">
              <AIInsights incident={incident} />
            </div>
            {interventionInMain && intervention}
            <div className="ws-area-video">
              <VideoEvidence
                key={interventionInMain ? "review" : "verification"}
                reviewOnly={interventionInMain}
                url={incident.videoUrl ?? alert?.videoUrl ?? null}
                cameraId={incident.cameraId}
                detectedAt={incident.detectedAt}
              />
            </div>
            <div className="ws-area-progress">
              {incident.alerts.length > 1 && (
                <ul className="service-overview" aria-label={t("Service progress")}>
                  {incident.alerts.map((service) => (
                    <li key={service.id}>
                      <strong>{SERVICE_SHORT_LABELS[service.serviceType]}</strong>
                      <AlertStatusBadge status={service.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <div className="ws-col ws-col-side">
            {!interventionInMain && intervention}
            <div className="ws-area-location">
              <LocationPanel
                incident={incident}
                role={operator.role}
                stations={alert?.station ? [{ service: alert.serviceType, station: alert.station }] : []}
                stationsNote={t("Marker: your responding station.")}
              />
            </div>
          </div>
        </div>
      </div>
      <details className="workspace-details workspace-history">
        <summary><Icon name="clock" size="sm" />{t("History and assessment details")}</summary>
        {incident.alerts.length > 1 && (
          <Card title={t("All services on this incident")} icon="users">
            <AlertProgress alerts={incident.alerts} />
          </Card>
        )}
        <AIInsightsDetails incident={incident} />
        <IncidentTimeline incident={incident} />
      </details>
    </article>
  );
}
