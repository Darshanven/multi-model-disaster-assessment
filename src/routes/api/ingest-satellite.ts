import { createFileRoute } from "@tanstack/react-router";
import { store } from "../../lib/store.js";
import {
  computeSatelliteScore,
  computeSocialScore,
  computeCombinedScore,
  scoresToSeverity,
  coordToZoneCenter,
  CELL_SIZE,
} from "../../lib/scoring.js";

export const Route = createFileRoute("/api/ingest-satellite")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = await request.json();
        const { lat, lon, patchId, damageIndex, ndviChange, thermalAnomaly, floodIndex } = body;

        if (
          typeof lat !== "number" || typeof lon !== "number" ||
          typeof damageIndex !== "number" || typeof ndviChange !== "number" ||
          typeof thermalAnomaly !== "number" || typeof floodIndex !== "number"
        ) {
          return Response.json({ error: "Invalid payload" }, { status: 400 });
        }

        const center = coordToZoneCenter(lat, lon);
        const half = CELL_SIZE / 2;

        // Upsert zone
        let zone = store.getZoneByCoord(center.lat, center.lon);
        if (!zone) {
          zone = store.insertZone({
            lat: center.lat, lon: center.lon,
            latMin: center.lat - half, latMax: center.lat + half,
            lonMin: center.lon - half, lonMax: center.lon + half,
          });
        }

        store.insertSatObs({
          zoneId: zone.id,
          patchId: patchId ?? `patch-${Date.now()}`,
          damageIndex: Math.max(0, Math.min(1, damageIndex)),
          ndviChange: Math.max(0, Math.min(1, ndviChange)),
          thermalAnomaly: Math.max(0, Math.min(1, thermalAnomaly)),
          floodIndex: Math.max(0, Math.min(1, floodIndex)),
        });

        // Recompute scores
        const satObs = store.getSatObsByZone(zone.id);
        const socPosts = store.getSocialPostsByZone(zone.id);
        const weatherCached = store.getWeatherCache(center.lat, center.lon, 30 * 60 * 1000);

        const satScore = computeSatelliteScore(satObs.map(o => ({ damageIndex: o.damageIndex, ndviChange: o.ndviChange, thermalAnomaly: o.thermalAnomaly, floodIndex: o.floodIndex })));
        const socScore = computeSocialScore(socPosts.map(p => ({ keywordScore: p.keywordScore, urgencyScore: p.urgencyScore })));
        const combinedScore = computeCombinedScore(satScore, socScore, satObs.length > 0, socPosts.length > 0, weatherCached?.weatherRisk ?? 0);

        store.updateZone(zone.id, {
          satelliteScore: satScore,
          socialScore: socScore,
          combinedScore,
          weatherRiskScore: weatherCached?.weatherRisk ?? 0,
          severity: scoresToSeverity(combinedScore),
          obsCount: satObs.length,
          postCount: socPosts.length,
        });

        return Response.json({ success: true, zoneId: zone.id }, { status: 201 });
      },
    },
  },
});
