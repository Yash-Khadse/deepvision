import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import api from "../utils/api";

const MAX_MB = 50;
const ACCEPTED = {
  "image/*": [".jpg", ".jpeg", ".png", ".webp", ".bmp"],
  "video/*": [".mp4", ".avi", ".mov", ".mkv", ".webm"],
};

export default function ScanPage() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);

  const onDrop = useCallback((accepted) => {
    const f = accepted[0];
    if (!f) return;
    if (f.size > MAX_MB * 1024 * 1024) return toast.error(`File exceeds ${MAX_MB} MB`);
    setFile(f);
    setResult(null);
    const url = URL.createObjectURL(f);
    setPreview(url);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPTED,
    maxFiles: 1,
    multiple: false,
  });

  const handleAnalyse = async () => {
    if (!file) return;
    setLoading(true);
    setProgress(0);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const { data } = await api.post("/scans/analyse", formData, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (e) => setProgress(Math.round((e.loaded / e.total) * 60)),
      });
      setProgress(100);
      setResult(data);
      toast.success("Analysis complete");
    } catch (err) {
      toast.error(err.response?.data?.message || "Analysis failed");
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setFile(null);
    setPreview(null);
    setResult(null);
    setProgress(0);
  };

  const isVideo = file?.type?.startsWith("video/");
  const label = result?.scan?.label;
  const conf = result?.scan ? (result.scan.confidence * 100).toFixed(1) : null;

  return (
    <div className="p-8 max-w-5xl">
      <div className="mb-8">
        <h1 className="font-display text-2xl font-bold text-text">New Scan</h1>
        <p className="text-ghost text-sm mt-1">Upload an image or video to detect deepfake manipulation.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upload panel */}
        <div className="space-y-4">
          {!file ? (
            <div
              {...getRootProps()}
              className={`rounded-2xl border-2 border-dashed p-12 flex flex-col items-center gap-4 cursor-pointer transition-all
                ${isDragActive ? "border-cyan/60 bg-cyan/5" : "border-border hover:border-cyan/30 hover:bg-cyan/3"}`}
            >
              <input {...getInputProps()} />
              <div className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-all
                ${isDragActive ? "bg-cyan/20 border-cyan/40" : "bg-surface border-border"} border`}>
                <svg className={`w-8 h-8 ${isDragActive ? "text-cyan" : "text-ghost"}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="17,8 12,3 7,8"/><line x1="12" y1="3" x2="12" y2="15"/>
                </svg>
              </div>
              <div className="text-center">
                <p className="text-sm font-medium text-text mb-1">
                  {isDragActive ? "Drop your file here" : "Drag & drop your file"}
                </p>
                <p className="text-xs text-ghost">or click to browse</p>
                <p className="text-xs text-muted mt-2">JPG, PNG, MP4, AVI, MOV · Max {MAX_MB} MB</p>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-border bg-surface overflow-hidden">
              {/* Preview */}
              <div className="relative bg-panel aspect-video flex items-center justify-center">
                {isVideo ? (
                  <video src={preview} controls className="w-full h-full object-contain" />
                ) : (
                  <img src={preview} alt="Preview" className="w-full h-full object-contain max-h-64" />
                )}
                <button
                  onClick={reset}
                  className="absolute top-3 right-3 w-8 h-8 rounded-lg bg-void/80 border border-border flex items-center justify-center text-ghost hover:text-fake hover:border-fake/40 transition-all"
                >
                  ×
                </button>
              </div>
              {/* File info */}
              <div className="px-4 py-3 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text truncate">{file.name}</p>
                  <p className="text-xs text-ghost">{(file.size / 1024 / 1024).toFixed(2)} MB · {file.type}</p>
                </div>
                <button
                  onClick={handleAnalyse}
                  disabled={loading}
                  className="px-5 py-2 rounded-lg bg-cyan text-void font-display font-bold text-sm hover:bg-cyan-dim transition-all disabled:opacity-60 disabled:cursor-not-allowed shrink-0"
                >
                  {loading ? "Analysing…" : "Analyse"}
                </button>
              </div>
              {/* Progress bar */}
              {loading && (
                <div className="h-0.5 bg-border">
                  <motion.div
                    className="h-full bg-cyan"
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                    transition={{ duration: 0.3 }}
                  />
                </div>
              )}
            </div>
          )}

          {/* Loading state */}
          {loading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="rounded-xl border border-cyan/20 bg-cyan/5 px-5 py-4"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="w-2 h-2 rounded-full bg-cyan animate-pulse" />
                <p className="text-sm text-cyan font-medium">Analysing with DeepVision CNN…</p>
              </div>
              <p className="text-xs text-ghost ml-5">Detecting faces · Running inference · Generating Grad-CAM heatmap</p>
            </motion.div>
          )}
        </div>

        {/* Results panel */}
        <AnimatePresence mode="wait">
          {result ? (
            <motion.div
              key="result"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-4"
            >
              {/* Verdict */}
              <div className={`rounded-2xl border p-6
                ${label === "fake"
                  ? "border-fake/30 bg-fake/5 shadow-fake-glow"
                  : "border-real/30 bg-real/5 shadow-real-glow"}`}>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-xs font-mono text-ghost uppercase tracking-widest mb-1">Verdict</p>
                    <p className={`font-display text-3xl font-extrabold uppercase tracking-wider
                      ${label === "fake" ? "text-fake" : "text-real"}`}>
                      {label}
                    </p>
                  </div>
                  <div className={`w-16 h-16 rounded-2xl border flex items-center justify-center text-2xl
                    ${label === "fake" ? "bg-fake/10 border-fake/20 text-fake" : "bg-real/10 border-real/20 text-real"}`}>
                    {label === "fake" ? "⚠" : "✓"}
                  </div>
                </div>
                {/* Confidence bar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-ghost">
                    <span>Confidence</span>
                    <span className="font-mono font-semibold text-text">{conf}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-border overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full ${label === "fake" ? "bg-fake" : "bg-real"}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${conf}%` }}
                      transition={{ duration: 0.8, ease: "easeOut" }}
                    />
                  </div>
                </div>
              </div>

              {/* Stats grid */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "Real probability",  val: `${(result.scan.realProbability * 100).toFixed(1)}%`, color: "real" },
                  { label: "Fake probability",  val: `${(result.scan.fakeProbability * 100).toFixed(1)}%`, color: "fake" },
                  { label: "Inference time",    val: `${result.scan.inferenceMs}ms`,  color: "cyan" },
                  { label: "Media type",        val: result.scan.mediaType,           color: "cyan" },
                  ...(result.scan.frameCount ? [{ label: "Frames analysed", val: result.scan.frameCount, color: "ghost" }] : []),
                ].map((s) => (
                  <div key={s.label} className="rounded-lg bg-panel border border-border px-3 py-2.5">
                    <p className="text-xs text-muted mb-0.5">{s.label}</p>
                    <p className={`font-mono text-sm font-semibold text-${s.color}`}>{s.val}</p>
                  </div>
                ))}
              </div>

              {/* Grad-CAM heatmap */}
              {result.heatmap_b64 && (
                <div className="rounded-xl border border-border overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-border bg-panel">
                    <p className="text-xs font-mono text-ghost">Grad-CAM heatmap — manipulation regions</p>
                  </div>
                  <div className="grid grid-cols-2 divide-x divide-border">
                    <div className="p-2">
                      <p className="text-xs text-muted text-center mb-1">Face crop</p>
                      <img
                        src={`data:image/png;base64,${result.face_b64}`}
                        alt="Face crop"
                        className="w-full rounded-lg object-cover"
                      />
                    </div>
                    <div className="p-2">
                      <p className="text-xs text-muted text-center mb-1">Heatmap overlay</p>
                      <img
                        src={`data:image/png;base64,${result.heatmap_b64}`}
                        alt="Grad-CAM heatmap"
                        className="w-full rounded-lg object-cover"
                      />
                    </div>
                  </div>
                </div>
              )}

              <button
                onClick={reset}
                className="w-full py-2.5 rounded-lg border border-border text-ghost hover:text-text hover:border-ghost/40 transition-all text-sm"
              >
                Scan another file
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="rounded-2xl border border-dashed border-border bg-surface/30 flex flex-col items-center justify-center gap-3 p-12 text-center"
            >
              <div className="w-12 h-12 rounded-xl bg-panel border border-border flex items-center justify-center text-muted text-xl">◎</div>
              <p className="text-sm text-ghost">Results will appear here after analysis</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
