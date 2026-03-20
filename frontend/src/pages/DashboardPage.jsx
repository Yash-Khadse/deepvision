import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { AreaChart, Area, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { useAuthStore } from "../store/authStore";
import api from "../utils/api";

const fade = (delay = 0) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.4 },
});

export default function DashboardPage() {
  const { user } = useAuthStore();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/scans/stats").then(({ data }) => {
      setStats(data);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const chartData = stats?.recentScans?.map((s, i) => ({
    name: `S${i + 1}`,
    confidence: +(s.confidence * 100).toFixed(1),
    label: s.label,
  })).reverse() || [];

  return (
    <div className="p-8 max-w-5xl">
      {/* Header */}
      <motion.div {...fade()} className="mb-8">
        <h1 className="font-display text-2xl font-bold text-text">
          Good {getTimeOfDay()},{" "}
          <span className="text-cyan">{user?.name?.split(" ")[0]}</span>
        </h1>
        <p className="text-ghost text-sm mt-1">Here's your deepfake detection overview.</p>
      </motion.div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {[
          { label: "Total scans", value: stats?.total ?? "—", color: "cyan" },
          { label: "Fakes detected", value: stats?.fakeCount ?? "—", color: "fake" },
          { label: "Authentic media", value: stats?.realCount ?? "—", color: "real" },
          { label: "Avg confidence", value: stats?.avgConfidence ? `${(stats.avgConfidence * 100).toFixed(0)}%` : "—", color: "warn" },
        ].map((card, i) => (
          <motion.div key={card.label} {...fade(i * 0.08)}
            className="rounded-xl border border-border bg-surface p-5 hover:border-border/80 transition-colors"
          >
            {loading ? (
              <div className="space-y-2">
                <div className="h-3 w-16 shimmer rounded" />
                <div className="h-7 w-10 shimmer rounded" />
              </div>
            ) : (
              <>
                <p className="text-xs text-ghost mb-1.5">{card.label}</p>
                <p className={`font-display text-2xl font-bold text-${card.color}`}>{card.value}</p>
              </>
            )}
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Chart */}
        <motion.div {...fade(0.2)} className="md:col-span-2 rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-sm font-semibold text-text">Recent scan confidence</h2>
            <Link to="/history" className="text-xs text-cyan hover:underline">View all →</Link>
          </div>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={160}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00D4FF" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#00D4FF" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="name" tick={{ fill: "#4A5568", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ background: "#141820", border: "1px solid #1E2433", borderRadius: 8, fontSize: 12 }}
                  labelStyle={{ color: "#8892A4" }}
                  itemStyle={{ color: "#00D4FF" }}
                  formatter={(v) => [`${v}%`, "Confidence"]}
                />
                <Area type="monotone" dataKey="confidence" stroke="#00D4FF" strokeWidth={1.5}
                  fill="url(#cg)" dot={{ fill: "#00D4FF", r: 3, strokeWidth: 0 }} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-40 flex items-center justify-center text-sm text-muted">
              No scans yet — <Link to="/scan" className="text-cyan ml-1 hover:underline">run your first scan</Link>
            </div>
          )}
        </motion.div>

        {/* Quick actions */}
        <motion.div {...fade(0.3)} className="rounded-xl border border-border bg-surface p-5 flex flex-col gap-3">
          <h2 className="font-display text-sm font-semibold text-text mb-1">Quick actions</h2>
          <Link to="/scan"
            className="flex items-center gap-3 px-4 py-3 rounded-lg bg-cyan/10 border border-cyan/20 hover:bg-cyan/15 transition-colors group"
          >
            <span className="text-cyan text-lg">⊕</span>
            <div>
              <p className="text-sm font-medium text-text">New scan</p>
              <p className="text-xs text-ghost">Analyse image or video</p>
            </div>
          </Link>
          <Link to="/history"
            className="flex items-center gap-3 px-4 py-3 rounded-lg border border-border hover:border-border/80 hover:bg-white/2 transition-colors"
          >
            <span className="text-ghost text-lg">◷</span>
            <div>
              <p className="text-sm font-medium text-text">Scan history</p>
              <p className="text-xs text-ghost">{stats?.total || 0} total scans</p>
            </div>
          </Link>
          {stats?.fakeCount > 0 && (
            <Link to="/history?label=fake"
              className="flex items-center gap-3 px-4 py-3 rounded-lg border border-fake/20 bg-fake/5 hover:bg-fake/8 transition-colors"
            >
              <span className="text-fake text-lg">⚠</span>
              <div>
                <p className="text-sm font-medium text-fake">View fakes</p>
                <p className="text-xs text-ghost">{stats.fakeCount} detected</p>
              </div>
            </Link>
          )}
        </motion.div>
      </div>
    </div>
  );
}

function getTimeOfDay() {
  const h = new Date().getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}
