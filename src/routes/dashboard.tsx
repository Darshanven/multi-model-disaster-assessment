import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState, useEffect, useCallback, useRef } from "react";
import {
  AlertTriangle,
  Map,
  Play,
  RefreshCw,
  TrendingUp,
  Zap,
  Wind,
  Droplets,
  Thermometer,
  Cloud,
} from "lucide-react";

export const Route = createFileRoute("/dashboard")({
  component: Dashboard,
});

type Stats = {
  totalZones: number;
  criticalCount: number;
  highCount: number;
  moderateCount: number;
  lowCount: number;
};

type WeatherData = {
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

type SimConfig = {
  disasterType: "earthquake" | "flood" | "wildfire";
  epicenterLat: number;
  epicenterLon: number;
  gridSize: number;
};

const DISASTER_PRESETS = {
  earthquake: {
    label: "Earthquake",
    icon: "⚠️",
    description: "Structural collapse & building damage detection",
    epicenterLat: 37.07,
    epicenterLon: 37.38,
    region: "SE Türkiye",
  },
  flood: {
    label: "Flood",
    icon: "🌊",
    description: "Inundation mapping & floodwater extent",
    epicenterLat: 25.59,
    epicenterLon: 85.13,
    region: "Bihar, India",
  },
  wildfire: {
    label: "Wildfire",
    icon: "🔥",
    description: "Burn scar mapping & active fire perimeter",
    epicenterLat: 34.05,
    epicenterLon: -118.25,
    region: "Los Angeles, CA",
  },
};

function StatCard({
  label,
  value,
  icon: Icon,
  gradient,
}: {
  label: string;
  value: number | string;
  icon: React.ElementType;
  gradient: string;
}) {
  return (
    <div className="glass-panel p-5 rounded-2xl relative overflow-hidden group">
      <div className={`absolute -right-4 -top-4 w-24 h-24 rounded-full bg-gradient-to-br ${gradient} opacity-20 blur-2xl group-hover:opacity-40 transition-opacity duration-500`} />
      <div className="flex items-center gap-4 relative z-10">
        <div className={`p-3 rounded-xl bg-gradient-to-br ${gradient} bg-opacity-20 backdrop-blur-sm border border-white/10 shadow-lg`}>
          <Icon className="w-6 h-6 text-white drop-shadow-md" />
        </div>
        <div>
          <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-widest mb-0.5">{label}</p>
          <p className="text-3xl font-bold text-white tracking-tight">{value}</p>
        </div>
      </div>
    </div>
  );
}

function SeverityBar({ label, count, total, gradient }: { label: string; count: number; total: number; gradient: string }) {
  const pct = total > 0 ? (count / total) * 100 : 0;
  return (
    <div className="group">
      <div className="flex justify-between text-xs mb-2">
        <span className="text-slate-400 font-medium capitalize tracking-wide">{label}</span>
        <span className="text-slate-200 font-bold">{count}</span>
      </div>
      <div className="h-2.5 bg-slate-900/50 rounded-full overflow-hidden border border-white/5 shadow-inner">
        <div 
          className={`h-full bg-gradient-to-r ${gradient} rounded-full transition-all duration-1000 ease-out relative overflow-hidden`} 
          style={{ width: `${pct}%` }}
        >
          <div className="absolute top-0 left-0 w-full h-full bg-white/20 -skew-x-12 translate-x-[-100%] group-hover:translate-x-[200%] transition-transform duration-1000" />
        </div>
      </div>
    </div>
  );
}

function Dashboard() {
  const router = useRouter();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [simRunning, setSimRunning] = useState(false);
  const [simConfig, setSimConfig] = useState<SimConfig>({
    disasterType: "earthquake",
    epicenterLat: 37.07,
    epicenterLon: 37.38,
    gridSize: 10,
  });
  const [lastRun, setLastRun] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [secondsAgo, setSecondsAgo] = useState(0);
  const intervalRef = useRef<NodeJS.Timeout>();

  const fetchWeather = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/weather?lat=${simConfig.epicenterLat}&lon=${simConfig.epicenterLon}&disasterType=${simConfig.disasterType}`
      );
      if (res.ok) setWeather(await res.json());
    } catch { /* silent fail */ }
  }, [simConfig.epicenterLat, simConfig.epicenterLon, simConfig.disasterType]);

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch("/api/damage-zones");
      const data = await res.json();
      setStats(data.stats);
      setLastUpdated(new Date());
      setSecondsAgo(0);
    } catch {
      setError("Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    fetchStats();
    fetchWeather();
  }, [fetchStats, fetchWeather]);

  // Auto-refresh every 10 seconds
  useEffect(() => {
    intervalRef.current = setInterval(() => {
      fetchStats();
      fetchWeather();
    }, 10_000);
    return () => clearInterval(intervalRef.current);
  }, [fetchStats, fetchWeather]);

  // "X seconds ago" counter
  useEffect(() => {
    const t = setInterval(() => setSecondsAgo(s => s + 1), 1000);
    return () => clearInterval(t);
  }, [lastUpdated]);

  const runSimulation = async () => {
    setSimRunning(true);
    setError(null);
    setStats(null);
    try {
      const res = await fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...simConfig, clear: true }),
      });
      const data = await res.json();
      if (!data.success) throw new Error("Simulation failed");
      setLastRun(new Date().toLocaleTimeString());
      // Update weather from simulation response if available
      if (data.weather) setWeather(w => w ? { ...w, ...data.weather } : null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Simulation failed");
    } finally {
      setSimRunning(false);
      await Promise.all([fetchStats(), fetchWeather()]);
    }
  };

  const preset = DISASTER_PRESETS[simConfig.disasterType];

  return (
    <div className="max-w-6xl mx-auto px-6 py-12">
      {/* Header */}
      <div className="mb-10 flex flex-col items-center text-center max-w-2xl mx-auto">
        <h1 className="text-4xl md:text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-slate-100 to-slate-400 mb-4 tracking-tight">
          Damage Assessment Command
        </h1>
        <p className="text-slate-400 text-base leading-relaxed mb-3">
          Real-time multi-modal damage models fusing satellite imagery, social telemetry, and live weather conditions.
        </p>
        {lastUpdated && (
          <div className="flex items-center gap-1.5 glass-pill px-3 py-1 rounded-full text-xs text-slate-400">
            <RefreshCw className="w-3 h-3 animate-spin opacity-50" />
            Auto-refresh: updated {secondsAgo}s ago
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-5 mb-6">
        <StatCard label="Zones Assessed" value={stats?.totalZones ?? "—"} icon={Map} gradient="from-indigo-500 to-blue-500" />
        <StatCard label="Critical" value={stats?.criticalCount ?? "—"} icon={AlertTriangle} gradient="from-red-500 to-rose-600" />
        <StatCard label="High Severity" value={stats?.highCount ?? "—"} icon={TrendingUp} gradient="from-orange-500 to-amber-500" />
        <StatCard label="Moderate" value={stats?.moderateCount ?? "—"} icon={Zap} gradient="from-amber-400 to-yellow-500" />
      </div>

      {/* Live Weather Panel */}
      {weather && (
        <div className="glass-panel rounded-2xl p-5 mb-6 border border-sky-500/20 shadow-[0_0_25px_rgba(14,165,233,0.1)]">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-xl">{weather.icon}</span>
            <h3 className="text-sm font-bold uppercase tracking-widest text-sky-400">Live Weather · {weather.description}</h3>
            {weather.fromCache && <span className="ml-auto text-[10px] glass-pill px-2 py-0.5 rounded-full text-slate-500">cached</span>}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10 border border-blue-500/20">
                <Wind className="w-4 h-4 text-blue-400" />
              </div>
              <div>
                <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Wind</p>
                <p className="text-white font-bold">{weather.windSpeed.toFixed(1)} m/s</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                <Droplets className="w-4 h-4 text-emerald-400" />
              </div>
              <div>
                <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Precip</p>
                <p className="text-white font-bold">{weather.precipitation.toFixed(1)} mm/h</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-orange-500/10 border border-orange-500/20">
                <Thermometer className="w-4 h-4 text-orange-400" />
              </div>
              <div>
                <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Temp</p>
                <p className="text-white font-bold">{weather.temperature.toFixed(1)}°C</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-500/10 border border-purple-500/20">
                <Cloud className="w-4 h-4 text-purple-400" />
              </div>
              <div>
                <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Weather Risk</p>
                <p className={`font-bold ${weather.weatherRisk >= 0.6 ? 'text-red-400' : weather.weatherRisk >= 0.3 ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {(weather.weatherRisk * 100).toFixed(0)}%
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Simulation control */}
        <div className="lg:col-span-2 glass-panel p-8 rounded-2xl flex flex-col">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-orange-500/20 rounded-lg border border-orange-500/30">
              <Play className="w-5 h-5 text-orange-400" />
            </div>
            <h2 className="text-xl font-bold text-white tracking-tight">Simulation Control</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            {(Object.entries(DISASTER_PRESETS) as Array<[keyof typeof DISASTER_PRESETS, typeof DISASTER_PRESETS[keyof typeof DISASTER_PRESETS]]>).map(
              ([type, p]) => (
                <button
                  key={type}
                  onClick={() =>
                    setSimConfig(c => ({
                      ...c,
                      disasterType: type,
                      epicenterLat: p.epicenterLat,
                      epicenterLon: p.epicenterLon,
                    }))
                  }
                  className={`relative p-5 rounded-xl border text-left transition-all duration-300 overflow-hidden ${
                    simConfig.disasterType === type
                      ? "border-orange-500/50 bg-orange-500/10 shadow-[0_0_20px_rgba(249,115,22,0.15)]"
                      : "border-white/5 bg-slate-800/30 hover:bg-slate-800/60 hover:border-white/10"
                  }`}
                >
                  <div className="text-2xl mb-2">{p.icon}</div>
                  <div className="text-sm font-bold text-white mb-0.5">{p.label}</div>
                  <div className="text-xs text-slate-400">{p.region}</div>
                  {simConfig.disasterType === type && (
                    <div className="absolute top-0 right-0 w-16 h-16 bg-orange-500/20 blur-xl rounded-full translate-x-1/2 -translate-y-1/2" />
                  )}
                </button>
              )
            )}
          </div>

          <div className="glass-pill rounded-xl p-5 mb-8 text-sm flex-1">
            <div className="text-slate-300 mb-5 font-medium">{preset.description}</div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold tracking-wider">Epicenter Lat</span>
                <input
                  type="number"
                  value={simConfig.epicenterLat}
                  step="0.01"
                  onChange={e => setSimConfig(c => ({ ...c, epicenterLat: parseFloat(e.target.value) }))}
                  className="block w-full mt-1.5 bg-slate-900/50 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:ring-2 focus:ring-orange-500/50 focus:border-transparent outline-none transition-all"
                />
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold tracking-wider">Epicenter Lon</span>
                <input
                  type="number"
                  value={simConfig.epicenterLon}
                  step="0.01"
                  onChange={e => setSimConfig(c => ({ ...c, epicenterLon: parseFloat(e.target.value) }))}
                  className="block w-full mt-1.5 bg-slate-900/50 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:ring-2 focus:ring-orange-500/50 focus:border-transparent outline-none transition-all"
                />
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold tracking-wider">Grid Size (NxN)</span>
                <input
                  type="number"
                  value={simConfig.gridSize}
                  min="5"
                  max="15"
                  onChange={e => setSimConfig(c => ({ ...c, gridSize: parseInt(e.target.value) }))}
                  className="block w-full mt-1.5 bg-slate-900/50 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:ring-2 focus:ring-orange-500/50 focus:border-transparent outline-none transition-all"
                />
              </div>
              <div className="flex flex-col justify-end">
                <div className="text-[11px] text-slate-400 bg-slate-900/50 px-3 py-2 rounded-lg border border-white/5">
                  <strong className="text-white">{simConfig.gridSize * simConfig.gridSize}</strong> zones<br />
                  <span className="opacity-80">~{(simConfig.gridSize * 2.2).toFixed(0)}km² area</span>
                </div>
              </div>
            </div>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" /> {error}
            </div>
          )}

          <div className="flex items-center justify-between mt-auto">
            <div className="flex gap-4">
              <button
                onClick={runSimulation}
                disabled={simRunning}
                className="group relative flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-orange-600 to-orange-500 hover:from-orange-500 hover:to-orange-400 disabled:opacity-60 disabled:cursor-not-allowed rounded-xl text-white font-bold tracking-wide transition-all shadow-[0_0_20px_rgba(249,115,22,0.3)] hover:shadow-[0_0_30px_rgba(249,115,22,0.5)] overflow-hidden"
              >
                <div className="absolute inset-0 w-full h-full bg-white/20 -skew-x-12 translate-x-[-150%] group-hover:translate-x-[150%] transition-transform duration-700" />
                {simRunning ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5 fill-current" />}
                {simRunning ? "SIMULATING..." : "RUN SIMULATION"}
              </button>

              <a
                href="/map"
                className="flex items-center gap-2 px-6 py-3 glass-pill hover:bg-white/10 rounded-xl text-white font-bold tracking-wide transition-all"
              >
                <Map className="w-5 h-5" />
                VIEW MAP
              </a>
            </div>
            {lastRun && (
              <div className="text-xs text-slate-500 font-medium">
                Last updated: <span className="text-slate-400">{lastRun}</span>
              </div>
            )}
          </div>
        </div>

        {/* Severity distribution */}
        <div className="glass-panel p-8 rounded-2xl flex flex-col">
          <div className="flex items-center gap-3 mb-8">
            <div className="p-2 bg-yellow-500/20 rounded-lg border border-yellow-500/30">
              <AlertTriangle className="w-5 h-5 text-yellow-400" />
            </div>
            <h2 className="text-xl font-bold text-white tracking-tight">Severity Tiers</h2>
          </div>
          
          {stats && stats.totalZones > 0 ? (
            <div className="space-y-6 flex-1 flex flex-col justify-center">
              <SeverityBar label="Critical" count={stats.criticalCount} total={stats.totalZones} gradient="from-red-600 to-rose-500" />
              <SeverityBar label="High" count={stats.highCount} total={stats.totalZones} gradient="from-orange-500 to-amber-500" />
              <SeverityBar label="Moderate" count={stats.moderateCount} total={stats.totalZones} gradient="from-amber-400 to-yellow-500" />
              <SeverityBar label="Low" count={stats.lowCount} total={stats.totalZones} gradient="from-emerald-500 to-green-500" />
              <SeverityBar
                label="None"
                count={stats.totalZones - stats.criticalCount - stats.highCount - stats.moderateCount - stats.lowCount}
                total={stats.totalZones}
                gradient="from-slate-600 to-slate-500"
              />
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 border border-dashed border-white/10 rounded-xl">
              <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center mb-3">
                {loading ? <RefreshCw className="w-5 h-5 text-slate-400 animate-spin" /> : <Map className="w-5 h-5 text-slate-500" />}
              </div>
              <p className="text-slate-400 text-sm font-medium">
                {loading ? "Loading telemetry..." : "No data available."}
              </p>
              {!loading && <p className="text-slate-500 text-xs mt-1">Run a simulation to generate a heatmap.</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
