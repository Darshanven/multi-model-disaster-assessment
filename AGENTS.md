# AGENTS.md

## Project Overview

DisasterSense is a multi-modal disaster damage assessment system built on TanStack Start and deployed to Netlify. It fuses satellite imagery spectral indicators with geotagged social media signals to produce a real-time, prioritized damage severity map.

## Architecture

### Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | TanStack Start 1.167 (SSR/SPA hybrid) |
| Router | TanStack Router v1 with file-based routing |
| Build | Vite 7 |
| Styling | Tailwind CSS 4 |
| Map | Leaflet + react-leaflet (client-only, lazy-loaded) |
| Charts | Chart.js + react-chartjs-2 |
| Database | Netlify Database (Postgres) via Drizzle ORM @beta |
| Language | TypeScript 5.7 strict |
| Deployment | Netlify (functions via Vite plugin) |

### Key Directories

```
db/
  schema.ts          # Drizzle ORM schema: damage_zones, satellite_obs, social_posts
  index.ts           # Drizzle client (netlify-db adapter)
drizzle.config.ts    # Points migrations output to netlify/database/migrations/
netlify/database/migrations/  # Auto-generated SQL migrations (applied by Netlify at deploy)

src/
  lib/
    scoring.ts       # Core scoring algorithm: satellite score, social score, fusion
  routes/
    __root.tsx       # Root layout with top nav
    index.tsx        # Dashboard: simulation control + severity distribution
    map.tsx          # Interactive Leaflet damage map + data ingestion panel
    ablation.tsx     # Ablation study: charts + zone comparison table
    api/
      damage-zones.ts    # GET /api/damage-zones
      ingest-satellite.ts # POST /api/ingest-satellite
      ingest-social.ts   # POST /api/ingest-social
      simulate.ts        # POST /api/simulate
      ablation.ts        # GET /api/ablation
  components/
    DamageMap.tsx    # Leaflet map component (client-only via React.lazy)
  styles.css         # Tailwind + Leaflet CSS imports
```

### Data Model

**`damage_zones`** — Grid cells (0.02° × 0.02°, ~2.2km²)
- `lat`, `lon` — cell center
- `lat_min/max`, `lon_min/max` — cell bounds for rectangle rendering
- `satellite_score`, `social_score`, `combined_score` — 0–1 severity scores
- `severity` — text tier: critical / high / moderate / low / none
- `obs_count`, `post_count` — data richness indicators

**`satellite_obs`** — One record per satellite patch ingested
- `damage_index`, `ndvi_change`, `thermal_anomaly`, `flood_index` — raw spectral indicators (0–1)
- Linked to a `damage_zone` via `zone_id`

**`social_posts`** — One record per geotagged post
- `content` — raw text
- `keyword_score`, `urgency_score` — NLP-style scores derived at ingest time
- Linked to a `damage_zone` via `zone_id`

### Scoring Algorithm (`src/lib/scoring.ts`)

1. **Satellite score** = 0.40 × damage_index + 0.25 × ndvi_change + 0.20 × thermal_anomaly + 0.15 × flood_index (averaged across all obs in zone)
2. **Social score** = (0.65 × keyword_score + 0.35 × urgency_score) × volume_confidence (volume_confidence = min(n_posts/10, 1))
3. **Combined** = 0.60 × satellite_score + 0.40 × social_score; gracefully degrades when one modality is absent
4. **Severity tier** thresholds: ≥0.8 critical, ≥0.6 high, ≥0.4 moderate, ≥0.2 low, otherwise none

### Map Rendering

Leaflet is SSR-incompatible (uses browser globals). `DamageMap.tsx` is loaded via `React.lazy()` wrapped in a `mounted` guard in `map.tsx`. The dynamic import fires only after hydration, keeping leaflet out of the server bundle entirely.

### API Routes Pattern

All API routes live in `src/routes/api/` using TanStack Start's `server.handlers` pattern (not traditional Netlify Functions). Zone upsert logic: find zone by `(lat, lon)` center, insert if absent, then recompute scores after every ingestion.

## Conventions

- **Drizzle ORM @beta** must be used (not latest) — the Netlify DB adapter only exists on the beta release line
- **Migration output** must go to `netlify/database/migrations/` — set in `drizzle.config.ts`
- **No in-memory state** for persistence — always use the database
- **Score recomputation** happens synchronously at ingest time (acceptable for prototype scale)
- **`coordToZoneCenter`** in `scoring.ts` rounds coordinates to the nearest 0.02° grid cell — all zone lookups must use this function to ensure consistent keying

## Non-Obvious Decisions

- **60/40 satellite/social weighting** chosen to reflect that satellite imagery provides spatial completeness while social posts add real-time signal but are sparse
- **Volume-confidence scaling** for social score prevents a single alarmist post from dominating a zone; 10+ posts achieves full confidence
- **Grid cell size of 0.02°** (~2.2km) balances resolution with zone count for a 10×10 simulation grid (~100 zones)
- **Leaflet CSS imported in `styles.css`** so it is bundled by Vite rather than fetched from CDN at runtime
