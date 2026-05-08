import { useEffect, useRef } from "react";
import type { DamageZone } from "../routes/map.js";

const SEVERITY_COLORS: Record<string, { fill: string; stroke: string; opacity: number }> = {
  critical: { fill: "#dc2626", stroke: "#991b1b", opacity: 0.75 },
  high:     { fill: "#ea580c", stroke: "#9a3412", opacity: 0.70 },
  moderate: { fill: "#d97706", stroke: "#92400e", opacity: 0.60 },
  low:      { fill: "#65a30d", stroke: "#3f6212", opacity: 0.50 },
  none:     { fill: "#6b7280", stroke: "#374151", opacity: 0.25 },
};

type Props = {
  zones: DamageZone[];
  onZoneClick?: (zone: DamageZone) => void;
  centerLat?: number;
  centerLon?: number;
  dispatching?: boolean;
};

export default function DamageMap({ zones, onZoneClick, centerLat = 37.07, centerLon = 37.38, dispatching = false }: Props) {
  const mapRef = useRef<HTMLDivElement>(null);
  const leafletRef = useRef<ReturnType<typeof import("leaflet")["map"]> | null>(null);
  const rectanglesRef = useRef<unknown[]>([]);
  const dispatchLinesRef = useRef<unknown[]>([]);

  useEffect(() => {
    if (!mapRef.current || leafletRef.current) return;

    let L: typeof import("leaflet");

    import("leaflet").then(mod => {
      L = mod.default ?? mod;

      // @ts-ignore
      import("leaflet/dist/leaflet.css");

      const map = L.map(mapRef.current!, {
        center: [centerLat, centerLon],
        zoom: 12,
        zoomControl: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors",
        maxZoom: 18,
      }).addTo(map);

      leafletRef.current = map;
    });

    return () => {
      if (leafletRef.current) {
        leafletRef.current.remove();
        leafletRef.current = null;
      }
    };
  }, [centerLat, centerLon]);

  // Update rectangles when zones change
  useEffect(() => {
    const map = leafletRef.current;
    if (!map) return;

    import("leaflet").then(mod => {
      const L = mod.default ?? mod;

      // Clear existing rectangles
      rectanglesRef.current.forEach(r => (r as ReturnType<typeof L.rectangle>).remove());
      rectanglesRef.current = [];

      zones.forEach(zone => {
        const style = SEVERITY_COLORS[zone.severity ?? "none"];
        const rect = L.rectangle(
          [
            [zone.latMin, zone.lonMin],
            [zone.latMax, zone.lonMax],
          ],
          {
            color: style.stroke,
            weight: 1,
            fillColor: style.fill,
            fillOpacity: style.opacity,
          },
        );

        const satPct = ((zone.satelliteScore ?? 0) * 100).toFixed(1);
        const socPct = ((zone.socialScore ?? 0) * 100).toFixed(1);
        const combinedPct = ((zone.combinedScore ?? 0) * 100).toFixed(1);

        rect.bindPopup(`
          <div style="font-family:system-ui;min-width:200px">
            <div style="font-weight:700;font-size:13px;margin-bottom:6px;text-transform:capitalize">
              ${zone.severity ?? "none"} severity zone
            </div>
            <div style="font-size:11px;color:#666;margin-bottom:8px">
              ${zone.lat.toFixed(4)}°N, ${zone.lon.toFixed(4)}°E
            </div>
            <table style="font-size:12px;width:100%;border-collapse:collapse">
              <tr><td style="color:#666;padding:2px 0">Satellite score</td><td style="font-weight:600;text-align:right">${satPct}%</td></tr>
              <tr><td style="color:#666;padding:2px 0">Social score</td><td style="font-weight:600;text-align:right">${socPct}%</td></tr>
              <tr style="border-top:1px solid #eee"><td style="color:#333;padding:4px 0 2px;font-weight:600">Combined</td><td style="font-weight:700;text-align:right;color:#dc2626">${combinedPct}%</td></tr>
            </table>
            <div style="font-size:11px;color:#888;margin-top:6px">
              ${zone.obsCount} sat. patches · ${zone.postCount} social posts
            </div>
          </div>
        `);

        if (onZoneClick) {
          rect.on("click", () => onZoneClick(zone));
        }

        rect.addTo(map as ReturnType<typeof L.map>);
        rectanglesRef.current.push(rect);
      });

      // Dispatch lines
      dispatchLinesRef.current.forEach(l => (l as ReturnType<typeof L.polyline>).remove());
      dispatchLinesRef.current = [];

      if (dispatching && zones.length > 0) {
        // Find top 3 critical zones
        const criticals = zones
          .filter(z => z.severity === "critical")
          .sort((a, b) => (b.combinedScore || 0) - (a.combinedScore || 0));
        
        const targets = criticals.slice(0, 3);
        if (targets.length > 0) {
          // Assume base is southwest of the center for demonstration
          const baseLat = centerLat - 0.05;
          const baseLon = centerLon - 0.05;

          // Draw base marker
          const baseMarker = L.circleMarker([baseLat, baseLon], {
            radius: 8,
            color: '#fff',
            weight: 2,
            fillColor: '#0ea5e9',
            fillOpacity: 1,
          }).bindPopup("<b>Rescue Base Command</b>").addTo(map as ReturnType<typeof L.map>);
          dispatchLinesRef.current.push(baseMarker);

          // Draw animated lines
          targets.forEach((t) => {
            const line = L.polyline([[baseLat, baseLon], [t.lat, t.lon]], {
              color: '#0ea5e9',
              weight: 4,
              dashArray: '10, 15',
              className: 'dispatch-line-anim'
            });
            line.addTo(map as ReturnType<typeof L.map>);
            dispatchLinesRef.current.push(line);
          });
        }
      }

      // Fit map to zone bounds if we have zones
      if (zones.length > 0) {
        const lats = zones.map(z => [z.latMin, z.latMax]).flat();
        const lons = zones.map(z => [z.lonMin, z.lonMax]).flat();
        const bounds = L.latLngBounds(
          [Math.min(...lats), Math.min(...lons)],
          [Math.max(...lats), Math.max(...lons)],
        );
        map.fitBounds(bounds, { padding: [20, 20] });
      }
    });
  }, [zones, onZoneClick, dispatching, centerLat, centerLon]);

  return (
    <div className="relative w-full h-full">
      <div ref={mapRef} className="w-full h-full rounded-lg" />
      {/* Legend */}
      <div className="absolute bottom-6 right-4 bg-white/95 rounded-lg shadow-lg p-3 z-[1000]">
        <div className="text-xs font-semibold text-gray-700 mb-2">Damage Severity</div>
        {[
          { label: "Critical", color: "#dc2626" },
          { label: "High", color: "#ea580c" },
          { label: "Moderate", color: "#d97706" },
          { label: "Low", color: "#65a30d" },
          { label: "None", color: "#6b7280" },
        ].map(({ label, color }) => (
          <div key={label} className="flex items-center gap-2 mb-1">
            <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: color }} />
            <span className="text-xs text-gray-600">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
