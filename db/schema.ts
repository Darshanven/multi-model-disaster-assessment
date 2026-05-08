import {
  pgTable,
  serial,
  text,
  timestamp,
  real,
  integer,
  jsonb,
} from "drizzle-orm/pg-core";

export const damageZones = pgTable("damage_zones", {
  id: serial().primaryKey(),
  lat: real().notNull(),
  lon: real().notNull(),
  latMin: real("lat_min").notNull(),
  latMax: real("lat_max").notNull(),
  lonMin: real("lon_min").notNull(),
  lonMax: real("lon_max").notNull(),
  satelliteScore: real("satellite_score").default(0),
  socialScore: real("social_score").default(0),
  combinedScore: real("combined_score").default(0),
  weatherRiskScore: real("weather_risk_score").default(0),
  severity: text().default("none"),
  obsCount: integer("obs_count").default(0),
  postCount: integer("post_count").default(0),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const satelliteObs = pgTable("satellite_obs", {
  id: serial().primaryKey(),
  zoneId: integer("zone_id").references(() => damageZones.id),
  patchId: text("patch_id").notNull(),
  damageIndex: real("damage_index").notNull(),
  ndviChange: real("ndvi_change").notNull(),
  thermalAnomaly: real("thermal_anomaly").notNull(),
  floodIndex: real("flood_index").notNull(),
  metadata: jsonb().default({}),
  createdAt: timestamp("created_at").defaultNow(),
});

export const socialPosts = pgTable("social_posts", {
  id: serial().primaryKey(),
  zoneId: integer("zone_id").references(() => damageZones.id),
  lat: real().notNull(),
  lon: real().notNull(),
  content: text().notNull(),
  platform: text().default("twitter"),
  keywordScore: real("keyword_score").notNull(),
  urgencyScore: real("urgency_score").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const weatherCache = pgTable("weather_cache", {
  id: serial().primaryKey(),
  lat: real().notNull(),
  lon: real().notNull(),
  windSpeed: real("wind_speed"),
  precipitation: real(),
  temperature: real(),
  cloudCover: real("cloud_cover"),
  weatherCode: integer("weather_code"),
  weatherRisk: real("weather_risk"),
  fetchedAt: timestamp("fetched_at").defaultNow(),
});
