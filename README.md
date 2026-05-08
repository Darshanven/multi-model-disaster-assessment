# DisasterSense — Multi-Modal Damage Assessment

A real-time disaster damage assessment system that fuses **satellite imagery** spectral indicators with **geotagged social media signals** to produce a unified, prioritized damage severity map for rapid humanitarian response.

## What it does

1. **Dual-modality ingestion** — Accepts satellite patch observations (damage index, NDVI change, thermal anomaly, flood index) and geotagged social media posts (any text content) through REST API endpoints.

2. **Automated scoring pipeline** — Each geographic zone is scored independently by each modality, then fused via a weighted combination (60% satellite + 40% social). Scores drive severity tier classification: Critical / High / Moderate / Low / None.

3. **Interactive damage map** — A Leaflet.js map overlays color-coded damage zones. Click any zone to see per-modality breakdown. Filter by severity tier. Ingest new data directly from the map UI.

4. **Ablation study** — A dedicated analysis page compares satellite-only, social-only, and combined scores side-by-side with charts, scatter plots, and a zone-level table showing where each modality adds value.

5. **Simulation engine** — One-click simulation populates the database with a realistic disaster scenario (earthquake / flood / wildfire) using proximity-based satellite generation and a curated social media post bank.

## Key Technologies

| Layer | Technology |
|-------|-----------|
| Framework | TanStack Start (SSR) |
| Frontend | React 19, TanStack Router |
| Build | Vite 7 |
| Styling | Tailwind CSS 4 |
| Map | Leaflet + react-leaflet |
| Charts | Chart.js + react-chartjs-2 |
| Database | Netlify Database (Postgres) via Drizzle ORM |
| Language | TypeScript 5.7 (strict) |
| Deployment | Netlify |

## Running locally

```bash
npm install
netlify dev       # starts on http://localhost:8888
```

> Requires Netlify CLI and a linked Netlify site for the database to connect.

## API endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/damage-zones` | Fetch all zones with scores |
| `POST` | `/api/ingest-satellite` | Ingest a satellite patch observation |
| `POST` | `/api/ingest-social` | Ingest a geotagged social media post |
| `POST` | `/api/simulate` | Run a full simulation scenario |
| `GET` | `/api/ablation` | Fetch ablation study data |

### Ingest satellite example

```bash
curl -X POST http://localhost:8888/api/ingest-satellite \
  -H "Content-Type: application/json" \
  -d '{"lat":37.07,"lon":37.38,"damageIndex":0.85,"ndviChange":0.4,"thermalAnomaly":0.3,"floodIndex":0.05}'
```

### Ingest social post example

```bash
curl -X POST http://localhost:8888/api/ingest-social \
  -H "Content-Type: application/json" \
  -d '{"lat":37.07,"lon":37.38,"content":"Building COLLAPSED! People trapped inside SOS!","platform":"twitter"}'
```

### Run simulation example

```bash
curl -X POST http://localhost:8888/api/simulate \
  -H "Content-Type: application/json" \
  -d '{"disasterType":"earthquake","epicenterLat":37.07,"epicenterLon":37.38,"gridSize":10}'
```
