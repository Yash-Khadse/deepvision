/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["'Syne'", "sans-serif"],
        body: ["'DM Sans'", "sans-serif"],
        mono: ["'JetBrains Mono'", "monospace"],
      },
      colors: {
        void:   "#080A0F",
        surface: "#0E1118",
        panel:  "#141820",
        border: "#1E2433",
        muted:  "#4A5568",
        ghost:  "#8892A4",
        text:   "#E8EDF5",
        cyan:   { DEFAULT: "#00D4FF", dim: "#00A3C4" },
        fake:   { DEFAULT: "#FF4757", dim: "#C0392B" },
        real:   { DEFAULT: "#00F5A0", dim: "#00C47D" },
        warn:   { DEFAULT: "#FFB020", dim: "#CC8C1A" },
      },
      backgroundImage: {
        "grid-pattern": "linear-gradient(rgba(0,212,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(0,212,255,0.03) 1px, transparent 1px)",
      },
      backgroundSize: {
        "grid": "40px 40px",
      },
      boxShadow: {
        "cyan-glow": "0 0 30px rgba(0,212,255,0.15)",
        "fake-glow": "0 0 30px rgba(255,71,87,0.2)",
        "real-glow": "0 0 30px rgba(0,245,160,0.2)",
      },
    },
  },
  plugins: [],
};
