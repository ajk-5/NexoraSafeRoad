import { t } from "../i18n/messages";
import { useState } from "react";

import { api, errorMessage } from "../services/api";
import { useNow } from "../services/useNow";
import type { IncidentAlert } from "../types/api";
import { Icon } from "./Icon";

export function AlertFollowUp({ alert, onChanged }: { alert: IncidentAlert; onChanged: () => void }) {
  const now = useNow(1000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seconds = Math.max(0, Math.ceil((Date.parse(alert.followUpDueAt) - now) / 1000));
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  const remind = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.remindAlert(alert.id);
      onChanged();
    } catch (failure) {
      setError(errorMessage(failure));
      onChanged();
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="follow-up-control">
      <button type="button" className={`btn btn-sm ${alert.canRemind ? "btn-primary" : "btn-secondary"}`}
        onClick={() => void remind()} disabled={busy || !alert.canRemind}
        title={t("Manually notify this service again after 90 seconds without a response.")}>
        <Icon name="bell" size="sm" />
        {busy ? t("Following up…") : alert.canRemind ? t("Follow up now") : t("Follow up in {0}", time)}
      </button>
      {alert.reminderCount > 0 && <span className="small muted">{t("Reminder")} {alert.reminderCount}</span>}
      {error && <span className="error-text small" role="alert">{error}</span>}
    </div>
  );
}
