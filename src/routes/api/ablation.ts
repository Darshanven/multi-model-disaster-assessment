import { createFileRoute } from "@tanstack/react-router";
import { store } from "../../lib/store.js";
import { computeSatelliteScore, computeSocialScore } from "../../lib/scoring.js";

export const Route = createFileRoute("/api/ablation")({
  server: {
    handlers: {
      GET: async () => {
        const zones = store.getZones();

        const results = zones.map(zone => {
          const satObs = store.getSatObsByZone(zone.id);
          const socPosts = store.getSocialPostsByZone(zone.id);

          const satScore = computeSatelliteScore(
            satObs.map(o => ({ damageIndex: o.damageIndex, ndviChange: o.ndviChange, thermalAnomaly: o.thermalAnomaly, floodIndex: o.floodIndex }))
          );
          const socScore = computeSocialScore(
            socPosts.map(p => ({ keywordScore: p.keywordScore, urgencyScore: p.urgencyScore }))
          );

          return {
            zoneId: zone.id,
            lat: zone.lat,
            lon: zone.lon,
            satelliteOnly: satScore,
            socialOnly: socScore,
            combined: zone.combinedScore ?? 0,
            weatherRisk: zone.weatherRiskScore ?? 0,
            severity: zone.severity,
            obsCount: satObs.length,
            postCount: socPosts.length,
          };
        });

        const withBoth = results.filter(r => r.obsCount > 0 && r.postCount > 0);
        const mean = (arr: number[]) => arr.reduce((s, v) => s + v, 0) / (arr.length || 1);
        const meanSat = mean(withBoth.map(r => r.satelliteOnly));
        const meanSoc = mean(withBoth.map(r => r.socialOnly));
        const meanCombined = mean(withBoth.map(r => r.combined));
        const meanWeather = mean(results.map(r => r.weatherRisk));

        const classify = (score: number) => {
          if (score >= 0.8) return "critical";
          if (score >= 0.6) return "high";
          if (score >= 0.4) return "moderate";
          if (score >= 0.2) return "low";
          return "none";
        };

        const severityDist = (scores: number[]) => ({
          critical: scores.filter(s => classify(s) === "critical").length,
          high: scores.filter(s => classify(s) === "high").length,
          moderate: scores.filter(s => classify(s) === "moderate").length,
          low: scores.filter(s => classify(s) === "low").length,
          none: scores.filter(s => classify(s) === "none").length,
        });

        return Response.json({
          zones: results,
          summary: {
            totalZones: results.length,
            zonesWithBothModalities: withBoth.length,
            meanScores: { satellite: meanSat, social: meanSoc, combined: meanCombined, weather: meanWeather },
            severityDistribution: {
              satelliteOnly: severityDist(results.map(r => r.satelliteOnly)),
              socialOnly: severityDist(results.map(r => r.socialOnly)),
              combined: severityDist(results.map(r => r.combined)),
            },
          },
        });
      },
    },
  },
});
