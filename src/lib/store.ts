/**
 * In-memory store — replaces the PostgreSQL database entirely.
 * Data lives for the lifetime of the dev server process.
 * No env vars, no accounts, no setup needed.
 */

export type DamageZone = {
  id: number;
  lat: number;
  lon: number;
  latMin: number;
  latMax: number;
  lonMin: number;
  lonMax: number;
  satelliteScore: number;
  socialScore: number;
  combinedScore: number;
  weatherRiskScore: number;
  severity: string;
  obsCount: number;
  postCount: number;
  updatedAt: Date;
};

export type SatelliteObs = {
  id: number;
  zoneId: number;
  patchId: string;
  damageIndex: number;
  ndviChange: number;
  thermalAnomaly: number;
  floodIndex: number;
  createdAt: Date;
};

export type SocialPost = {
  id: number;
  zoneId: number;
  lat: number;
  lon: number;
  content: string;
  platform: string;
  keywordScore: number;
  urgencyScore: number;
  createdAt: Date;
};

export type WeatherEntry = {
  lat: number;
  lon: number;
  windSpeed: number;
  precipitation: number;
  temperature: number;
  cloudCover: number;
  weatherCode: number;
  weatherRisk: number;
  fetchedAt: Date;
};

class InMemoryStore {
  private zones: Map<number, DamageZone> = new Map();
  private satObs: Map<number, SatelliteObs> = new Map();
  private socialPosts: Map<number, SocialPost> = new Map();
  private weatherCache: WeatherEntry[] = [];
  private nextId = { zone: 1, sat: 1, social: 1 };

  // ── Zone operations ──────────────────────────────────────────────

  getZones(): DamageZone[] {
    return [...this.zones.values()].sort((a, b) => b.combinedScore - a.combinedScore);
  }

  getZoneByCoord(lat: number, lon: number): DamageZone | undefined {
    return [...this.zones.values()].find(z => Math.abs(z.lat - lat) < 0.001 && Math.abs(z.lon - lon) < 0.001);
  }

  insertZone(data: Omit<DamageZone, 'id' | 'satelliteScore' | 'socialScore' | 'combinedScore' | 'weatherRiskScore' | 'severity' | 'obsCount' | 'postCount' | 'updatedAt'>): DamageZone {
    const zone: DamageZone = {
      ...data,
      id: this.nextId.zone++,
      satelliteScore: 0,
      socialScore: 0,
      combinedScore: 0,
      weatherRiskScore: 0,
      severity: 'none',
      obsCount: 0,
      postCount: 0,
      updatedAt: new Date(),
    };
    this.zones.set(zone.id, zone);
    return zone;
  }

  updateZone(id: number, updates: Partial<DamageZone>) {
    const zone = this.zones.get(id);
    if (zone) this.zones.set(id, { ...zone, ...updates, updatedAt: new Date() });
  }

  clearZones() { this.zones.clear(); this.nextId.zone = 1; }

  // ── Satellite Obs ────────────────────────────────────────────────

  insertSatObs(data: Omit<SatelliteObs, 'id' | 'createdAt'>): SatelliteObs {
    const obs: SatelliteObs = { ...data, id: this.nextId.sat++, createdAt: new Date() };
    this.satObs.set(obs.id, obs);
    return obs;
  }

  getSatObsByZone(zoneId: number): SatelliteObs[] {
    return [...this.satObs.values()].filter(o => o.zoneId === zoneId);
  }

  getRecentSatObs(limit = 10): SatelliteObs[] {
    return [...this.satObs.values()].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limit);
  }

  clearSatObs() { this.satObs.clear(); this.nextId.sat = 1; }

  // ── Social Posts ─────────────────────────────────────────────────

  insertSocialPost(data: Omit<SocialPost, 'id' | 'createdAt'>): SocialPost {
    const post: SocialPost = { ...data, id: this.nextId.social++, createdAt: new Date() };
    this.socialPosts.set(post.id, post);
    return post;
  }

  getSocialPostsByZone(zoneId: number): SocialPost[] {
    return [...this.socialPosts.values()].filter(p => p.zoneId === zoneId);
  }

  getRecentSocialPosts(limit = 10): SocialPost[] {
    return [...this.socialPosts.values()].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limit);
  }

  clearSocialPosts() { this.socialPosts.clear(); this.nextId.social = 1; }

  clearAll() { this.clearZones(); this.clearSatObs(); this.clearSocialPosts(); }

  // ── Weather cache ────────────────────────────────────────────────

  getWeatherCache(lat: number, lon: number, maxAgeMs: number): WeatherEntry | undefined {
    const cutoff = Date.now() - maxAgeMs;
    return this.weatherCache
      .filter(w => Math.abs(w.lat - lat) < 0.01 && Math.abs(w.lon - lon) < 0.01 && w.fetchedAt.getTime() > cutoff)
      .sort((a, b) => b.fetchedAt.getTime() - a.fetchedAt.getTime())[0];
  }

  setWeatherCache(entry: WeatherEntry) {
    this.weatherCache.push(entry);
    // keep last 100 entries max
    if (this.weatherCache.length > 100) this.weatherCache = this.weatherCache.slice(-100);
  }

  // ── Stats ────────────────────────────────────────────────────────

  getStats() {
    const zones = this.getZones();
    return {
      totalZones: zones.length,
      criticalCount: zones.filter(z => z.severity === 'critical').length,
      highCount: zones.filter(z => z.severity === 'high').length,
      moderateCount: zones.filter(z => z.severity === 'moderate').length,
      lowCount: zones.filter(z => z.severity === 'low').length,
    };
  }
}

// Singleton — shared across all API route handlers in the same process
export const store = new InMemoryStore();
