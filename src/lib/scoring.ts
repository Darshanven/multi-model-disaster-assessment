// Multi-modal damage assessment scoring engine.
// Satellite score: structural/spectral indicators from imagery.
// Social score: NLP-inspired keyword + urgency signals from posts.
// Combined score: weighted fusion (60% satellite, 40% social).

export type SatelliteObsInput = {
  damageIndex: number;   // 0-1: structural change
  ndviChange: number;    // 0-1: vegetation loss
  thermalAnomaly: number; // 0-1: fire/heat signature
  floodIndex: number;    // 0-1: water coverage
};

export type SocialPostInput = {
  keywordScore: number;  // 0-1: disaster keyword severity
  urgencyScore: number;  // 0-1: linguistic urgency signals
};

const SATELLITE_WEIGHTS = {
  damageIndex: 0.40,
  ndviChange: 0.25,
  thermalAnomaly: 0.20,
  floodIndex: 0.15,
};

const SOCIAL_WEIGHTS = {
  keyword: 0.65,
  urgency: 0.35,
};

export function computeSatelliteScore(obs: SatelliteObsInput[]): number {
  if (obs.length === 0) return 0;
  const avg = (key: keyof SatelliteObsInput) =>
    obs.reduce((s, o) => s + o[key], 0) / obs.length;
  return (
    SATELLITE_WEIGHTS.damageIndex * avg("damageIndex") +
    SATELLITE_WEIGHTS.ndviChange * avg("ndviChange") +
    SATELLITE_WEIGHTS.thermalAnomaly * avg("thermalAnomaly") +
    SATELLITE_WEIGHTS.floodIndex * avg("floodIndex")
  );
}

export function computeSocialScore(posts: SocialPostInput[]): number {
  if (posts.length === 0) return 0;
  // Volume confidence: 10+ posts = full confidence, fewer = partial
  const confidence = Math.min(posts.length / 10, 1.0);
  const avgKeyword = posts.reduce((s, p) => s + p.keywordScore, 0) / posts.length;
  const avgUrgency = posts.reduce((s, p) => s + p.urgencyScore, 0) / posts.length;
  const raw = SOCIAL_WEIGHTS.keyword * avgKeyword + SOCIAL_WEIGHTS.urgency * avgUrgency;
  return raw * (0.4 + 0.6 * confidence);
}

export function computeCombinedScore(
  satScore: number,
  socScore: number,
  hasSat: boolean,
  hasSoc: boolean,
  weatherRisk = 0,
  satWeight = 0.55,
  socWeight = 0.35,
  weatherWeight = 0.10,
): number {
  if (!hasSat && !hasSoc) return Math.min(weatherRisk * 0.4, 1);
  if (!hasSat) return socWeight * socScore + weatherWeight * weatherRisk;
  if (!hasSoc) return satWeight * satScore + weatherWeight * weatherRisk;
  return satWeight * satScore + socWeight * socScore + weatherWeight * weatherRisk;
}

export function scoresToSeverity(score: number): string {
  if (score >= 0.8) return "critical";
  if (score >= 0.6) return "high";
  if (score >= 0.4) return "moderate";
  if (score >= 0.2) return "low";
  return "none";
}

/**
 * Compute a 0–1 weather risk score from Open-Meteo data.
 * Amplifies risk based on conditions that worsen specific disaster types.
 */
export function computeWeatherRisk(
  windSpeed: number,       // m/s
  precipitation: number,   // mm/h
  temperature: number,     // °C
  weatherCode: number,     // WMO code
  disasterType: string,
): number {
  let risk = 0;

  if (disasterType === "wildfire") {
    // High wind + low precip + high temp → extreme wildfire risk
    const windFactor = Math.min(windSpeed / 25, 1);       // 25 m/s = max
    const dryFactor = Math.max(0, 1 - precipitation / 2); // 2mm/h = no risk
    const heatFactor = Math.min(Math.max((temperature - 25) / 20, 0), 1); // 25-45°C
    risk = 0.50 * windFactor + 0.30 * dryFactor + 0.20 * heatFactor;
  } else if (disasterType === "flood") {
    // High precipitation + storm codes → flood risk
    const precipFactor = Math.min(precipitation / 20, 1); // 20mm/h = max
    const stormCode = weatherCode >= 60 && weatherCode <= 99 ? 1 : 0; // Rain/Storm WMO codes
    risk = 0.70 * precipFactor + 0.30 * stormCode;
  } else if (disasterType === "earthquake") {
    // Weather doesn't cause quakes but heavy rain amplifies landslide/aftershock risk
    const precipFactor = Math.min(precipitation / 15, 1);
    const windFactor = Math.min(windSpeed / 20, 1);
    risk = 0.60 * precipFactor + 0.40 * windFactor;
  } else {
    // Generic: wind + precipitation
    risk = Math.min((windSpeed / 20 + precipitation / 10) / 2, 1);
  }

  return Math.max(0, Math.min(1, risk));
}


export function severityColor(severity: string): string {
  switch (severity) {
    case "critical": return "#dc2626";
    case "high":     return "#ea580c";
    case "moderate": return "#d97706";
    case "low":      return "#65a30d";
    default:         return "#6b7280";
  }
}

