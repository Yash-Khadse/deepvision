import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import toast from "react-hot-toast";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import api from "../utils/api";

export default function ScanDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [scan, setScan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");

  useEffect(() => {
    api.get(`/scans/${id}`)
      .then(({ data }) => setScan(data.scan))
      .catch(() => { toast.error("Scan not found"); navigate("/history"); })
      .finally(() => setLoading(false));
  }, [id]);

  const handleDelete = async () => {
    if (!confirm("Delete this scan? This cannot be undone.")) return;
    setDeleting(true);
    await api.delete(`/scans/${id}`).catch(() => {});
    toast.success("Scan deleted");
    navigate("/history");
  };

  if (loading) {
    return (
      <div className="p-8 max-w-4xl space-y-4">
        <div className="h-8 w-48 shimmer rounded" />
        <div className="h-64 shimmer rounded-2xl" />
        <div className="grid grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <div key={i} className="h-20 shimmer rounded-xl" />)}
        </div>
      </div>
    );
  }

  if (!scan) return null;

  const fakeProb = (scan.fakeProbability * 100).toFixed(1);
  const realProb = (scan.realProbability * 100).toFixed(1);
  const conf     = (scan.confidence * 100).toFixed(1);
  const isFake   = scan.label === "fake";

  const frameChartData = scan.frameResults?.map((f, i) => ({
    frame: `F${i + 1}`,
    fake: +(f.fake_probability * 100).toFixed(1),
    real: +(f.real_probability * 100).toFixed(1),
  })) || [];

  return (
    <div className="p-8 max-w-4xl">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-ghost mb-6">
        <Link to="/history" className="hover:text-text transition-colors">History</Link>
        <span>/</span>
        <span className="text-text truncate max-w-xs">{scan.originalFilename}</span>
      </div>

      {/* Header verdict */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className={`rounded-2xl border p-6 mb-6 ${isFake
          ? "border-fake/30 bg-fake/5 shadow-fake-glow"
          : "border-real/30 bg-real/5 shadow-real-glow"}`}
      >
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <p className="text-xs font-mono text-ghost uppercase tracking-widest mb-1">Analysis result</p>
            <p className={`font-display text-4xl font-extrabold uppercase ${isFake ? "text-fake" : "text-real"}`}>
              {scan.label}
            </p>
            <p className="text-ghost text-sm mt-1">{conf}% confidence · {scan.mediaType}</p>
          </div>
          <div className="flex items-center gap-3">
            <div className={`px-4 py-2 rounded-xl border font-mono text-sm font-semibold
              ${isFake ? "border-fake/30 bg-fake/10 text-fake" : "border-real/30 bg-real/10 text-real"}`}>
              {isFake ? `${fakeProb}% fake` : `${realProb}% real`}
            </div>
            <button
              onClick={handleDelete} disabled={deleting}
              className="px-4 py-2 rounded-xl border border-border text-ghost hover:border-fake/30 hover:text-fake transition-all text-sm disabled:opacity-50"
            >
              {deleting ? "Deleting…" : "Delete"}
            </button>
          </div>
        </div>

        {/* Confidence bar */}
        <div className="mt-4 space-y-1">
          <div className="flex justify-between text-xs text-ghost">
            <span>Real ← probability → Fake</span>
            <span className="font-mono">{fakeProb}% fake</span>
          </div>
          <div className="h-3 rounded-full bg-border overflow-hidden flex">
            <motion.div
              className="h-full bg-real rounded-l-full"
              initial={{ width: 0 }}
              animate={{ width: `${realProb}%` }}
              transition={{ duration: 0.8, ease: "easeOut" }}
            />
            <motion.div
              className="h-full bg-fake rounded-r-full"
              initial={{ width: 0 }}
              animate={{ width: `${fakeProb}%` }}
              transition={{ duration: 0.8, ease: "easeOut" }}
            />
          </div>
        </div>
      </motion.div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 p-1 bg-surface border border-border rounded-xl w-fit">
        {["overview", "heatmap", ...(scan.frameResults?.length ? ["frames"] : [])].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-all
              ${activeTab === tab ? "bg-panel border border-border text-text" : "text-ghost hover:text-text"}`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === "overview" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "File name",    val: scan.originalFilename },
              { label: "Media type",   val: scan.mediaType },
              { label: "File size",    val: scan.fileSize ? `${(scan.fileSize / 1024 / 1024).toFixed(2)} MB` : "—" },
              { label: "Inference",    val: scan.inferenceMs ? `${scan.inferenceMs}ms` : "—" },
              { label: "Real prob.",   val: `${realProb}%`, color: "real" },
              { label: "Fake prob.",   val: `${fakeProb}%`, color: "fake" },
              { label: "Confidence",   val: `${conf}%`,    color: "cyan" },
              { label: "Scanned",      val: new Date(scan.createdAt).toLocaleDateString() },
            ].map(({ label, val, color }) => (
              <div key={label} className="rounded-xl border border-border bg-surface px-4 py-3">
                <p className="text-xs text-ghost mb-1">{label}</p>
                <p className={`text-sm font-mono font-semibold truncate ${color ? `text-${color}` : "text-text"}`}>{val}</p>
              </div>
            ))}
          </div>
          {scan.cloudinaryUrl && (
            <div className="rounded-xl border border-border overflow-hidden">
              <div className="px-4 py-2.5 border-b border-border bg-panel flex items-center justify-between">
                <p className="text-xs font-mono text-ghost">Original media</p>
                <a href={scan.cloudinaryUrl} target="_blank" rel="noreferrer"
                  className="text-xs text-cyan hover:underline">Open full size ↗</a>
              </div>
              {scan.mediaType === "video" ? (
                <video src={scan.cloudinaryUrl} controls className="w-full max-h-80 bg-black" />
              ) : (
                <img src={scan.cloudinaryUrl} alt="Original" className="w-full max-h-80 object-contain bg-panel" />
              )}
            </div>
          )}
        </motion.div>
      )}

      {activeTab === "heatmap" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <p className="text-sm text-ghost">
            Grad-CAM highlights the facial regions most influential in the model's decision.
            Warmer colours (red/yellow) indicate high-activation manipulation zones.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {scan.faceUrl && (
              <div className="rounded-xl border border-border overflow-hidden">
                <div className="px-4 py-2.5 border-b border-border bg-panel">
                  <p className="text-xs font-mono text-ghost">Detected face crop</p>
                </div>
                <img src={scan.faceUrl} alt="Face crop" className="w-full object-contain bg-panel p-4" />
              </div>
            )}
            {scan.heatmapUrl && (
              <div className="rounded-xl border border-border overflow-hidden">
                <div className="px-4 py-2.5 border-b border-border bg-panel">
                  <p className="text-xs font-mono text-ghost">Grad-CAM heatmap overlay</p>
                </div>
                <img src={scan.heatmapUrl} alt="Heatmap" className="w-full object-contain bg-panel p-4" />
              </div>
            )}
          </div>
        </motion.div>
      )}

      {activeTab === "frames" && frameChartData.length > 0 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <p className="text-sm text-ghost">Per-frame fake probability across the video's {scan.frameCount} sampled frames.</p>
          <div className="rounded-xl border border-border bg-surface p-5">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={frameChartData} barSize={16}>
                <XAxis dataKey="frame" tick={{ fill: "#4A5568", fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#4A5568", fontSize: 10 }} axisLine={false} tickLine={false} domain={[0, 100]} unit="%" />
                <Tooltip
                  contentStyle={{ background: "#141820", border: "1px solid #1E2433", borderRadius: 8, fontSize: 12 }}
                  formatter={(v, n) => [`${v}%`, n === "fake" ? "Fake" : "Real"]}
                />
                <Bar dataKey="fake" radius={[3, 3, 0, 0]}>
                  {frameChartData.map((d, i) => (
                    <Cell key={i} fill={d.fake > 50 ? "#FF4757" : "#4A5568"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="text-xs text-ghost text-center">Bars above 50% indicate frames classified as fake</div>
        </motion.div>
      )}
    </div>
  );
}
