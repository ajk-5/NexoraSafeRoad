import { t } from "../i18n/messages";
import { Card, DataView } from "../components/ui";
import { api } from "../services/api";
import { useOperator } from "../services/auth";
import { usePolling } from "../services/usePolling";

export function Impact() {
  const operator = useOperator();
  const statistics = usePolling(() => api.personalStatistics(), [operator.id], 15_000);
  const reviewer = operator.role === "ADMIN";
  return (
    <>
      <div className="page-heading">
        <h2>{t("Your impact")}</h2>
        <p className="muted">{t("Your recorded contribution to incident response.")}</p>
      </div>
      <DataView data={statistics.data} error={statistics.error} onRetry={statistics.reload}>
        {(stats) => <>
          <div className="impact-grid">
            <Card title={reviewer ? t("Incidents reviewed") : t("Alerts accepted")} icon="shieldCheck">
              <strong className="impact-number">{stats.handledCount}</strong>
              <p className="muted">{reviewer ? t("Decisions recorded under your account") : t("Interventions you accepted")}</p>
            </Card>
            <Card title={t("Your contribution")} icon="chart">
              <strong className="impact-number">{stats.contributionPercentage}%</strong>
              <meter className="impact-meter" min={0} max={100} value={stats.contributionPercentage}
                aria-label={t("Your contribution percentage")} />
              <p className="muted">{stats.handledCount} {t("of")} {stats.totalHandledCount} {t(stats.scope)}</p>
            </Card>
            <Card title={t("Within 90 seconds")} icon="clock">
              <strong className="impact-number">{stats.onTimePercentage === null ? "—" : `${stats.onTimePercentage}%`}</strong>
              <p className="muted">{t(reviewer ? "{0} of {1} timed reviews met the target." : "{0} of {1} timed responses met the target.", stats.onTimeCount, stats.timedCount)}</p>
            </Card>
            <Card title={reviewer ? t("Resolved incidents") : t("Completed interventions")} icon="check">
              <strong className="impact-number">{stats.completedCount}</strong>
              <p className="muted">{reviewer ? t("Reviewed by you and resolved by every selected service") : t("Marked resolved by you")}</p>
            </Card>
          </div>
          <p className="small muted">{t("Review timing starts when an incident is assigned. Service response timing starts when the alert is sent. Older reviews without recorded start and completion times are excluded from the timing percentage.")}</p>
        </>}
      </DataView>
    </>
  );
}
