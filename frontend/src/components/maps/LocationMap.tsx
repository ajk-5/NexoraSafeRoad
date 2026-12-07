import { t } from "../../i18n/messages";
import { latLngBounds } from "leaflet";
import { useEffect, useState } from "react";
import { MapContainer, Marker, Polyline, Tooltip, useMap } from "react-leaflet";

import { stationDistance } from "../../format";
import { SERVICE_COLORS, SERVICE_LABELS } from "../../labels";
import type { Incident, ServiceType, Station } from "../../types/api";
import { BaseTiles, severityIcon, stationIcon, TilesFailedNotice, useTileStatus } from "./mapParts";

export interface ServiceStation {
  service: ServiceType;
  station: Station;
}

interface Props {
  incident: Pick<Incident, "latitude" | "longitude" | "severity" | "reference">;
  /** Stations responding (or proposed), each linked to the incident by a straight line. */
  stations?: ServiceStation[];
  height?: number;
}

/** A compact map of one incident. Scroll-wheel zoom is off so the page scrolls normally. */
export function LocationMap({ incident, stations = [], height }: Props) {
  const center: [number, number] = [incident.latitude, incident.longitude];
  const [tilesFailed, setTilesFailed] = useTileStatus();
  return (
    <div className="map" style={height !== undefined ? { height } : undefined}>
      <MapContainer center={center} zoom={17} scrollWheelZoom={false} style={{ height: "100%" }}>
        <BaseTiles onStatus={setTilesFailed} />
        {stations.map(({ service, station }) => (
          <Polyline
            key={`line-${service}`}
            positions={[[station.latitude, station.longitude], center]}
            pathOptions={{ color: SERVICE_COLORS[service], weight: 3, dashArray: "6 8", opacity: 0.8 }}
          />
        ))}
        {stations.map(({ service, station }) => (
          <Marker key={service} position={[station.latitude, station.longitude]} icon={stationIcon(service)}>
            <Tooltip direction="top" offset={[0, -12]}>
              <strong>{SERVICE_LABELS[service]}</strong>: {station.name}
              <br />
              {stationDistance(station)}
            </Tooltip>
          </Marker>
        ))}
        <Marker position={center} icon={severityIcon(incident.severity, true)} keyboard={false}>
          <Tooltip direction="top" offset={[0, -16]}>
            {incident.reference}
          </Tooltip>
        </Marker>
        <FitToPoints points={[center, ...stations.map((s): [number, number] => [s.station.latitude, s.station.longitude])]} />
      </MapContainer>
      {tilesFailed && <TilesFailedNotice />}
    </div>
  );
}

/** Start close to the accident; operators can expand to include responding stations. */
function FitToPoints({ points }: { points: [number, number][] }) {
  const map = useMap();
  const [showStations, setShowStations] = useState(false);
  const key = JSON.stringify(points);
  useEffect(() => {
    if (typeof ResizeObserver === "undefined") return;
    const container = map.getContainer();
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    observer.observe(container);
    return () => observer.disconnect();
  }, [map]);
  useEffect(() => {
    const [first] = points;
    if (first && !showStations) map.setView(first, 17, { animate: false });
    else map.fitBounds(latLngBounds(points), { padding: [24, 24], maxZoom: 17, animate: false });
    // `key` stands for `points`, which is a new array on every render.
  }, [key, map, showStations]);
  if (points.length < 2) return null;
  return <button type="button" className="map-focus-toggle" onClick={() => setShowStations((value) => !value)}>
    {showStations ? t("Focus accident") : t("Show stations")}
  </button>;
}
