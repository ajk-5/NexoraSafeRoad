import { t } from "../../i18n/messages";
import { incidentTitle } from "../../domain/incidents";
import { elapsed, formatFullDateTime, formatTime, locationLabel } from "../../format";
import { useNow } from "../../services/useNow";
import type { Incident } from "../../types/api";
import { IncidentStatusBadge, SeverityBadge } from "../Badges";
import { Icon } from "../Icon";

interface Props {
  incident: Incident;
  /** Who is responsible, as shown to this viewer, e.g. "You" or "Admin 2". */
  handledBy: string | null;
  headingId: string;
}

/** The first thing read in the workspace: what, how serious, where, when, and who has it. */
export function IncidentSummary({ incident, handledBy, headingId }: Props) {
  const now = useNow(15_000);
  return (
    <header className="ws-summary">
      <div className="ws-summary-heading">
        <h2 className="ws-title" id={headingId}>{incidentTitle(incident)}</h2>
        <div className="ws-badges">
          <SeverityBadge severity={incident.severity} />
          <IncidentStatusBadge status={incident.status} />
        </div>
      </div>
      <dl className="ws-meta">
        <div>
          <dt className="visually-hidden">Incident</dt>
          <dd className="mono">{incident.reference}</dd>
        </div>
        <div>
          <dt className="visually-hidden">{t("Location")}</dt>
          <dd><Icon name="pin" size="sm" />{locationLabel(incident)}</dd>
        </div>
        <div>
          <dt className="visually-hidden">{t("Detected")}</dt>
          <dd>
            <Icon name="clock" size="sm" />
            <time dateTime={incident.detectedAt} title={t("{0} · {1} ago", formatFullDateTime(incident.detectedAt), elapsed(incident.detectedAt, now))}>
              {formatTime(incident.detectedAt)}
            </time>
          </dd>
        </div>
        <div>
          <dt className="visually-hidden">{t("Handled by")}</dt>
          <dd><Icon name="user" size="sm" />{handledBy ?? <span className="muted">{t("Unassigned")}</span>}</dd>
        </div>
      </dl>
    </header>
  );
}
