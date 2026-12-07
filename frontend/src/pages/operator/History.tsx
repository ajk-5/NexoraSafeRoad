import { t } from "../../i18n/messages";
import { useMemo, useState } from "react";
import { Link } from "react-router";

import { AlertStatusBadge, SeverityBadge } from "../../components/Badges";
import { Icon } from "../../components/Icon";
import { Card, DataView, EmptyState, PageHeader, SegmentedControl } from "../../components/ui";
import { OperatorWorkspace } from "../../components/workspace/OperatorWorkspace";
import { isOpenAlert } from "../../domain/alerts";
import { alertDescription, formatDateTime, localDay, locationLabel } from "../../format";
import { SERVICE_LABELS, serviceOf, SEVERITIES, SEVERITY_LABELS } from "../../labels";
import { useIdParam, workspacePath } from "../../paths";
import { useOperator } from "../../services/auth";
import { useLive } from "../../services/live";
import type { Alert, Severity } from "../../types/api";

type Scope = "resolved" | "open" | "all";

const SCOPES: Record<Scope, { label: string; keep: (a: Alert) => boolean }> = {
  resolved: { label: t("Resolved"), keep: (a) => a.status === "RESOLVED" },
  open: { label: t("Open"), keep: isOpenAlert },
  all: { label: t("All"), keep: () => true },
};

function matchesAlertSearch(alert: Alert, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (q === "") return true;
  return [alert.incidentReference, alert.location ?? "", alert.cameraId ?? "", alert.assignedOperator ?? "", alert.station?.name ?? ""]
    .join(" ")
    .toLowerCase()
    .includes(q);
}

/** Unified History log for this emergency service, defaulting to resolved interventions. */
export function OperatorHistory() {
  const operator = useOperator();
  const { alerts } = useLive();
  const [scope, setScope] = useState<Scope>("resolved");
  const [severity, setSeverity] = useState<Severity | "">("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [query, setQuery] = useState("");
  const ownService = serviceOf(operator.role);
  const service = ownService ? SERVICE_LABELS[ownService] : t("your service");

  const allAlerts = useMemo(() => alerts.data ?? [], [alerts.data]);
  const count = (key: Scope) => allAlerts.filter(SCOPES[key].keep).length;
  const shown = useMemo(
    () =>
      allAlerts
        .filter((a) => {
          const day = localDay(a.resolvedAt ?? a.sentAt);
          return (
            SCOPES[scope].keep(a) &&
            (severity === "" || a.severity === severity) &&
            (from === "" || day >= from) &&
            (to === "" || day <= to) &&
            matchesAlertSearch(a, query)
          );
        })
        .sort((a, b) => Date.parse(b.resolvedAt ?? b.sentAt) - Date.parse(a.resolvedAt ?? a.sentAt)),
    [allAlerts, scope, severity, from, to, query],
  );
  const filtered = scope !== "resolved" || severity !== "" || from !== "" || to !== "" || query !== "";

  return (
    <>
      <PageHeader description={t("Resolved interventions for {0}, kept apart from your live dashboard.", service)} />
      <div className="toolbar">
        <label className="input-with-icon grow">
          <span className="visually-hidden">{t("Search history")}</span>
          <Icon name="search" size="sm" />
          <input
            className="input"
            type="search"
            placeholder={t("Search by ID, location, camera or operator")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <SegmentedControl
          label={t("Show")}
          segments={(Object.keys(SCOPES) as Scope[]).map((key) => ({ key, label: SCOPES[key].label, count: count(key) }))}
          value={scope}
          onChange={setScope}
        />
        <select
          className="select inline-select"
          value={severity}
          onChange={(e) => setSeverity(e.target.value as Severity | "")}
          aria-label={t("Severity")}
        >
          <option value="">{t("All severities")}</option>
          {SEVERITIES.map((s) => (
            <option key={s} value={s}>
              {SEVERITY_LABELS[s]} {t("severity")}
            </option>
          ))}
        </select>
        <label className="date-field">
          <span>{t("From")}</span>
          <input className="input" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="date-field">
          <span>{t("To")}</span>
          <input className="input" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        </label>
        {filtered && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setScope("resolved");
              setSeverity("");
              setFrom("");
              setTo("");
              setQuery("");
            }}
          >
            {t("Clear filters")}
          </button>
        )}
      </div>
      <Card flush>
        <DataView data={alerts.data} error={alerts.error} onRetry={alerts.reload}>
          {() =>
            shown.length === 0 ? (
              <EmptyState icon="clock" title={count("resolved") === 0 && scope === "resolved" ? t("No resolved intervention yet") : t("No incident matches")}>
                {count("resolved") === 0 && scope === "resolved"
                  ? t("Interventions you mark resolved move here from your dashboard.")
                  : t("Try other filters.")}
              </EmptyState>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <caption className="visually-hidden">{t("Completed interventions")}</caption>
                  <thead>
                    <tr>
                      <th scope="col">Incident</th>
                      <th scope="col">{t("Location")}</th>
                      <th scope="col">{t("Severity")}</th>
                      <th scope="col">{t("Status")}</th>
                      <th scope="col">{t("Accepted by")}</th>
                      <th scope="col">{t("Sent")}</th>
                      <th scope="col">{t("Resolved")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((alert) => (
                      <tr key={alert.id}>
                        <td>
                          <Link
                            to={alert.status === "RESOLVED" ? `/operator/history/${alert.incidentId}` : workspacePath(operator.role, alert.incidentId)}
                            className="row-link"
                          >
                            <span className="mono strong">{alert.incidentReference}</span>
                            <span className="cell-sub">{alertDescription(alert)}</span>
                          </Link>
                        </td>
                        <td>{locationLabel(alert)}</td>
                        <td>
                          <SeverityBadge severity={alert.severity} />
                        </td>
                        <td>
                          <AlertStatusBadge status={alert.status} />
                        </td>
                        <td>{alert.assignedOperator ?? <span className="subtle">—</span>}</td>
                        <td className="nowrap">{formatDateTime(alert.sentAt)}</td>
                        <td className="nowrap">{alert.resolvedAt ? formatDateTime(alert.resolvedAt) : <span className="subtle">—</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          }
        </DataView>
      </Card>
    </>
  );
}

/** Read-only view of one resolved service intervention from History. */
export function OperatorHistoryDetail() {
  const id = useIdParam();
  if (id === null) {
    return (
      <EmptyState icon="alert" title={t("Invalid incident address")} action={<Link to="/operator/history" className="btn btn-secondary">{t("Back to history")}</Link>}>
        {t("The incident number in this address is not valid.")}
      </EmptyState>
    );
  }
  return (
    <div className="workspace-container">
      <OperatorWorkspace key={id} id={id} backTo="/operator/history" backLabel={t("Back to history")} />
    </div>
  );
}
