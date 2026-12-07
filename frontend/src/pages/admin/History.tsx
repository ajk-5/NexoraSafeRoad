import { t } from "../../i18n/messages";
import { useMemo, useState } from "react";
import { Link } from "react-router";

import { AlertStatusBadge, SeverityBadge } from "../../components/Badges";
import { Icon } from "../../components/Icon";
import { IncidentTable } from "../../components/IncidentTable";
import { Card, DataView, EmptyState, PageHeader, Pagination, SegmentedControl, Tabs } from "../../components/ui";
import { IncidentWorkspace } from "../../components/workspace/IncidentWorkspace";
import { isOpen, matchesSearch } from "../../domain/incidents";
import { formatDateTime, localDay, locationLabel } from "../../format";
import { SERVICE_LABELS, SEVERITIES, SEVERITY_LABELS } from "../../labels";
import { useIdParam, workspacePath } from "../../paths";
import { api } from "../../services/api";
import { useOperator } from "../../services/auth";
import { useLive } from "../../services/live";
import { usePolling } from "../../services/usePolling";
import type { Incident, Severity } from "../../types/api";

type Scope = "closed" | "resolved" | "rejected" | "open" | "all";

const SCOPES: Record<Scope, { label: string; keep: (i: Incident) => boolean }> = {
  closed: { label: t("Completed"), keep: (i) => !isOpen(i) },
  resolved: { label: t("Resolved"), keep: (i) => i.status === "RESOLVED" },
  rejected: { label: t("Rejected / False alarm"), keep: (i) => i.status === "DECLINED" },
  open: { label: t("Open"), keep: isOpen },
  all: { label: t("All"), keep: () => true },
};

type Tab = "history" | "dispatches";

/** Unified History & Incidents log: completed incidents, active log and alerts sent to services. */
export function AdminHistory() {
  const [tab, setTab] = useState<Tab>("history");
  return (
    <Tabs
      idBase="history"
      label={t("History")}
      value={tab}
      onChange={setTab}
      tabs={[
        { key: "history", label: t("History"), icon: "clock" },
        { key: "dispatches", label: t("Alerts sent"), icon: "send" },
      ]}
    >
      {tab === "history" ? <HistoryTab /> : <DispatchesTab />}
    </Tabs>
  );
}

