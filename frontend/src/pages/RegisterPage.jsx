import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import toast from "react-hot-toast";
import { useAuthStore } from "../store/authStore";

export default function RegisterPage() {
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const { register, isLoading } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password.length < 6) return toast.error("Password must be at least 6 characters");
    const result = await register(form.name, form.email, form.password);
    if (result.success) {
      toast.success("Account created!");
      navigate("/dashboard");
    } else {
      toast.error(result.message);
    }
  };

  const field = (key, label, type = "text", placeholder = "") => (
    <div>
      <label className="block text-xs text-ghost mb-1.5 font-medium">{label}</label>
      <input
        type={type} required
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        className="w-full bg-panel border border-border rounded-lg px-4 py-2.5 text-sm text-text placeholder-muted focus:outline-none focus:border-cyan/40 transition-colors"
        placeholder={placeholder}
      />
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-sm"
    >
      <div className="glass rounded-2xl p-8">
        <div className="flex items-center gap-2 mb-8">
          <div className="w-7 h-7 rounded-lg bg-cyan/10 border border-cyan/20 flex items-center justify-center">
            <svg className="w-3.5 h-3.5 text-cyan" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>
            </svg>
          </div>
          <span className="font-display text-sm font-semibold tracking-widest uppercase">DeepVision</span>
        </div>

        <h1 className="font-display text-2xl font-bold mb-1">Create account</h1>
        <p className="text-ghost text-sm mb-6">Start detecting deepfakes instantly</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {field("name", "Full name", "text", "Alex Johnson")}
          {field("email", "Email", "email", "you@example.com")}
          {field("password", "Password", "password", "Min. 6 characters")}
          <button
            type="submit" disabled={isLoading}
            className="w-full py-2.5 rounded-lg bg-cyan text-void font-display font-bold text-sm tracking-wide hover:bg-cyan-dim transition-all disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isLoading ? "Creating account…" : "Create account"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-ghost">
          Already have an account?{" "}
          <Link to="/login" className="text-cyan hover:underline">Sign in</Link>
        </p>
      </div>
    </motion.div>
  );
}
