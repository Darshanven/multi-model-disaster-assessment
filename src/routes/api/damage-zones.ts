import { createFileRoute } from "@tanstack/react-router";
import { store } from "../../lib/store.js";

export const Route = createFileRoute("/api/damage-zones")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const limit = parseInt(url.searchParams.get("limit") ?? "200");

        const zones = store.getZones().slice(0, limit);
        const stats = store.getStats();
        const recentSatellite = store.getRecentSatObs(10);
        const recentSocial = store.getRecentSocialPosts(10);

        return Response.json({
          zones,
          stats,
          recentEvents: {
            satellite: recentSatellite,
            social: recentSocial,
          },
        });
      },
    },
  },
});
