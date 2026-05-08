import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, MapPin, Camera, Send, CheckCircle2 } from "lucide-react";
import { useState } from "react";

export const Route = createFileRoute("/report")({
  component: ReportPage,
});

function ReportPage() {
  const [content, setContent] = useState("");
  const [lat, setLat] = useState("37.07");
  const [lon, setLon] = useState("37.38");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/ingest-social", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lat: parseFloat(lat),
          lon: parseFloat(lon),
          content,
          platform: "DisasterSense Direct",
        }),
      });

      if (!res.ok) throw new Error("Submission failed");
      setSuccess(true);
      setContent("");
      setTimeout(() => setSuccess(false), 5000);
    } catch (error) {
      console.error(error);
      alert("Failed to submit report. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const useCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLat(position.coords.latitude.toFixed(4));
          setLon(position.coords.longitude.toFixed(4));
        },
        () => alert("Unable to retrieve your location")
      );
    }
  };

  return (
    <div className="min-h-[calc(100vh-65px)] bg-slate-950 flex flex-col items-center py-12 px-6 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-red-600/5 blur-[150px] rounded-full pointer-events-none" />

      <div className="max-w-md w-full relative z-10">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-red-500/20 text-red-500 mb-6 border border-red-500/30 shadow-[0_0_30px_rgba(239,68,68,0.3)]">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight mb-3">Report an Incident</h1>
          <p className="text-slate-400 text-sm">
            Your report feeds directly into the global disaster assessment grid to help prioritize rescue efforts.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="glass-panel p-6 sm:p-8 rounded-3xl shadow-2xl">
          {success ? (
            <div className="text-center py-8">
              <CheckCircle2 className="w-16 h-16 text-emerald-400 mx-auto mb-4" />
              <h3 className="text-xl font-bold text-white mb-2">Report Received</h3>
              <p className="text-slate-400 text-sm">Thank you. Your observation has been verified and added to the live assessment map.</p>
              <button 
                type="button"
                onClick={() => setSuccess(false)}
                className="mt-6 px-6 py-2 glass-pill hover:bg-white/10 text-white text-sm font-bold rounded-xl transition-all"
              >
                Submit Another
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Describe the Situation</label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="e.g. 'Building collapsed at the corner, people trapped inside...'"
                  required
                  rows={4}
                  className="w-full bg-slate-900/60 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-red-500/50 resize-none transition-all placeholder:text-slate-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Location</label>
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <input
                    type="number"
                    step="0.0001"
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    placeholder="Latitude"
                    required
                    className="w-full bg-slate-900/60 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-red-500/50 transition-all"
                  />
                  <input
                    type="number"
                    step="0.0001"
                    value={lon}
                    onChange={(e) => setLon(e.target.value)}
                    placeholder="Longitude"
                    required
                    className="w-full bg-slate-900/60 border border-white/10 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-red-500/50 transition-all"
                  />
                </div>
                <button
                  type="button"
                  onClick={useCurrentLocation}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 glass-pill hover:bg-white/10 text-slate-300 text-sm font-medium rounded-xl transition-all"
                >
                  <MapPin className="w-4 h-4" /> Use Current Location
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Attach Media (Optional)</label>
                <button
                  type="button"
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 border border-dashed border-white/20 hover:border-white/40 bg-slate-900/30 text-slate-400 hover:text-white text-sm font-medium rounded-xl transition-all"
                >
                  <Camera className="w-4 h-4" /> Upload Photo
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-4 bg-gradient-to-r from-red-600 to-rose-500 hover:from-red-500 hover:to-rose-400 disabled:opacity-60 rounded-xl text-white font-bold tracking-wide transition-all shadow-[0_0_20px_rgba(239,68,68,0.3)] hover:shadow-[0_0_30px_rgba(239,68,68,0.5)] flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                {submitting ? "Transmitting..." : "Submit Report"}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
