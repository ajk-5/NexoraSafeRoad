import { t } from "../../i18n/messages";
import { suggestionText } from "../../i18n/serverText";
import { formatDistance, stationDistance } from "../../format";
import { SERVICE_GUIDANCE, SERVICE_SHORT_LABELS, SERVICES } from "../../labels";
import type { Incident, ServiceType, Station, SuggestedService } from "../../types/api";
import { Icon } from "../Icon";
import { IconTip } from "../IconTip";

interface Props {
  suggested: SuggestedService[];
  selected: ServiceType[];
  reasons: Incident["serviceReasons"];
  onReason: (service: ServiceType, value: string) => void;
  onChange: (services: ServiceType[]) => void;
  /** Each service's nearest stations, nearest first; undefined while loading. */
  nearby: Partial<Record<ServiceType, Station[]>> | undefined;
  /** The station that will respond for each selected service. */
  chosen: Partial<Record<ServiceType, Station>>;
  onChooseStation: (service: ServiceType, stationId: string) => void;
  disabled: boolean;
  locked?: ServiceType[];
}

/** The AI's recommendation, which the admin reviews and changes before sending the alert. */
export function ServiceSelector({ suggested, selected, reasons, onReason, onChange, nearby, chosen, onChooseStation, disabled, locked = [] }: Props) {
  const aiChoice = suggested.map((s) => s.service);
  const changed = aiChoice.length !== selected.length || aiChoice.some((s) => !selected.includes(s));
  const toggle = (service: ServiceType) =>
    onChange(
      selected.includes(service) ? selected.filter((s) => s !== service) : SERVICES.filter((s) => s === service || selected.includes(s)),
    );

  return (
    <fieldset className="service-selector" disabled={disabled}>
      <legend className="visually-hidden">{t("Services to alert")}</legend>
      {SERVICES.map((service) => (
        <ServiceRow
          key={service}
          service={service}
          reason={reasons[service] ?? ""}
          onReason={(value) => onReason(service, value)}
          suggestion={suggested.find((s) => s.service === service)?.reason}
          checked={selected.includes(service)}
          locked={locked.includes(service)}
          onToggle={() => toggle(service)}
          options={nearby?.[service]}
          loadingStations={nearby === undefined}
          chosen={chosen[service]}
          onChoose={(id) => onChooseStation(service, id)}
        />
      ))}
      {changed && !disabled && (
        <button type="button" className="btn btn-ghost btn-sm reset-ai" onClick={() => onChange([...new Set([...aiChoice, ...locked])])}>
          <Icon name="replay" size="sm" />
          {t("Back to the AI recommendation")}
        </button>
      )}
    </fieldset>
  );
}

interface RowProps {
  service: ServiceType;
  reason: string;
  onReason: (value: string) => void;
  suggestion?: string | undefined;
  checked: boolean;
  locked: boolean;
  onToggle: () => void;
  options: Station[] | undefined;
  loadingStations: boolean;
  chosen: Station | undefined;
  onChoose: (stationId: string) => void;
}

function ServiceRow({ service, reason, onReason, suggestion, checked, locked, onToggle, options, loadingStations, chosen, onChoose }: RowProps) {
  const name = SERVICE_SHORT_LABELS[service];
  return (
    <div className={`service-row${checked ? " checked" : ""}`}>
      <div className="service-heading">
      <label className="service-check">
        <input type="checkbox" checked={checked} onChange={onToggle} disabled={locked} />
        <span className="service-name">{name}</span>
      </label>
      <IconTip icon={suggestion ? "sparkles" : "info"} label={t("When to call {0}", name)}
        text={suggestion ? t("{0} AI suggestion: {1}.", SERVICE_GUIDANCE[service], suggestionText(suggestion)) : SERVICE_GUIDANCE[service]} />
      </div>
      {checked && (
        <div className="station-choice">
          <label className="dispatch-reason">
            <span className="visually-hidden">{t("Reason for dispatch")}</span>
            <input className="input input-sm" value={reason} title={reason} disabled={locked} maxLength={240} aria-label={t("Reason for calling {0}", name)}
              onChange={(event) => onReason(event.target.value)} placeholder={SERVICE_GUIDANCE[service]} />
          </label>
          {loadingStations ? (
            <span className="small muted">{t("Finding the nearest stations…")}</span>
          ) : chosen === undefined ? (
            <span className="assessment-chip" title={t("No station is on record. The alert goes to your selected service.")}>{t("Service-wide alert")}</span>
          ) : locked || (options?.length ?? 0) < 2 ? (
            <span className="station-meta" title={`${chosen.name} · ${stationDistance(chosen)}`}>
              {chosen.name} · {stationDistance(chosen)}
            </span>
          ) : (
            <label className="station-select">
              <span className="visually-hidden">{t("Responding station")}</span>
              <select className="select input-sm" value={chosen.id} disabled={locked} title={t("{0} · {1} (estimate)", chosen.name, stationDistance(chosen))} aria-label={t("Responding {0} station", name)} onChange={(event) => onChoose(event.target.value)}>
                {options?.map((station, index) => (
                  <option key={station.id} value={station.id}>
                    {station.name} · {formatDistance(station.distanceM)} · ~{station.etaMinutes} min
                    {index === 0 ? t(" (nearest)") : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
    </div>
  );
}
