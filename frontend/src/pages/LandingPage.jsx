import { Link } from "react-router-dom";
import { motion } from "framer-motion";

const FEATURES = [
  { icon: "⬡", title: "5-Layer CNN", desc: "Custom architecture trained on FaceForensics++ and DRAGON datasets." },
  { icon: "◈", title: "Grad-CAM Heatmaps", desc: "Pixel-level explanation showing exactly where manipulation was detected." },
  { icon: "◎", title: "Image & Video", desc: "Analyse still images or full video files with per-frame aggregation." },
  { icon: "⬟", title: "Real-time Results", desc: "Fast inference with confidence scores and probability breakdowns." },
];

const fade = { hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0 } };

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-void text-text font-body overflow-x-hidden">
      {/* Grid bg */}
      <div className="fixed inset-0 bg-grid-pattern bg-grid opacity-60 pointer-events-none" />
      {/* Glow orbs */}
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-cyan/8 rounded-full blur-3xl pointer-events-none" />

      {/* Nav */}
      <nav className="relative z-10 flex items-center justify-between px-8 py-5 border-b border-border/50">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-cyan/10 border border-cyan/20 flex items-center justify-center">
            <svg className="w-3.5 h-3.5 text-cyan" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>
            </svg>
          </div>
          <span className="font-display text-sm font-semibold tracking-widest uppercase text-text">DeepVision</span>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/login" className="text-sm text-ghost hover:text-text transition-colors px-4 py-2">
            Sign in
          </Link>
          <Link
            to="/register"
            className="text-sm px-5 py-2 rounded-lg bg-cyan text-void font-semibold hover:bg-cyan-dim transition-colors"
          >
            Get started
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative z-10 flex flex-col items-center text-center px-4 pt-24 pb-20">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6 }}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-cyan/20 bg-cyan/5 text-cyan text-xs font-mono mb-8"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-cyan animate-pulse" />
          AI-Powered Deepfake Detection — CNN + Grad-CAM
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.7 }}
          className="font-display text-5xl md:text-7xl font-extrabold leading-tight mb-6 max-w-3xl"
        >
          See Through
          <br />
          <span className="text-cyan glow-text">Digital Deception</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.6 }}
          className="text-ghost text-lg max-w-xl leading-relaxed mb-10"
        >
          Upload any image or video. DeepVision analyses facial regions with a custom CNN
          and highlights manipulation zones with Grad-CAM heatmaps — in seconds.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45 }}
          className="flex gap-4"
        >
          <Link
            to="/register"
            className="px-8 py-3.5 rounded-xl bg-cyan text-void font-display font-bold text-sm tracking-wide hover:bg-cyan-dim transition-all hover:shadow-cyan-glow"
          >
            Analyse media free
          </Link>
          <Link
            to="/login"
            className="px-8 py-3.5 rounded-xl border border-border text-ghost hover:text-text hover:border-ghost transition-all text-sm font-medium"
          >
            Sign in
          </Link>
        </motion.div>
      </section>

      {/* Demo visual */}
      <motion.section
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6, duration: 0.8 }}
        className="relative z-10 flex justify-center px-4 pb-20"
      >
        <div className="w-full max-w-3xl rounded-2xl border border-border bg-surface/60 backdrop-blur overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-3 border-b border-border bg-panel">
            <div className="w-2.5 h-2.5 rounded-full bg-fake/60" />
            <div className="w-2.5 h-2.5 rounded-full bg-warn/60" />
            <div className="w-2.5 h-2.5 rounded-full bg-real/60" />
            <span className="ml-3 text-xs text-muted font-mono">deepvision — analysis</span>
          </div>
          <div className="p-8 grid grid-cols-2 gap-6">
            {/* Left: upload zone mock */}
            <div className="rounded-xl border-2 border-dashed border-border bg-void/40 flex flex-col items-center justify-center gap-3 py-10">
              <div className="w-12 h-12 rounded-xl bg-cyan/10 border border-cyan/20 flex items-center justify-center">
                <svg className="w-6 h-6 text-cyan" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="17,8 12,3 7,8"/><line x1="12" y1="3" x2="12" y2="15"/>
                </svg>
              </div>
              <p className="text-xs text-ghost text-center">Drop image or video<br/>to analyse</p>
            </div>
            {/* Right: result mock */}
            <div className="space-y-3">
              <div className="rounded-xl border border-fake/30 bg-fake/5 px-4 py-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono text-fake font-semibold tracking-widest uppercase">FAKE</span>
                  <span className="text-xs text-ghost font-mono">91.4%</span>
                </div>
                <div className="h-1.5 rounded-full bg-border overflow-hidden">
                  <div className="h-full rounded-full bg-fake" style={{ width: "91%" }} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[["Real prob.", "8.6%", "real"], ["Fake prob.", "91.4%", "fake"],
                  ["Inference", "43ms", "cyan"], ["Frames", "16", "cyan"]].map(([label, val, color]) => (
                  <div key={label} className="rounded-lg bg-panel border border-border px-3 py-2">
                    <p className="text-muted mb-0.5">{label}</p>
                    <p className={`font-mono font-semibold text-${color}`}>{val}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-xl overflow-hidden border border-border h-20 relative bg-panel">
                {/* Heatmap placeholder */}
                <div className="absolute inset-0 bg-gradient-to-br from-fake/20 via-warn/10 to-transparent" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-xs text-muted font-mono">Grad-CAM heatmap</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Features */}
      <section className="relative z-10 max-w-4xl mx-auto px-4 pb-24 grid grid-cols-2 md:grid-cols-4 gap-4">
        {FEATURES.map((f, i) => (
          <motion.div
            key={f.title}
            variants={fade}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true }}
            transition={{ delay: i * 0.1 }}
            className="rounded-xl border border-border bg-surface/40 p-5 hover:border-cyan/20 transition-colors group"
          >
            <div className="text-2xl text-cyan mb-3 group-hover:scale-110 transition-transform inline-block">{f.icon}</div>
            <h3 className="font-display text-sm font-semibold text-text mb-1">{f.title}</h3>
            <p className="text-xs text-ghost leading-relaxed">{f.desc}</p>
          </motion.div>
        ))}
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-border py-6 px-8 flex items-center justify-between">
        <span className="text-xs text-muted font-mono">DeepVision — SIH #25159</span>
        <span className="text-xs text-muted">MLR Institute of Technology</span>
      </footer>
    </div>
  );
}
