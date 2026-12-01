import { t } from "../../i18n/messages";
import { Link } from "react-router";

import { mapPath } from "../../paths";
import { locationLabel } from "../../format";
import type { Incident, Role } from "../../types/api";
import { Icon } from "../Icon";
import { IconTip } from "../IconTip";
import { LocationMap, type ServiceStation } from "../maps/LocationMap";
import { Card } from "../ui";

interface Props {
  incident: Incident;
  role: Role;
  /** The stations shown with their route line: chosen for the alert, or already alerted. */
  stations: ServiceStation[];
  /** Explains what the station markers are. */
  stationsNote?: string;
}

/** Where it happened, readable even when the map tiles cannot load. */
export function LocationPanel({ incident, role, stations, stationsNote }: Props) {
  return (
    <Card
      title={t("Location")}
      icon="pin"
      className="location-card"
      actions={
        <div className="location-actions">
        <IconTip icon="info" label={t("Map details")} text={t("{0} Drive times are estimates. Station data © OpenStreetMap contributors.", stationsNote ?? t("Dashed lines show straight-line distance to each station."))} />
        <Link to={mapPath(role, incident.id)} className="btn btn-ghost btn-sm">
          {t("Full map")}
          <Icon name="external" size="sm" />
        </Link>
        </div>
      }
    >
      <div className="location-text">
        <strong title={locationLabel(incident)}>{locationLabel(incident)}</strong>
        <span className="location-gps">
          <IconTip icon="crosshair" label={t("GPS coordinates")} text={`${incident.latitude.toFixed(5)}, ${incident.longitude.toFixed(5)}`} value="GPS" />
          <span className="small muted mono">{incident.cameraId}</span>
        </span>
      </div>
      <LocationMap incident={incident} stations={stations} height={180} />
    </Card>
  );
}
