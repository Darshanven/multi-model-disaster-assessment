import { createFileRoute } from "@tanstack/react-router";
import { store } from "../../lib/store.js";
import {
  simulateSatelliteObs,
  scoreTextKeywords,
  scoreTextUrgency,
  computeSatelliteScore,
  computeSocialScore,
  computeCombinedScore,
  computeWeatherRisk,
  scoresToSeverity,
  coordToZoneCenter,
  CELL_SIZE,
} from "../../lib/scoring.js";
import { describeWeatherCode } from "./weather.js";

const OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast";

async function fetchWeather(lat: number, lon: number, disasterType: string) {
  // Check cache first (10 min TTL)
  const cached = store.getWeatherCache(lat, lon, 10 * 60 * 1000);
  if (cached) return cached;

  try {
    const apiUrl = new URL(OPEN_METEO_URL);
    apiUrl.searchParams.set("latitude", lat.toFixed(4));
    apiUrl.searchParams.set("longitude", lon.toFixed(4));
    apiUrl.searchParams.set("current", "temperature_2m,wind_speed_10m,precipitation,cloud_cover,weather_code");
    apiUrl.searchParams.set("wind_speed_unit", "ms");

    const res = await fetch(apiUrl.toString(), { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);

    const data = await res.json();
    const cur = data.current;
    const windSpeed: number = cur.wind_speed_10m ?? 0;
    const precipitation: number = cur.precipitation ?? 0;
    const temperature: number = cur.temperature_2m ?? 20;
    const cloudCover: number = cur.cloud_cover ?? 0;
    const weatherCode: number = cur.weather_code ?? 0;
    const weatherRisk = computeWeatherRisk(windSpeed, precipitation, temperature, weatherCode, disasterType);

    const entry = { lat, lon, windSpeed, precipitation, temperature, cloudCover, weatherCode, weatherRisk, fetchedAt: new Date() };
    store.setWeatherCache(entry);
    return entry;
  } catch (e) {
    console.warn("Weather fetch failed, using neutral:", e);
    return { lat, lon, windSpeed: 0, precipitation: 0, temperature: 20, cloudCover: 0, weatherCode: 0, weatherRisk: 0, fetchedAt: new Date() };
  }
}

const POST_BANKS: Record<string, string[]> = {
  earthquake: [
    "Buildings COLLAPSED on main street! People trapped inside! HELP!",
    "Strong shaking, walls cracked, we evacuated immediately",
    "My entire neighborhood is destroyed, no gas, no power",
    "Rescue teams needed urgently at city center!",
    "Minor damage here, just broken windows and some debris",
    "Aftershock felt, everyone getting out of buildings",
    "Hospital overwhelmed with injured people!!!",
    "Several buildings collapsed near the market, emergency crews on site",
    "We are safe but neighbors need help, debris blocking road",
    "Power out across entire district, water supply cut off",
    "Cracks in road, infrastructure severely damaged",
    "SOS! Family trapped under rubble near old town",
    "Fire broke out after gas line explosion, multiple blocks affected",
    "Rescue dogs deployed, searching for survivors",
  ],
  flood: [
    "Water level rising fast! Roads completely flooded!",
    "Our house is submerged, trapped on second floor SOS",
    "Floodwaters reached 2 meters, cars swept away",
    "Bridge washed out, towns cut off from main road",
    "Minor flooding on lower streets, moving to higher ground",
    "Evacuation center open at community hall",
    "Crops completely destroyed by floodwaters",
    "River overflowed, downtown area underwater",
    "Emergency services rescuing people by boat",
    "Power lines down due to flooding, dangerous situation",
    "Water treatment plant flooded, boil water advisory in effect",
    "Livestock lost, farms inundated across region",
  ],
  wildfire: [
    "FIRE SPREADING FAST! Evacuate immediately!",
    "Entire hillside burning, homes destroyed",
    "Thick smoke everywhere, visibility near zero",
    "Fire crews fighting blaze near residential area",
    "My house is gone, fire moved too fast to save anything",
    "Smoke inhalation cases at local clinic",
    "Fire containment line breached, mandatory evacuation order",
    "Some scorching but main fire front passed our area",
    "Air quality hazardous, stay indoors if possible",
    "Fire departments from 5 counties responding",
    "Explosions heard as fire reaches propane storage",
    "Embers carried by wind igniting new spot fires",
  ],
};

export const Route = createFileRoute("/api/simulate")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = await request.json();
        const {
          epicenterLat = 37.07,
          epicenterLon = 37.38,
          disasterType = "earthquake",
          gridSize = 10,
          clear = true,
        } = body;

        if (clear) store.clearAll();

        // Fetch real weather from Open-Meteo
        const weather = await fetchWeather(epicenterLat, epicenterLon, disasterType);

        const posts = POST_BANKS[disasterType] ?? POST_BANKS.earthquake;
        const half = CELL_SIZE / 2;

        const offsets: number[] = [];
        for (let i = 0; i < gridSize; i++) {
          offsets.push((i - Math.floor(gridSize / 2)) * CELL_SIZE);
        }

        const zoneIds: number[] = [];

        for (const dLat of offsets) {
          for (const dLon of offsets) {
            const cellLat = Math.round((epicenterLat + dLat) / CELL_SIZE) * CELL_SIZE;
            const cellLon = Math.round((epicenterLon + dLon) / CELL_SIZE) * CELL_SIZE;

            const zone = store.insertZone({
              lat: cellLat,
              lon: cellLon,
              latMin: cellLat - half,
              latMax: cellLat + half,
              lonMin: cellLon - half,
              lonMax: cellLon + half,
            });
            zoneIds.push(zone.id);

            // 1-3 satellite observations per cell
            const numObs = 1 + Math.floor(Math.random() * 3);
            for (let i = 0; i < numObs; i++) {
              const obs = simulateSatelliteObs(cellLat, cellLon, epicenterLat, epicenterLon, disasterType);
              store.insertSatObs({ zoneId: zone.id, patchId: `sim-${zone.id}-${i}`, ...obs });
            }

            // 0-5 social posts per cell (more near epicenter)
            const dist = Math.sqrt(
              Math.pow((cellLat - epicenterLat) * 111, 2) +
              Math.pow((cellLon - epicenterLon) * 111 * Math.cos((epicenterLat * Math.PI) / 180), 2)
            );
            const proximity = Math.max(0, 1 - dist / 25);
            const numPosts = Math.floor(Math.random() * 6 * proximity);

            for (let i = 0; i < numPosts; i++) {
              const post = posts[Math.floor(Math.random() * posts.length)];
              const jitter = () => (Math.random() - 0.5) * CELL_SIZE;
              store.insertSocialPost({
                zoneId: zone.id,
                lat: cellLat + jitter(),
                lon: cellLon + jitter(),
                content: post,
                platform: ["twitter", "instagram", "facebook"][Math.floor(Math.random() * 3)],
                keywordScore: scoreTextKeywords(post),
                urgencyScore: scoreTextUrgency(post),
              });
            }
          }
        }

        // Score all zones with real weather
        for (const zoneId of zoneIds) {
          const satObs = store.getSatObsByZone(zoneId);
          const socPosts = store.getSocialPostsByZone(zoneId);

          const satScore = computeSatelliteScore(
            satObs.map(o => ({ damageIndex: o.damageIndex, ndviChange: o.ndviChange, thermalAnomaly: o.thermalAnomaly, floodIndex: o.floodIndex }))
          );
          const socScore = computeSocialScore(
            socPosts.map(p => ({ keywordScore: p.keywordScore, urgencyScore: p.urgencyScore }))
          );
          const combinedScore = computeCombinedScore(satScore, socScore, satObs.length > 0, socPosts.length > 0, weather.weatherRisk);

          store.updateZone(zoneId, {
            satelliteScore: satScore,
            socialScore: socScore,
            combinedScore,
            weatherRiskScore: weather.weatherRisk,
            severity: scoresToSeverity(combinedScore),
            obsCount: satObs.length,
            postCount: socPosts.length,
          });
        }

        const { description, icon } = describeWeatherCode(weather.weatherCode);

        return Response.json({
          success: true,
          zonesCreated: zoneIds.length,
          epicenter: { lat: epicenterLat, lon: epicenterLon },
          disasterType,
          weather: {
            windSpeed: weather.windSpeed,
            precipitation: weather.precipitation,
            temperature: weather.temperature,
            weatherCode: weather.weatherCode,
            weatherRisk: weather.weatherRisk,
            description,
            icon,
          },
        });
      },
    },
  },
});
