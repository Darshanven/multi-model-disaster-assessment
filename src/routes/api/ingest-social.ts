import { createFileRoute } from "@tanstack/react-router";
import { store } from "../../lib/store.js";
import {
  computeSatelliteScore,
  computeSocialScore,
  computeCombinedScore,
  scoresToSeverity,
  scoreTextKeywords,
  scoreTextUrgency,
  coordToZoneCenter,
  CELL_SIZE,
} from "../../lib/scoring.js";

export const Route = createFileRoute("/api/ingest-social")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = await request.json();
        const { lat, lon, content, platform } = body;

        if (
          typeof lat !== "number" ||
          typeof lon !== "number" ||
          typeof content !== "string" ||
          content.trim().length === 0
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

        const keywordScore = scoreTextKeywords(content);
        const urgencyScore = scoreTextUrgency(content);

        store.insertSocialPost({
          zoneId: zone.id,
          lat, lon,
          content: content.trim(),
          platform: platform ?? "twitter",
          keywordScore,
          urgencyScore,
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
          severity: scoresToSeverity(combinedScore),
          obsCount: satObs.length,
          postCount: socPosts.length,
        });

        return Response.json({ success: true, zoneId: zone.id, keywordScore, urgencyScore }, { status: 201 });
      },
    },
  },
});