function HistoryTab() {
  const operator = useOperator();
  const { incidents } = useLive();
  // Operators handle live open incidents on their Dashboard, so History opens on Completed by default;
  // Super admins have no Dashboard queue, so they see All by default.
  const defaultScope: Scope = operator.role === "SUPERADMIN" ? "all" : "closed";
  const [scope, setScope] = useState<Scope>(defaultScope);
  const [severity, setSeverity] = useState<Severity | "">("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [query, setQuery] = useState("");

  const allIncidents = useMemo(() => incidents.data ?? [], [incidents.data]);
  const count = (key: Scope) => allIncidents.filter(SCOPES[key].keep).length;
  const shown = useMemo(
    () =>
      allIncidents
        .filter((i) => {
          const day = localDay(i.detectedAt);
          return (
            SCOPES[scope].keep(i) &&
            (severity === "" || i.severity === severity) &&
            (from === "" || day >= from) &&
            (to === "" || day <= to) &&
            matchesSearch(i, query)
          );
        })
        .sort((a, b) => Date.parse(b.detectedAt) - Date.parse(a.detectedAt)),
    [allIncidents, scope, severity, from, to, query],
  );
  const filtered = scope !== defaultScope || severity !== "" || from !== "" || to !== "" || query !== "";

  return (
    <div className="stack">
      <PageHeader description={t("Resolved incidents and false alarms, with who decided and how long it took.")} />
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
          label={t("Status")}
          segments={(Object.keys(SCOPES) as Scope[]).map((key) => ({ key, label: SCOPES[key].label, count: count(key) }))}
          value={scope}
          onChange={setScope}
        />
        <select className="select inline-select" value={severity} onChange={(e) => setSeverity(e.target.value as Severity | "")} aria-label={t("Severity")}>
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
              setScope(defaultScope);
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
        <DataView data={incidents.data} error={incidents.error} onRetry={incidents.reload}>
          {(all) =>
            shown.length === 0 ? (
              <EmptyState icon="clock" title={count("closed") === 0 && scope === "closed" ? t("No completed incident yet") : t("No incident matches")}>
                {count("closed") === 0 && scope === "closed"
                  ? t("Incidents appear here once they are resolved or rejected.")
                  : t("Try other filters.")}
              </EmptyState>
            ) : (
              <>
                <IncidentTable
                  incidents={shown}
                  columns={["incident", "detected", "location", "severity", "status", "handler", "decisionTime", "closed"]}
                  linkFor={(i) => (operator.role === "ADMIN" && !isOpen(i) ? `/admin/history/${i.id}` : workspacePath(operator.role, i.id))}
                  caption={t("Completed incidents")}
                />
                {all.length >= 100 && <p className="table-note">{t("Based on the 100 most recent incidents (the server's limit).")}</p>}
              </>
            )
          }
        </DataView>
      </Card>
    </div>
  );
}

const PAGE = 20;

function DispatchesTab() {
  const operator = useOperator();
  const alerts = usePolling(() => api.alerts(), []);
  const [page, setPage] = useState(0);
  return (
    <div className="stack">
      <PageHeader description={t("Every alert sent to a service, newest first, with where each intervention stands.")} />
      <Card flush>
        <DataView data={alerts.data} error={alerts.error} onRetry={alerts.reload}>
          {(list) =>
            list.length === 0 ? (
              <EmptyState icon="send" title={t("No alert sent yet")}>
                {t("Alerts appear here once an operator sends one.")}
              </EmptyState>
            ) : (
              <>
                <div className="table-wrap">
                  <table className="table">
                    <caption className="visually-hidden">{t("Alerts sent")}</caption>
                    <thead>
                      <tr>
                        <th scope="col">Incident</th>
                        <th scope="col">Service</th>
                        <th scope="col">{t("Station")}</th>
                        <th scope="col">{t("Status")}</th>
                        <th scope="col">{t("Severity")}</th>
                        <th scope="col">{t("Location")}</th>
                        <th scope="col">{t("Accepted by")}</th>
                        <th scope="col">{t("Sent")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.slice(page * PAGE, page * PAGE + PAGE).map((alert) => (
                        <tr key={alert.id}>
                          <td>
                            <Link
                              to={operator.role === "ADMIN" && alert.status === "RESOLVED" ? `/admin/history/${alert.incidentId}` : workspacePath(operator.role, alert.incidentId)}
                              className="row-link mono"
                            >
                              {alert.incidentReference}
                            </Link>
                          </td>
                          <td>{SERVICE_LABELS[alert.serviceType]}</td>
                          <td>{alert.station?.name ?? <span className="subtle">—</span>}</td>
                          <td>
                            <AlertStatusBadge status={alert.status} />
                          </td>
                          <td>
                            <SeverityBadge severity={alert.severity} />
                          </td>
                          <td>{locationLabel(alert)}</td>
                          <td>{alert.assignedOperator ?? <span className="subtle">{t("Not accepted yet")}</span>}</td>
                          <td className="nowrap">{formatDateTime(alert.sentAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination page={page} pageCount={Math.ceil(list.length / PAGE)} total={list.length} pageSize={PAGE} onPage={setPage} />
              </>
            )
          }
        </DataView>
      </Card>
    </div>
  );
}

/** Historical view of one completed incident, kept out of the live operator dashboard. */
export function AdminHistoryDetail() {
  const id = useIdParam();
  if (id === null) {
    return (
      <EmptyState icon="alert" title={t("Invalid incident address")} action={<Link to="/admin/history" className="btn btn-secondary">{t("Back to history")}</Link>}>
        {t("The incident number in this address is not valid.")}
      </EmptyState>
    );
  }
  return (
    <div className="workspace-container">
      <IncidentWorkspace key={id} id={id} backTo="/admin/history" backLabel={t("Back to history")} />
    </div>
  );
}
