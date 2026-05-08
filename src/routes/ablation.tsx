import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ScatterController,
  PointElement,
} from "chart.js";
import { Bar, Scatter } from "react-chartjs-2";
import { RefreshCw, Satellite, MessageSquare, TrendingUp } from "lucide-react";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ScatterController,
  PointElement,
  Title,
  Tooltip,
  Legend,
);

export const Route = createFileRoute("/ablation")({
  component: AblationPage,
});

type ZoneResult = {
  zoneId: number;
  lat: number;
  lon: number;
  satelliteOnly: number;
  socialOnly: number;
  combined: number;
  severity: string | null;
  obsCount: number;
  postCount: number;
};

type SeverityDist = {
  critical: number;
  high: number;
  moderate: number;
  low: number;
  none: number;
};

type AblationData = {
  zones: ZoneResult[];
  summary: {
    totalZones: number;
    zonesWithBothModalities: number;
    meanScores: { satellite: number; social: number; combined: number };
    severityDistribution: {
      satelliteOnly: SeverityDist;
      socialOnly: SeverityDist;
      combined: SeverityDist;
    };
  };
};

function MetricCard({
  label,
  value,
  sub,
  icon: Icon,
  gradient,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: React.ElementType;
  gradient: string;
}) {
  return (
    <div className="glass-panel p-6 rounded-2xl relative overflow-hidden group">
      <div className={`absolute -right-6 -top-6 w-32 h-32 rounded-full bg-gradient-to-br ${gradient} opacity-20 blur-3xl group-hover:opacity-40 transition-opacity duration-500`} />
      <div className="flex items-start gap-4 relative z-10">
        <div className={`p-3.5 rounded-xl bg-gradient-to-br ${gradient} bg-opacity-20 backdrop-blur-sm border border-white/10 shadow-lg`}>
          <Icon className="w-6 h-6 text-white drop-shadow-md" />
        </div>
        <div>
          <div className="text-[11px] text-slate-400 font-bold tracking-widest uppercase mb-1">{label}</div>
          <div className="text-3xl font-extrabold text-white tracking-tight drop-shadow-sm">{value}</div>
          {sub && <div className="text-xs text-slate-400 mt-1.5 font-medium">{sub}</div>}
        </div>
      </div>
    </div>
  );
}

const SEVERITY_LABELS = ["critical", "high", "moderate", "low", "none"];

