import { createRootRoute, HeadContent, Link, Scripts, Outlet } from "@tanstack/react-router";
import "../styles.css";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "DisasterSense — Multi-Modal Damage Assessment" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" }
    ]
  }),
  shellComponent: RootDocument,
});

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <nav className="glass-panel border-b-0 border-white/5 px-6 py-3.5 flex items-center gap-6 sticky top-0 z-50">
          <span className="font-bold text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-amber-500 text-lg tracking-tight">
            🛰 DisasterSense
          </span>
          <Link
            to="/dashboard"
            className="text-sm text-slate-400 hover:text-white transition-all [&.active]:text-orange-400 [&.active]:font-semibold"
          >
            Dashboard
          </Link>
          <Link
            to="/map"
            className="text-sm text-slate-400 hover:text-white transition-all [&.active]:text-orange-400 [&.active]:font-semibold"
          >
            Damage Map
          </Link>
          <Link
            to="/ablation"
            className="text-sm text-slate-400 hover:text-white transition-all [&.active]:text-orange-400 [&.active]:font-semibold"
          >
            Ablation Study
          </Link>
          <Link
            to="/report"
            className="text-sm text-slate-400 hover:text-white transition-all [&.active]:text-orange-400 [&.active]:font-semibold border border-white/10 px-3 py-1 rounded-full bg-slate-800/50 hover:bg-slate-800"
          >
            Public Report
          </Link>
          <div className="ml-auto flex items-center gap-2 glass-pill px-3 py-1.5 rounded-full">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
            <span className="text-xs text-slate-300 font-medium tracking-wide uppercase">Live</span>
          </div>
        </nav>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
