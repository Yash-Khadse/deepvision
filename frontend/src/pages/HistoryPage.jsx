import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import api from "../utils/api";

export default function HistoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [scans, setScans] = useState([]);
  const [meta, setMeta] = useState({ total: 0, pages: 1, page: 1 });
  const [loading, setLoading] = useState(true);

  const label     = searchParams.get("label") || "";
  const mediaType = searchParams.get("mediaType") || "";
  const page      = parseInt(searchParams.get("page") || "1");

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ page, limit: 12 });
    if (label)     params.set("label", label);
    if (mediaType) params.set("mediaType", mediaType);

    api.get(`/scans?${params}`).then(({ data }) => {
      setScans(data.scans);
      setMeta({ total: data.total, pages: data.pages, page: data.page });
    }).finally(() => setLoading(false));
  }, [label, mediaType, page]);

  const setFilter = (key, val) => {
    const next = new URLSearchParams(searchParams);
    if (val) next.set(key, val); else next.delete(key);
    next.set("page", "1");
    setSearchParams(next);
  };
  const setPage = (p) => setSearchParams({ ...Object.fromEntries(searchParams), page: p });

  return (
    <div className="p-8 max-w-5xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-text">Scan History</h1>
          <p className="text-ghost text-sm mt-1">{meta.total} total scans</p>
        </div>
        <Link to="/scan"
          className="px-5 py-2 rounded-lg bg-cyan text-void font-display font-bold text-sm hover:bg-cyan-dim transition-all"
        >
          + New scan
        </Link>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <span className="text-xs text-ghost">Filter:</span>
        {[
          { key: "label", val: "",      text: "All" },
          { key: "label", val: "fake",  text: "Fake" },
          { key: "label", val: "real",  text: "Real" },
        ].map((f) => (
          <button
            key={f.text}
            onClick={() => setFilter("label", f.val)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border
              ${label === f.val
                ? f.val === "fake" ? "bg-fake/10 border-fake/30 text-fake"
                  : f.val === "real" ? "bg-real/10 border-real/30 text-real"
                  : "bg-cyan/10 border-cyan/30 text-cyan"
                : "border-border text-ghost hover:text-text hover:border-ghost/30"}`}
          >
            {f.text}
          </button>
        ))}
        <span className="text-border">|</span>
        {[
          { val: "",       text: "All media" },
          { val: "image",  text: "Images" },
          { val: "video",  text: "Videos" },
        ].map((f) => (
          <button
            key={f.text}
            onClick={() => setFilter("mediaType", f.val)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border
              ${mediaType === f.val
                ? "bg-cyan/10 border-cyan/30 text-cyan"
                : "border-border text-ghost hover:text-text hover:border-ghost/30"}`}
          >
            {f.text}
          </button>
        ))}
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array(8).fill(0).map((_, i) => (
            <div key={i} className="rounded-xl border border-border bg-surface overflow-hidden">
              <div className="aspect-video shimmer" />
              <div className="p-3 space-y-2">
                <div className="h-3 w-3/4 shimmer rounded" />
                <div className="h-3 w-1/2 shimmer rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : scans.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
          <div className="w-14 h-14 rounded-2xl border border-border bg-surface flex items-center justify-center text-muted text-2xl">◷</div>
          <p className="text-ghost text-sm">No scans found</p>
          <Link to="/scan" className="text-sm text-cyan hover:underline">Run your first scan →</Link>
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4"
        >
          {scans.map((scan, i) => (
            <motion.div
              key={scan._id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
            >
              <Link
                to={`/history/${scan._id}`}
                className="block rounded-xl border border-border bg-surface hover:border-cyan/20 transition-all group overflow-hidden"
              >
                {/* Thumbnail */}
                <div className="aspect-video bg-panel relative overflow-hidden">
                  {scan.faceUrl ? (
                    <img src={scan.faceUrl} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted text-2xl">
                      {scan.mediaType === "video" ? "▶" : "⬡"}
                    </div>
                  )}
                  {/* Label badge */}
                  <div className={`absolute top-2 right-2 px-2 py-0.5 rounded-md text-xs font-mono font-bold uppercase
                    ${scan.label === "fake" ? "bg-fake/80 text-white" : "bg-real/80 text-void"}`}>
                    {scan.label}
                  </div>
                </div>
                {/* Info */}
                <div className="p-3">
                  <p className="text-xs font-medium text-text truncate mb-1">{scan.originalFilename}</p>
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-mono font-semibold ${scan.label === "fake" ? "text-fake" : "text-real"}`}>
                      {(scan.confidence * 100).toFixed(0)}%
                    </span>
                    <span className="text-xs text-muted">{timeAgo(scan.createdAt)}</span>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </motion.div>
      )}

      {/* Pagination */}
      {meta.pages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-8">
          <button
            onClick={() => setPage(page - 1)} disabled={page <= 1}
            className="px-4 py-2 rounded-lg border border-border text-ghost hover:text-text disabled:opacity-40 text-sm transition-colors"
          >
            ← Prev
          </button>
          <span className="text-sm text-ghost px-2">Page {page} of {meta.pages}</span>
          <button
            onClick={() => setPage(page + 1)} disabled={page >= meta.pages}
            className="px-4 py-2 rounded-lg border border-border text-ghost hover:text-text disabled:opacity-40 text-sm transition-colors"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}

function timeAgo(dateStr) {
  const diff = (Date.now() - new Date(dateStr)) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}
