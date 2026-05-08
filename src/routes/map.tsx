import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useCallback, lazy, Suspense } from "react";
import { RefreshCw, Plus, Satellite, MessageSquare, X, Zap, TrendingUp, Navigation, Wind, Droplets, Thermometer } from "lucide-react";

const DamageMap = lazy(() => import("../components/DamageMap.js"));

export const Route = createFileRoute("/map")({
  component: MapPage,
});

export type DamageZone = {
  id: number;
  lat: number;
  lon: number;
  latMin: number;
  latMax: number;
  lonMin: number;
  lonMax: number;
  satelliteScore: number | null;
  socialScore: number | null;
  combinedScore: number | null;
  severity: string | null;
  obsCount: number | null;
  postCount: number | null;
};

type IngestForm = {
  type: "satellite" | "social";
  lat: string;
  lon: string;
  // satellite fields
  damageIndex: string;
  ndviChange: string;
  thermalAnomaly: string;
  floodIndex: string;
  // social fields
  content: string;
  platform: string;
};

const EMPTY_FORM: IngestForm = {
  type: "satellite",
  lat: "37.07",
  lon: "37.38",
  damageIndex: "0.7",
  ndviChange: "0.4",
  thermalAnomaly: "0.2",
  floodIndex: "0.1",
  content: "",
  platform: "twitter",
};

function InputField({
  label,
  name,
  value,
  onChange,
  type = "text",
  step,
  min,
  max,
  placeholder,
}: {
  label: string;
  name: keyof IngestForm;
  value: string;
  onChange: (name: keyof IngestForm, val: string) => void;
  type?: string;
  step?: string;
  min?: string;
  max?: string;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="block text-[11px] font-bold tracking-wider uppercase text-slate-400 mb-1.5">{label}</label>
      <input
        type={type}
        value={value}
        step={step}
        min={min}
        max={max}
        placeholder={placeholder}
        onChange={e => onChange(name, e.target.value)}
        className="w-full bg-slate-900/50 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-orange-500/50 transition-all"
      />
    </div>
  );
}

