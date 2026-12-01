import { t } from "../../i18n/messages";
import { useNow } from "../../services/useNow";
import { Icon } from "../Icon";

export function ReviewClock({ dueAt }: { dueAt: string | null }) {
  const now = useNow(1000);
  if (!dueAt) return null;
  const seconds = Math.ceil((Date.parse(dueAt) - now) / 1000);
  const remaining = Math.abs(seconds);
  const time = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`;
  return (
    <span className={`deadline-chip${seconds <= 0 ? " overdue" : ""}`} role="timer"
      aria-label={seconds > 0 ? t("Review target, {0} remaining", time) : t("Review target exceeded by {0}", time)}
      title={t("90-second review target. You retain control of the decision.")}>
      <Icon name="clock" size="sm" />
      {seconds > 0 ? t("Review {0}", time) : t("Overdue +{0}", time)}
    </span>
  );
}
