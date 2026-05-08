import { createFileRoute } from "@tanstack/react-router";
import { computeWeatherRisk } from "../../lib/scoring.js";
import { store } from "../../lib/store.js";

const OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast";
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

export type WeatherData = {
  windSpeed: number;
  precipitation: number;
  temperature: number;
  cloudCover: number;
  weatherCode: number;
  weatherRisk: number;
  description: string;
  icon: string;
  fetchedAt: string;
  fromCache: boolean;
};

export function describeWeatherCode(code: number): { description: string; icon: string } {
  if (code === 0) return { description: "Clear sky", icon: "☀️" };
  if (code <= 3) return { description: "Partly cloudy", icon: "⛅" };
  if (code <= 49) return { description: "Foggy conditions", icon: "🌫️" };
  if (code <= 59) return { description: "Drizzle", icon: "🌦️" };
  if (code <= 69) return { description: "Rain", icon: "🌧️" };
  if (code <= 79) return { description: "Snow", icon: "❄️" };
  if (code <= 84) return { description: "Rain showers", icon: "🌦️" };
  if (code <= 94) return { description: "Thunderstorm", icon: "⛈️" };
  return { description: "Severe thunderstorm", icon: "🌩️" };
}

export const Route = createFileRoute("/api/weather")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const lat = parseFloat(url.searchParams.get("lat") ?? "37.07");
        const lon = parseFloat(url.searchParams.get("lon") ?? "37.38");
        const disasterType = url.searchParams.get("disasterType") ?? "earthquake";

        if (isNaN(lat) || isNaN(lon)) {
          return Response.json({ error: "Invalid coordinates" }, { status: 400 });
        }

        // Check in-memory cache
        const cached = store.getWeatherCache(lat, lon, CACHE_TTL_MS);
        if (cached) {
          const { description, icon } = describeWeatherCode(cached.weatherCode);
          return Response.json({
            windSpeed: cached.windSpeed,
            precipitation: cached.precipitation,
            temperature: cached.temperature,
            cloudCover: cached.cloudCover,
            weatherCode: cached.weatherCode,
            weatherRisk: cached.weatherRisk,
            description,
            icon,
            fetchedAt: cached.fetchedAt.toISOString(),
            fromCache: true,
          } satisfies WeatherData);
        }

        // Fetch from Open-Meteo (free, no API key)
        try {
          const apiUrl = new URL(OPEN_METEO_URL);
          apiUrl.searchParams.set("latitude", lat.toFixed(4));
          apiUrl.searchParams.set("longitude", lon.toFixed(4));
          apiUrl.searchParams.set("current", "temperature_2m,wind_speed_10m,precipitation,cloud_cover,weather_code");
          apiUrl.searchParams.set("wind_speed_unit", "ms");

          const meteoRes = await fetch(apiUrl.toString(), { signal: AbortSignal.timeout(8000) });
          if (!meteoRes.ok) throw new Error(`Open-Meteo returned ${meteoRes.status}`);

          const meteoData = await meteoRes.json();
          const cur = meteoData.current;

          const windSpeed: number = cur.wind_speed_10m ?? 0;
          const precipitation: number = cur.precipitation ?? 0;
          const temperature: number = cur.temperature_2m ?? 20;
          const cloudCover: number = cur.cloud_cover ?? 0;
          const weatherCode: number = cur.weather_code ?? 0;
          const weatherRisk = computeWeatherRisk(windSpeed, precipitation, temperature, weatherCode, disasterType);

          // Cache in memory
          store.setWeatherCache({ lat, lon, windSpeed, precipitation, temperature, cloudCover, weatherCode, weatherRisk, fetchedAt: new Date() });

          const { description, icon } = describeWeatherCode(weatherCode);
          return Response.json({
            windSpeed,
            precipitation,
            temperature,
            cloudCover,
            weatherCode,
            weatherRisk,
            description,
            icon,
            fetchedAt: new Date().toISOString(),
            fromCache: false,
          } satisfies WeatherData);
        } catch (e) {
          console.error("Open-Meteo fetch failed:", e);
          // Return neutral weather on error — don't break the app
          const { description, icon } = describeWeatherCode(0);
          return Response.json({
            windSpeed: 0, precipitation: 0, temperature: 20, cloudCover: 0,
            weatherCode: 0, weatherRisk: 0, description, icon,
            fetchedAt: new Date().toISOString(), fromCache: false,
          } satisfies WeatherData);
        }
      },
    },
  },
});