function AblationPage() {
  const [data, setData] = useState<AblationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/ablation");
      const json = await res.json();
      setData(json);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const severityBarData = data
    ? {
        labels: SEVERITY_LABELS.map(s => s.charAt(0).toUpperCase() + s.slice(1)),
        datasets: [
          {
            label: "Satellite Only",
            data: SEVERITY_LABELS.map(
  s =>
    ((data?.summary?.severityDistribution?.satelliteOnly as Record<string, number>) || {})[s] ?? 0
),
            backgroundColor: "rgba(99, 102, 241, 0.8)",
            borderRadius: 6,
          },
          {
            label: "Social Only",
            data: SEVERITY_LABELS.map(
  s =>
    ((data?.summary?.severityDistribution?.socialOnly as Record<string, number>) || {})[s] ?? 0
),
            backgroundColor: "rgba(16, 185, 129, 0.8)",
            borderRadius: 6,
          },
          {
            label: "Combined",
            data: SEVERITY_LABELS.map(
  s =>
    ((data?.summary?.severityDistribution?.combined as Record<string, number>) || {})[s] ?? 0
),
            backgroundColor: "rgba(249, 115, 22, 0.9)",
            borderRadius: 6,
          },
        ],
      }
    : null;

  const withBoth = data?.zones.filter(z => z.obsCount > 0 && z.postCount > 0) ?? [];

  const scatterSatVsCombined = {
    datasets: [
      {
        label: "Satellite vs Combined",
        data: withBoth.map(z => ({ x: z.satelliteOnly, y: z.combined })),
        backgroundColor: "rgba(99, 102, 241, 0.6)",
        borderColor: "rgba(99, 102, 241, 1)",
        borderWidth: 1,
        pointRadius: 6,
        pointHoverRadius: 8,
      },
    ],
  };

  const scatterSocVsCombined = {
    datasets: [
      {
        label: "Social vs Combined",
        data: withBoth.map(z => ({ x: z.socialOnly, y: z.combined })),
        backgroundColor: "rgba(16, 185, 129, 0.6)",
        borderColor: "rgba(16, 185, 129, 1)",
        borderWidth: 1,
        pointRadius: 6,
        pointHoverRadius: 8,
      },
    ],
  };

  const scatterOptions = {
    responsive: true,
    plugins: { legend: { display: false } },
    scales: {
      x: { min: 0, max: 1, grid: { color: "rgba(255,255,255,0.03)" }, ticks: { color: "#64748b" } },
      y: { min: 0, max: 1, grid: { color: "rgba(255,255,255,0.03)" }, ticks: { color: "#64748b" } },
    },
  };

  if (!data && loading) {
    return (
      <div className="flex items-center justify-center h-[50vh] text-slate-500">
        <RefreshCw className="w-5 h-5 animate-spin mr-3 text-orange-400" />
        <span className="font-medium tracking-wide">Loading analytics...</span>
      </div>
    );
  }

  if (!data || data.summary.totalZones === 0) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-24 text-center">
        <div className="w-16 h-16 rounded-full bg-slate-900 flex items-center justify-center mx-auto mb-4 border border-white/5">
          <TrendingUp className="w-6 h-6 text-slate-500" />
        </div>
        <div className="text-slate-400 mb-6 font-medium">No assessment data available for ablation.</div>
        <a href="/" className="px-6 py-3 glass-pill hover:bg-white/10 rounded-full text-white font-bold transition-colors inline-block shadow-lg">
          RUN A SIMULATION
        </a>
      </div>
    );
  }

  const { summary } = data;
  const sat = summary.meanScores.satellite;
  const soc = summary.meanScores.social;
  const comb = summary.meanScores.combined;

  const satContrib = comb > 0 ? ((sat / comb) * 100).toFixed(0) : "0";
  const socContrib = comb > 0 ? ((soc / comb) * 100).toFixed(0) : "0";

  return (
    <div className="max-w-6xl mx-auto px-6 py-12">
      <div className="flex items-end justify-between mb-10">
        <div>
          <h1 className="text-4xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-slate-100 to-slate-400 mb-2 tracking-tight">Ablation Study</h1>
          <p className="text-slate-400 text-sm font-medium">
            Comparing individual and combined modality contributions to damage severity scoring.
          </p>
        </div>
        <button
          onClick={fetchData}
          disabled={loading}
          className="flex items-center gap-2 px-5 py-2.5 glass-pill hover:bg-white/10 rounded-xl text-white text-sm font-bold tracking-wide shadow-lg transition-all"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-orange-400" : ""}`} />
          {loading ? "REFRESHING..." : "REFRESH"}
        </button>
      </div>

      {/* Mean score cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
        <MetricCard
          label="Satellite-Only Mean"
          value={`${(sat * 100).toFixed(1)}%`}
          sub={`${satContrib}% of combined signal`}
          icon={Satellite}
          gradient="from-indigo-600 to-blue-500"
        />
        <MetricCard
          label="Social-Only Mean"
          value={`${(soc * 100).toFixed(1)}%`}
          sub={`${socContrib}% of combined signal`}
          icon={MessageSquare}
          gradient="from-emerald-600 to-teal-500"
        />
        <MetricCard
          label="Combined Mean"
          value={`${(comb * 100).toFixed(1)}%`}
          sub={`${summary.zonesWithBothModalities}/${summary.totalZones} zones with both modalities`}
          icon={TrendingUp}
          gradient="from-orange-600 to-amber-500"
        />
      </div>

      {/* Severity distribution chart */}
      {mounted && severityBarData && (
        <div className="glass-panel rounded-2xl p-8 mb-8">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-white tracking-tight mb-1">
              Severity Classification by Modality
            </h2>
            <p className="text-xs font-medium text-slate-400">
              A well-calibrated fusion shifts zones from ambiguous tiers toward more definitive classifications.
            </p>
          </div>
          <div className="h-[300px]">
            <Bar
              data={severityBarData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { labels: { color: "#cbd5e1", font: { family: "Inter", size: 12, weight: 500 } } },
                },
                scales: {
                  x: { grid: { color: "rgba(255,255,255,0.03)" }, ticks: { color: "#94a3b8", font: { family: "Inter" } } },
                  y: { beginAtZero: true, grid: { color: "rgba(255,255,255,0.03)" }, ticks: { color: "#94a3b8", font: { family: "Inter" } } },
                },
              }}
            />
          </div>
        </div>
      )}

      {/* Scatter plots */}
      {mounted && withBoth.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
          <div className="glass-panel rounded-2xl p-8">
            <h2 className="text-lg font-bold text-white mb-1">Satellite vs Combined Score</h2>
            <p className="text-xs font-medium text-slate-400 mb-6">
              Points above the diagonal show where social data raised the assessment.
            </p>
            <div className="h-[250px]">
              <Scatter data={scatterSatVsCombined} options={scatterOptions} />
            </div>
          </div>
          <div className="glass-panel rounded-2xl p-8">
            <h2 className="text-lg font-bold text-white mb-1">Social vs Combined Score</h2>
            <p className="text-xs font-medium text-slate-400 mb-6">
              Points above the diagonal show where satellite data raised the assessment.
            </p>
            <div className="h-[250px]">
              <Scatter data={scatterSocVsCombined} options={scatterOptions} />
            </div>
          </div>
        </div>
      )}

      {/* Zone table */}
      <div className="glass-panel rounded-2xl overflow-hidden shadow-2xl">
        <div className="px-8 py-6 border-b border-white/5 bg-slate-900/30">
          <h2 className="text-xl font-bold text-white mb-1">Zone-Level Score Comparison</h2>
          <p className="text-xs font-medium text-slate-400">
            Sorted by combined severity. Δ columns show the gain/loss vs. combined.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5 bg-slate-900/50 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                <th className="px-6 py-4 text-left">Zone Location</th>
                <th className="px-6 py-4 text-right">Satellite</th>
                <th className="px-6 py-4 text-right">Social</th>
                <th className="px-6 py-4 text-right text-orange-400">Combined</th>
                <th className="px-6 py-4 text-right">Δ Sat</th>
                <th className="px-6 py-4 text-right">Δ Soc</th>
                <th className="px-6 py-4 text-center">Severity</th>
                <th className="px-6 py-4 text-right">Data Points</th>
              </tr>
            </thead>
            <tbody>
              {data.zones
                .sort((a, b) => b.combined - a.combined)
                .slice(0, 50)
                .map(zone => {
                  const deltaSat = zone.combined - zone.satelliteOnly;
                  const deltaSoc = zone.combined - zone.socialOnly;
                  return (
                    <tr key={zone.zoneId} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                      <td className="px-6 py-4 text-slate-400 text-xs font-mono">
                        {zone.lat.toFixed(3)}, {zone.lon.toFixed(3)}
                      </td>
                      <td className="px-6 py-4 text-right font-medium text-indigo-300">
                        {(zone.satelliteOnly * 100).toFixed(1)}%
                      </td>
                      <td className="px-6 py-4 text-right font-medium text-emerald-300">
                        {(zone.socialOnly * 100).toFixed(1)}%
                      </td>
                      <td className="px-6 py-4 text-right font-bold text-orange-400">
                        {(zone.combined * 100).toFixed(1)}%
                      </td>
                      <td className={`px-6 py-4 text-right text-xs font-medium ${deltaSat >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                        {deltaSat >= 0 ? "+" : ""}{(deltaSat * 100).toFixed(1)}%
                      </td>
                      <td className={`px-6 py-4 text-right text-xs font-medium ${deltaSoc >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                        {deltaSoc >= 0 ? "+" : ""}{(deltaSoc * 100).toFixed(1)}%
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span
                          className={`px-3 py-1 rounded-full text-[10px] uppercase tracking-wider font-bold shadow-sm ${
                            zone.severity === "critical" ? "bg-red-500/20 text-red-400 border border-red-500/30" :
                            zone.severity === "high" ? "bg-orange-500/20 text-orange-400 border border-orange-500/30" :
                            zone.severity === "moderate" ? "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30" :
                            zone.severity === "low" ? "bg-green-500/20 text-green-400 border border-green-500/30" :
                            "bg-slate-800 text-slate-400 border border-slate-700"
                          }`}
                        >
                          {zone.severity ?? "none"}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2 text-[10px] font-bold text-slate-500">
                          <span className="flex items-center gap-1"><Satellite className="w-3 h-3 text-indigo-400"/> {zone.obsCount}</span>
                          <span className="flex items-center gap-1"><MessageSquare className="w-3 h-3 text-emerald-400"/> {zone.postCount}</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
          {data.zones.length > 50 && (
            <div className="px-8 py-4 text-xs font-medium text-slate-500 border-t border-white/5 bg-slate-900/30">
              Showing top 50 of {data.zones.length} zones (sorted by combined score)
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