// Compute keyword score from raw text (simulating NLP analysis).
const CRITICAL_KEYWORDS = ["collapsed", "collapse", "fire", "trapped", "dead", "explosion", "tsunami", "destroyed"];
const HIGH_KEYWORDS = ["flood", "damage", "injured", "rescue", "emergency", "burning", "broken"];
const MODERATE_KEYWORDS = ["debris", "crack", "help", "evacuate", "power out", "gas leak", "unsafe"];
const LOW_KEYWORDS = ["shaking", "rumble", "warning", "aftershock", "shelter"];

export function scoreTextKeywords(text: string): number {
  const lower = text.toLowerCase();
  if (CRITICAL_KEYWORDS.some(k => lower.includes(k))) return 0.85 + Math.random() * 0.15;
  if (HIGH_KEYWORDS.some(k => lower.includes(k))) return 0.65 + Math.random() * 0.15;
  if (MODERATE_KEYWORDS.some(k => lower.includes(k))) return 0.40 + Math.random() * 0.15;
  if (LOW_KEYWORDS.some(k => lower.includes(k))) return 0.20 + Math.random() * 0.15;
  return 0.05 + Math.random() * 0.10;
}

export function scoreTextUrgency(text: string): number {
  let score = 0;
  if (text === text.toUpperCase() && text.length > 10) score += 0.4;
  const exclamations = (text.match(/!/g) || []).length;
  score += Math.min(exclamations * 0.15, 0.45);
  if (/URGENT|SOS|MAYDAY|HELP ME|PLEASE HELP/i.test(text)) score += 0.3;
  return Math.min(score, 1.0);
}

// Zone cell size in degrees (~2.2km at equator)
export const CELL_SIZE = 0.02;

// Returns the zone center for a given coordinate
export function coordToZoneCenter(lat: number, lon: number): { lat: number; lon: number } {
  return {
    lat: Math.round(lat / CELL_SIZE) * CELL_SIZE,
    lon: Math.round(lon / CELL_SIZE) * CELL_SIZE,
  };
}

// Generates simulated satellite observation based on distance from epicenter
export function simulateSatelliteObs(
  cellLat: number,
  cellLon: number,
  epicenterLat: number,
  epicenterLon: number,
  disasterType: string,
): SatelliteObsInput {
  const dist = Math.sqrt(
    Math.pow((cellLat - epicenterLat) * 111, 2) +
    Math.pow((cellLon - epicenterLon) * 111 * Math.cos((epicenterLat * Math.PI) / 180), 2),
  ); // km
  const proximity = Math.max(0, 1 - dist / 25); // 25km radius
  const noise = () => (Math.random() - 0.5) * 0.15;

  if (disasterType === "earthquake") {
    return {
      damageIndex: Math.min(1, proximity * 0.9 + noise()),
      ndviChange: Math.min(1, proximity * 0.4 + noise()),
      thermalAnomaly: Math.min(1, proximity * 0.3 + noise()),
      floodIndex: Math.min(1, proximity * 0.1 + noise()),
    };
  } else if (disasterType === "flood") {
    return {
      damageIndex: Math.min(1, proximity * 0.5 + noise()),
      ndviChange: Math.min(1, proximity * 0.7 + noise()),
      thermalAnomaly: Math.min(1, proximity * 0.05 + noise()),
      floodIndex: Math.min(1, proximity * 0.95 + noise()),
    };
  } else {
    // wildfire
    return {
      damageIndex: Math.min(1, proximity * 0.6 + noise()),
      ndviChange: Math.min(1, proximity * 0.85 + noise()),
      thermalAnomaly: Math.min(1, proximity * 0.95 + noise()),
      floodIndex: Math.min(1, proximity * 0.02 + noise()),
    };
  }
}

// Sample social media posts for simulation
const SAMPLE_POSTS: Record<string, string[]> = {
  earthquake: [
    "Buildings COLLAPSED on main street! People trapped inside! HELP!",
    "Strong shaking, walls cracked, we evacuated immediately",
    "My entire neighborhood is destroyed, no gas, no power",
    "Rescue teams needed urgently at city center!",
    "Minor damage here, just broken windows and some debris",
    "Aftershock felt, everyone getting out of buildings",
    "Hospital overwhelmed with injured people!!!",
    "Several buildings collapsed near the market, emergency crews on site",
    "We are safe but neighbors need help, debris blocking the road",
    "Power out across entire district, water supply cut off",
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
  ],
  wildfire: [
    "FIRE SPREADING FAST! Evacuate immediately!",
    "Entire hillside burning, homes destroyed",
    "Thick smoke everywhere, visibility near zero",
    "Fire crews fighting blaze near residential area",
    "My house is gone, fire moved too fast to save anything",
    "Smoke inhalation cases being treated at local clinic",
    "Fire containment line breached, mandatory evacuation order",
    "Some scorching but main fire front passed our area",
    "Air quality hazardous, stay indoors if possible",
    "Fire departments from 5 counties responding",
  ],
};