function MapPage() {
  const [mounted, setMounted] = useState(false);
  const [zones, setZones] = useState<DamageZone[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPanel, setShowPanel] = useState(false);
  const [form, setForm] = useState<IngestForm>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [submitMsg, setSubmitMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [filterSeverity, setFilterSeverity] = useState<string>("all");
  const [selectedZone, setSelectedZone] = useState<DamageZone | null>(null);
  const [recentEvents, setRecentEvents] = useState<{
    satellite: any[];
    social: any[];
  }>({ satellite: [], social: [] });
  const [realtime, setRealtime] = useState(false);
  const [dispatching, setDispatching] = useState(false);
  const [weather, setWeather] = useState<any | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const fetchZones = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/damage-zones?limit=500");
      const data = await res.json();
      setZones(data.zones ?? []);
      setRecentEvents(data.recentEvents ?? { satellite: [], social: [] });
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchWeather = useCallback(async (lat: number, lon: number) => {
    try {
      const res = await fetch(`/api/weather?lat=${lat}&lon=${lon}`);
      if (res.ok) setWeather(await res.json());
    } catch { /* silent */ }
  }, []);

  useEffect(() => {
    fetchZones();
    const interval = setInterval(fetchZones, realtime ? 5_000 : 30_000);
    return () => clearInterval(interval);
  }, [fetchZones, realtime]);

  // Fetch weather when center changes
  useEffect(() => {
    fetchWeather(centerLat, centerLon);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setField = (name: keyof IngestForm, val: string) => {
    setForm(f => ({ ...f, [name]: val }));
  };

  const submitIngestion = async () => {
    setSubmitting(true);
    setSubmitMsg(null);
    try {
      const endpoint = form.type === "satellite" ? "/api/ingest-satellite" : "/api/ingest-social";
      const payload =
        form.type === "satellite"
          ? {
              lat: parseFloat(form.lat),
              lon: parseFloat(form.lon),
              damageIndex: parseFloat(form.damageIndex),
              ndviChange: parseFloat(form.ndviChange),
              thermalAnomaly: parseFloat(form.thermalAnomaly),
              floodIndex: parseFloat(form.floodIndex),
            }
          : {
              lat: parseFloat(form.lat),
              lon: parseFloat(form.lon),
              content: form.content,
              platform: form.platform,
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("Ingestion failed");

      setSubmitMsg({ type: "success", text: "Data ingested successfully" });
      await fetchZones();
    } catch {
      setSubmitMsg({ type: "error", text: "Failed to ingest data" });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredZones = filterSeverity === "all"
    ? zones
    : zones.filter(z => z.severity === filterSeverity);

  const centerLat = zones.length > 0
    ? zones.reduce((s, z) => s + z.lat, 0) / zones.length
    : 37.07;
  const centerLon = zones.length > 0
    ? zones.reduce((s, z) => s + z.lon, 0) / zones.length
    : 37.38;

  return (
    <div className="flex h-[calc(100vh-65px)]">
      {/* Map */}
      <div className="flex-1 relative bg-slate-950">
        {mounted ? (
          <Suspense fallback={<div className="flex items-center justify-center h-full text-slate-500">Loading map…</div>}>
            <DamageMap
              zones={filteredZones}
              onZoneClick={setSelectedZone}
              centerLat={centerLat}
              centerLon={centerLon}
              dispatching={dispatching}
            />
          </Suspense>
        ) : (
          <div className="flex items-center justify-center h-full text-slate-500">
            Initializing map…
          </div>
        )}

        {/* Map toolbar */}
        <div className="absolute top-4 left-4 z-[1000] flex gap-2">
          <button
            onClick={fetchZones}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 glass-pill hover:bg-white/10 rounded-lg text-white text-sm transition-all shadow-lg"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-orange-400" : ""}`} />
            Refresh
          </button>
          <button
            onClick={() => setRealtime(v => !v)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-white text-sm transition-all shadow-lg ${
              realtime ? "bg-red-500/20 border border-red-500/50 text-red-300" : "glass-pill hover:bg-white/10 border border-white/5"
            }`}
          >
            <Zap className={`w-4 h-4 ${realtime ? "animate-pulse" : "opacity-70"}`} />
            {realtime ? "Real-time ON" : "Real-time OFF"}
          </button>
          <select
            value={filterSeverity}
            onChange={e => setFilterSeverity(e.target.value)}
            className="px-3 py-2 glass-pill hover:bg-white/10 rounded-lg text-white text-sm shadow-lg focus:outline-none appearance-none cursor-pointer"
          >
            <option value="all" className="bg-slate-900">All Severities</option>
            <option value="critical" className="bg-slate-900">Critical only</option>
            <option value="high" className="bg-slate-900">High only</option>
            <option value="moderate" className="bg-slate-900">Moderate only</option>
            <option value="low" className="bg-slate-900">Low only</option>
          </select>
          <button
            onClick={() => setDispatching(v => !v)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-white text-sm transition-all shadow-lg ${
              dispatching ? "bg-blue-500/20 border border-blue-500/50 text-blue-300 shadow-[0_0_15px_rgba(59,130,246,0.3)]" : "glass-pill hover:bg-white/10 border border-white/5"
            }`}
          >
            <Navigation className={`w-4 h-4 ${dispatching ? "animate-pulse" : "opacity-70"}`} />
            {dispatching ? "DISPATCH ACTIVE" : "Dispatch Teams"}
          </button>
          <button
            onClick={() => setShowPanel(v => !v)}
            className="flex items-center gap-1.5 px-3 py-2 bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-500 hover:to-amber-400 shadow-[0_0_15px_rgba(249,115,22,0.3)] rounded-lg text-white text-sm font-medium transition-all"
          >
            <Plus className="w-4 h-4" />
            Ingest Data
          </button>
        </div>

        {/* Weather overlay widget */}
        {weather && (
          <div className="absolute top-4 right-4 z-[1000] glass-panel rounded-xl p-3 shadow-xl border border-sky-500/20 min-w-[180px]">
            <div className="flex items-center gap-1.5 mb-2">
              <span className="text-base">{weather.icon}</span>
              <span className="text-[10px] text-sky-400 font-bold uppercase tracking-wider">Live Weather</span>
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-1 text-slate-400"><Wind className="w-3 h-3" /> Wind</div>
                <span className="text-white font-bold">{weather.windSpeed.toFixed(1)} m/s</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-1 text-slate-400"><Droplets className="w-3 h-3" /> Precip</div>
                <span className="text-white font-bold">{weather.precipitation.toFixed(1)} mm/h</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-1 text-slate-400"><Thermometer className="w-3 h-3" /> Temp</div>
                <span className="text-white font-bold">{weather.temperature.toFixed(1)}°C</span>
              </div>
              <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between">
                <span className="text-slate-500 text-[10px]">Weather Risk</span>
                <span className={`font-bold text-xs ${weather.weatherRisk >= 0.6 ? 'text-red-400' : weather.weatherRisk >= 0.3 ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {(weather.weatherRisk * 100).toFixed(0)}%
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Zone count badge */}
        <div className={`absolute z-[1000] glass-pill rounded-lg px-3 py-2 text-xs font-medium text-slate-300 shadow-lg ${weather ? 'top-[220px] right-4' : 'top-4 right-4'}`}>
          <span className="text-white font-bold">{filteredZones.length}</span> zones shown
        </div>
      </div>

      {/* Sidebars */}
      <div className="flex flex-col border-l border-white/10 w-80 glass-panel shadow-2xl relative z-[1010]">
        {/* Live Stream / Events */}
        <div className="flex-1 overflow-y-auto p-5 border-b border-white/5 scrollbar-thin">
          <h3 className="text-sm font-bold tracking-wide uppercase text-slate-200 mb-5 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-orange-400" />
            Live Data Stream
          </h3>
          <div className="space-y-3">
            {[...recentEvents.satellite, ...recentEvents.social]
              .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
              .slice(0, 15)
              .map((event, i) => (
                <div key={i} className="bg-slate-800/40 rounded-xl p-3 border border-white/5 shadow-sm hover:border-white/10 transition-colors animate-in fade-in slide-in-from-right-2 duration-500">
                  <div className="flex items-center justify-between mb-2">
                    <span className={`text-[9px] uppercase font-bold tracking-widest px-2 py-0.5 rounded-full ${
                      event.patchId ? "bg-blue-500/20 text-blue-300 border border-blue-500/30" : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                    }`}>
                      {event.patchId ? "Satellite" : "Social Post"}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {new Date(event.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                    {event.content || `New multispectral observation: Damage Index ${(event.damageIndex * 100).toFixed(0)}%`}
                  </p>
                </div>
              ))}
            {recentEvents.satellite.length === 0 && recentEvents.social.length === 0 && (
              <div className="text-center py-10 text-slate-500 text-xs italic">
                Waiting for incoming telemetry...
              </div>
            )}
          </div>
        </div>

        {/* Selected zone details */}
        {selectedZone && (
          <div className="p-5 bg-slate-900/60 backdrop-blur-md border-t border-white/10 shadow-[0_-10px_30px_rgba(0,0,0,0.2)]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold tracking-wide uppercase text-white flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full ${
                  selectedZone.severity === "critical" ? "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]" :
                  selectedZone.severity === "high" ? "bg-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.8)]" :
                  selectedZone.severity === "moderate" ? "bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.8)]" :
                  selectedZone.severity === "low" ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.8)]" :
                  "bg-slate-500"
                }`} />
                {selectedZone.severity || "Unknown"} Zone
              </h3>
              <button onClick={() => setSelectedZone(null)} className="p-1 hover:bg-white/10 rounded-full transition-colors">
                <X className="w-4 h-4 text-slate-400 hover:text-white" />
              </button>
            </div>
            <div className="space-y-4 text-sm">
              <div className="text-slate-400 text-[11px] font-mono tracking-wider bg-black/20 p-2 rounded-lg border border-white/5 inline-block mb-1">
                {selectedZone.lat.toFixed(4)}°N, {selectedZone.lon.toFixed(4)}°E
              </div>
              <ScoreBar label="Satellite" value={selectedZone.satelliteScore ?? 0} color="from-blue-600 to-blue-400" />
              <ScoreBar label="Social" value={selectedZone.socialScore ?? 0} color="from-emerald-600 to-emerald-400" />
              <ScoreBar label="Combined" value={selectedZone.combinedScore ?? 0} color="from-orange-600 to-amber-400" />
            </div>
          </div>
        )}
      </div>

      {/* Ingestion panel */}
      {showPanel && (
        <div className="w-80 glass-panel border-l border-white/10 p-6 overflow-y-auto z-[1020] shadow-[-10px_0_30px_rgba(0,0,0,0.3)]">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-sm font-bold tracking-wide uppercase text-white">Manual Ingest</h3>
            <button onClick={() => setShowPanel(false)} className="p-1 hover:bg-white/10 rounded-full transition-colors">
              <X className="w-4 h-4 text-slate-400 hover:text-white" />
            </button>
          </div>

          {/* Type toggle */}
          <div className="flex gap-2 mb-6 bg-slate-900/50 p-1 rounded-xl border border-white/5">
            <button
              onClick={() => setField("type", "satellite")}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold tracking-wide transition-all ${
                form.type === "satellite" ? "bg-blue-500/20 text-blue-300 shadow-inner border border-blue-500/30" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Satellite className="w-3.5 h-3.5" />
              SATELLITE
            </button>
            <button
              onClick={() => setField("type", "social")}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold tracking-wide transition-all ${
                form.type === "social" ? "bg-emerald-500/20 text-emerald-300 shadow-inner border border-emerald-500/30" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              SOCIAL
            </button>
          </div>

          <div className="space-y-4">
            <InputField label="Latitude" name="lat" value={form.lat} onChange={setField} type="number" step="0.01" />
            <InputField label="Longitude" name="lon" value={form.lon} onChange={setField} type="number" step="0.01" />

            {form.type === "satellite" ? (
              <div className="p-4 bg-blue-900/10 rounded-xl border border-blue-500/10 space-y-3">
                <InputField label="Damage Index (0–1)" name="damageIndex" value={form.damageIndex} onChange={setField} type="number" step="0.05" min="0" max="1" />
                <InputField label="NDVI Change (0–1)" name="ndviChange" value={form.ndviChange} onChange={setField} type="number" step="0.05" min="0" max="1" />
                <InputField label="Thermal Anomaly (0–1)" name="thermalAnomaly" value={form.thermalAnomaly} onChange={setField} type="number" step="0.05" min="0" max="1" />
                <InputField label="Flood Index (0–1)" name="floodIndex" value={form.floodIndex} onChange={setField} type="number" step="0.05" min="0" max="1" />
              </div>
            ) : (
              <div className="p-4 bg-emerald-900/10 rounded-xl border border-emerald-500/10 space-y-3">
                <div>
                  <label className="block text-[11px] font-bold tracking-wider uppercase text-slate-400 mb-1.5">Post Content</label>
                  <textarea
                    value={form.content}
                    onChange={e => setField("content", e.target.value)}
                    placeholder="Building collapsed! People trapped…"
                    rows={4}
                    className="w-full bg-slate-900/50 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/50 resize-none transition-all"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold tracking-wider uppercase text-slate-400 mb-1.5">Platform</label>
                  <select
                    value={form.platform}
                    onChange={e => setField("platform", e.target.value)}
                    className="w-full bg-slate-900/50 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/50 transition-all appearance-none cursor-pointer"
                  >
                    <option value="twitter">Twitter/X</option>
                    <option value="instagram">Instagram</option>
                    <option value="facebook">Facebook</option>
                    <option value="reddit">Reddit</option>
                  </select>
                </div>
              </div>
            )}

            {submitMsg && (
              <div
                className={`p-3 rounded-lg text-xs font-medium text-center ${
                  submitMsg.type === "success"
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                    : "bg-red-500/20 text-red-300 border border-red-500/30"
                }`}
              >
                {submitMsg.text}
              </div>
            )}

            <button
              onClick={submitIngestion}
              disabled={submitting}
              className={`w-full py-3 mt-4 disabled:opacity-60 rounded-xl text-white text-sm font-bold tracking-wide transition-all shadow-lg flex items-center justify-center gap-2 ${
                form.type === "satellite" 
                  ? "bg-gradient-to-r from-blue-600 to-indigo-500 hover:from-blue-500 hover:to-indigo-400 shadow-[0_0_15px_rgba(59,130,246,0.3)]" 
                  : "bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 shadow-[0_0_15px_rgba(16,185,129,0.3)]"
              }`}
            >
              {submitting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              {submitting ? "INGESTING…" : "SUBMIT TELEMETRY"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ScoreBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="flex justify-between text-[11px] uppercase font-bold tracking-wider mb-1.5">
        <span className="text-slate-400">{label}</span>
        <span className="text-white">{(value * 100).toFixed(1)}%</span>
      </div>
      <div className="h-1.5 bg-slate-900/60 rounded-full overflow-hidden border border-white/5 shadow-inner">
        <div className={`h-full bg-gradient-to-r ${color} rounded-full`} style={{ width: `${value * 100}%` }} />
      </div>
    </div>
  );
}
