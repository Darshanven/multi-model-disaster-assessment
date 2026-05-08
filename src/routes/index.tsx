import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Activity, Satellite, MessageSquare, AlertTriangle, Globe } from "lucide-react";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/")({
  component: LandingPage,
});

function LandingPage() {
  const [tickerEvents, setTickerEvents] = useState<any[]>([]);

  useEffect(() => {
    const fetchEvents = async () => {
      try {
        const res = await fetch("/api/damage-zones?limit=100");
        const data = await res.json();
        const events = [...(data.recentEvents?.satellite || []), ...(data.recentEvents?.social || [])]
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .slice(0, 8);
        setTickerEvents(events);
      } catch (e) {
        console.error("Failed to fetch ticker events", e);
      }
    };
    fetchEvents();
    const interval = setInterval(fetchEvents, 15_000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-[calc(100vh-65px)] bg-slate-950 relative overflow-hidden flex flex-col">
      {/* Background elements */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-5xl h-[500px] bg-orange-500/10 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute -top-40 -right-40 w-96 h-96 bg-blue-500/10 blur-[100px] rounded-full pointer-events-none" />
      <div className="absolute top-40 -left-40 w-96 h-96 bg-emerald-500/10 blur-[100px] rounded-full pointer-events-none" />

      {/* Live Ticker */}
      <div className="w-full bg-red-900/40 border-b border-red-500/30 overflow-hidden relative z-10 flex items-center h-10 shadow-[0_0_15px_rgba(239,68,68,0.2)]">
        <div className="bg-red-600 px-4 h-full flex items-center justify-center font-bold text-[11px] uppercase tracking-widest text-white shrink-0 shadow-lg z-20">
          <span className="flex items-center gap-2"><Activity className="w-3.5 h-3.5 animate-pulse" /> LIVE ALERTS</span>
        </div>
        <div className="flex-1 overflow-hidden relative h-full flex items-center">
          <div className="flex items-center gap-8 pl-4 text-xs font-mono text-red-200 whitespace-nowrap animate-marquee">
            {tickerEvents.length > 0 ? [...tickerEvents, ...tickerEvents, ...tickerEvents].map((e, i) => (
              <span key={i} className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                {e.content || `Multi-spectral anomaly detected: ${(e.damageIndex * 100).toFixed(0)}% Damage Index`}
              </span>
            )) : (
              <span>Standing by for incoming telemetry... System nominal.</span>
            )}
          </div>
        </div>
      </div>

      {/* Hero Content */}
      <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-20 relative z-10">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass-pill text-xs font-bold text-orange-400 mb-8 border border-orange-500/30 uppercase tracking-widest">
          <Globe className="w-4 h-4" /> Global Coverage
        </div>
        
        <h1 className="text-5xl md:text-7xl font-extrabold text-white tracking-tight max-w-4xl leading-tight mb-6">
          Real-Time Disaster <br/>
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-400 via-amber-400 to-yellow-500">Fusion Engine</span>
        </h1>
        
        <p className="text-lg md:text-xl text-slate-400 max-w-2xl mb-12 leading-relaxed">
          Uniting orbital satellite imagery with ground-level social telemetry to deliver instant, actionable damage assessments when every second counts.
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-4">
          <Link
            to="/dashboard"
            className="flex items-center justify-center gap-2 px-8 py-4 bg-gradient-to-r from-orange-600 to-amber-500 hover:from-orange-500 hover:to-amber-400 text-white font-bold rounded-xl transition-all shadow-[0_0_25px_rgba(249,115,22,0.4)] group"
          >
            Enter Command Center
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </Link>
          <Link
            to="/report"
            className="flex items-center justify-center gap-2 px-8 py-4 glass-panel hover:bg-white/10 text-white font-bold rounded-xl transition-all border border-white/10 group"
          >
            <AlertTriangle className="w-5 h-5 text-red-400 group-hover:scale-110 transition-transform" />
            Submit Public Report
          </Link>
        </div>
      </div>

      {/* Feature Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto px-6 pb-24 relative z-10">
        <div className="glass-panel p-8 rounded-2xl border-t-2 border-t-blue-500 hover:-translate-y-1 transition-transform">
          <Satellite className="w-10 h-10 text-blue-400 mb-6" />
          <h3 className="text-xl font-bold text-white mb-3">Orbital Analytics</h3>
          <p className="text-slate-400 text-sm leading-relaxed">
            Ingests multi-spectral satellite imagery, computing NDVI changes, thermal anomalies, and structural damage indices across wide geographic extents.
          </p>
        </div>
        <div className="glass-panel p-8 rounded-2xl border-t-2 border-t-emerald-500 hover:-translate-y-1 transition-transform">
          <MessageSquare className="w-10 h-10 text-emerald-400 mb-6" />
          <h3 className="text-xl font-bold text-white mb-3">Social Telemetry</h3>
          <p className="text-slate-400 text-sm leading-relaxed">
            Extracts ground-truth urgency from crowdsourced social media posts, leveraging NLP to correct satellite occlusion and identify immediate humanitarian needs.
          </p>
        </div>
        <div className="glass-panel p-8 rounded-2xl border-t-2 border-t-orange-500 hover:-translate-y-1 transition-transform">
          <Activity className="w-10 h-10 text-orange-400 mb-6" />
          <h3 className="text-xl font-bold text-white mb-3">Priority Fusion</h3>
          <p className="text-slate-400 text-sm leading-relaxed">
            Combines orbital and ground data using a calibrated 60/40 weighted algorithm, producing a unified severity map that directs rescue teams to critical zones.
          </p>
        </div>
      </div>
    </div>
  );
}
