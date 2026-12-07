import { t } from "../i18n/messages";
import { useEffect, useMemo, useState } from "react";

import { formatDistance } from "../format";
import { api, errorMessage } from "../services/api";
import { useNow } from "../services/useNow";
import type { IncidentAlert, Station } from "../types/api";
import { Icon } from "./Icon";

export function AlertFollowUp({
  alert,
  stations,
  onChanged,
}: {
  alert: IncidentAlert;
  stations?: Station[];
  onChanged: () => void;
}) {
  const now = useNow(1000);
  const [busy, setBusy] = useState<"remind" | "reassign" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const seconds = Math.max(0, Math.ceil((Date.parse(alert.followUpDueAt) - now) / 1000));
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  const alternatives = useMemo(() => {
    const list = stations ?? [];
    if (list.length < 2) return [];
    const currentIndex = alert.station ? list.findIndex((s) => s.id === alert.station?.id) : -1;
    if (currentIndex === -1) return list;
    // Put the next nearest station first so one click moves forward systematically.
    return [...list.slice(currentIndex + 1), ...list.slice(0, currentIndex)];
  }, [stations, alert.station]);

  const [targetStationId, setTargetStationId] = useState<string>("");
  useEffect(() => {
    setTargetStationId(alternatives[0]?.id ?? "");
  }, [alternatives]);

  const remind = async () => {
    setBusy("remind");
    setError(null);
    try {
      await api.remindAlert(alert.id);
      onChanged();
    } catch (failure) {
      setError(errorMessage(failure));
      onChanged();
    } finally {
      setBusy(null);
    }
  };

  const reassign = async () => {
    setBusy("reassign");
    setError(null);
    try {
      await api.reassignAlert(alert.id, targetStationId || undefined);
      onChanged();
    } catch (failure) {
      setError(errorMessage(failure));
      onChanged();
    } finally {
      setBusy(null);
    }
  };

  const canReassign = alert.canReassign === true;

  return (
    <div className="follow-up-control">
      <button
        type="button"
        className={`btn btn-sm ${alert.canRemind ? "btn-secondary" : "btn-secondary"}`}
        onClick={() => void remind()}
        disabled={busy !== null || !alert.canRemind}
        title={t("Manually notify this service again after 90 seconds without a response.")}
      >
        <Icon name="bell" size="sm" />
        {busy === "remind" ? t("Following up…") : alert.canRemind ? t("Follow up now") : t("Follow up in {0}", time)}
      </button>
      {canReassign && (
        <>
          {alternatives.length > 1 && (
            <select
              className="select input-sm follow-up-station"
              aria-label={t("Alternative station")}
              value={targetStationId}
              onChange={(event) => setTargetStationId(event.target.value)}
              disabled={busy !== null}
            >
              {alternatives.map((station) => (
                <option key={station.id} value={station.id}>
                  {station.name} · {formatDistance(station.distanceM)}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            className={`btn btn-sm ${alert.canRemind ? "btn-primary" : "btn-secondary"}`}
            onClick={() => void reassign()}
            disabled={busy !== null}
            title={t("Send this alert to another available operator or backup station for a faster response.")}
          >
            <Icon name="users" size="sm" />
            {busy === "reassign" ? t("Sending…") : t("Send to another unit")}
          </button>
        </>
      )}
      {alert.reminderCount > 0 && <span className="small muted">{t("Reminder")} {alert.reminderCount}</span>}
      {error && <span className="error-text small" role="alert">{error}</span>}
    </div>
  );
}
