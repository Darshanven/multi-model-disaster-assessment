CREATE TABLE "damage_zones" (
	"id" serial PRIMARY KEY,
	"lat" real NOT NULL,
	"lon" real NOT NULL,
	"lat_min" real NOT NULL,
	"lat_max" real NOT NULL,
	"lon_min" real NOT NULL,
	"lon_max" real NOT NULL,
	"satellite_score" real DEFAULT 0,
	"social_score" real DEFAULT 0,
	"combined_score" real DEFAULT 0,
	"severity" text DEFAULT 'none',
	"obs_count" integer DEFAULT 0,
	"post_count" integer DEFAULT 0,
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "satellite_obs" (
	"id" serial PRIMARY KEY,
	"zone_id" integer,
	"patch_id" text NOT NULL,
	"damage_index" real NOT NULL,
	"ndvi_change" real NOT NULL,
	"thermal_anomaly" real NOT NULL,
	"flood_index" real NOT NULL,
	"metadata" jsonb DEFAULT '{}',
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "social_posts" (
	"id" serial PRIMARY KEY,
	"zone_id" integer,
	"lat" real NOT NULL,
	"lon" real NOT NULL,
	"content" text NOT NULL,
	"platform" text DEFAULT 'twitter',
	"keyword_score" real NOT NULL,
	"urgency_score" real NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "satellite_obs" ADD CONSTRAINT "satellite_obs_zone_id_damage_zones_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "damage_zones"("id");--> statement-breakpoint
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_zone_id_damage_zones_id_fkey" FOREIGN KEY ("zone_id") REFERENCES "damage_zones"("id");