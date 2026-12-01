import { t } from "../../i18n/messages";
import { suggestionText } from "../../i18n/serverText";
import { aiPrediction, injuryFlagReason, isConfirmed, severityExplanation } from "../../domain/incidents";
import { formatTime, percent } from "../../format";
import { SERVICE_SHORT_LABELS } from "../../labels";
import type { Incident } from "../../types/api";
import { AiTag } from "../Badges";
import { Icon } from "../Icon";
import { IconTip } from "../IconTip";
import { Card, Disclosure } from "../ui";

/**
 * What the AI predicted, kept apart from what a person verified and from what nobody knows yet.
 * Nothing here is invented: unknown facts say "Unknown".
 */
export function AIInsights({ incident }: { incident: Incident }) {
  const injuryReason = injuryFlagReason(incident);
  const confirmed = incident.status !== "DECLINED" && isConfirmed(incident);
  const verdict = incident.status === "DECLINED" ? t("False alarm") : confirmed ? t("Confirmed") : t("Awaiting review");

  return (
    <Card title={t("AI recommendation")} icon="sparkles" actions={<span title={t("Detector confidence score")}><AiTag>{t("{0} confidence", percent(incident.confidence))}</AiTag></span>} className="ai-card">
      <div className="observations" aria-label={t("What the AI saw")}>
        <IconTip icon="car" label={t("{0} vehicles detected", incident.vehicles)} text={t("Vehicles visible in the camera frame")} value={String(incident.vehicles)} />
        <IconTip icon="person" label={t("{0} people detected", incident.people)} text={t("People visible in the camera frame")} value={String(incident.people)} />
        <IconTip icon="flame" label={t("Fire assessment")} text={incident.fire ? t("The model detected a vehicle fire.") : t("The model detected no fire in the frame.")} value={incident.fire ? t("Fire") : t("No fire")} />
        <IconTip icon="alert" label={t("Rollover assessment")} text={incident.overturned ? t("The model detected an overturned vehicle.") : t("The model detected no overturned vehicle.")} value={incident.overturned ? t("Rollover") : t("No rollover")} />
        {injuryReason && <span className="assessment-chip injury-chip" title={injuryReason}>{t("Possible injuries")}</span>}
        <span className={`assessment-chip${confirmed ? " confirmed-chip" : ""}`}>
          <Icon name={incident.status === "DECLINED" ? "x" : confirmed ? "check" : "clock"} size="sm" />
          {verdict}
        </span>
      </div>

      {!confirmed && incident.alerts.length === 0 && incident.suggestedServices.length > 0 && (
        <div className="ai-services">
          <span className="small muted">{t("Suggested")}</span>
          <ul className="chips">
            {incident.suggestedServices.map((s) => (
              <li key={s.service} className="chip" title={suggestionText(s.reason)}>
                {SERVICE_SHORT_LABELS[s.service]}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

/** Detailed evidence and explanations stay below the operational workspace. */
export function AIInsightsDetails({ incident }: { incident: Incident }) {
  const injuryReason = injuryFlagReason(incident);
  const severityRule = severityExplanation(incident);
  return (
      <Disclosure summary={t("AI assessment details")} icon="sparkles">
        <p><strong>{t("AI prediction")}</strong> · {aiPrediction(incident)}</p>
        <p><HumanVerdict incident={incident} /></p>
        <p>{t("Injuries and blocked lanes are unverified on scene.")} {injuryReason && t("Possible injuries were flagged because {0}", injuryReason.toLowerCase())}</p>
        <p>
          {t("The video detector reported an accident after seeing it in several consecutive frames. It then counted the vehicles and people in the picture and looked for fire and overturned vehicles.")}
        </p>
        <p>
          <strong>{t("Severity")}</strong> {t("comes from fixed rules on those counts, not from a separate model: High with fire, an overturned vehicle, 2 or more people or 3 or more vehicles; Medium with 2 vehicles or 1 person; Low otherwise.")}
          {severityRule && ` ${severityRule}`}
        </p>
        <p>
          <strong>{t("Model confidence")}</strong> ({percent(incident.confidence)}{t(") is the detector's score for what it saw in the frames. It is not the probability that an accident really happened — always check the clip.")}
        </p>
        {incident.suggestedServices.length > 0 && (
          <ul>
            {incident.suggestedServices.map((s) => (
              <li key={s.service}>
                <strong>{SERVICE_SHORT_LABELS[s.service]}</strong>: {suggestionText(s.reason)}
              </li>
            ))}
          </ul>
        )}
      </Disclosure>
  );
}

function HumanVerdict({ incident }: { incident: Incident }) {
  const by = incident.assignedAdmin ? t(" by {0}", incident.assignedAdmin) : "";
  if (incident.status === "DECLINED") {
    return (
      <span className="verdict rejected">
        <Icon name="x" size="sm" />
        {t("Rejected as a false alarm")}{by}
        {incident.decidedAt && t(" at {0}", formatTime(incident.decidedAt))}
      </span>
    );
  }
  const confirmedAt = incident.confirmedAt ?? (incident.alerts.length > 0 ? incident.decidedAt : null);
  if (confirmedAt !== null) {
    return (
      <span className="verdict confirmed">
        <Icon name="check" size="sm" />
        {t("Confirmed as a real accident")}{by} {t("at")} {formatTime(confirmedAt)}
      </span>
    );
  }
  return <span className="verdict pending">{t("Not verified yet — this is only the AI's suspicion.")}</span>;
}
