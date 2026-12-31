"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

function haptic(intensity: "LIGHT" | "MEDIUM" | "HEAVY" = "LIGHT") {
  try {
    (window as any).ReactNativeWebView?.postMessage(
      JSON.stringify({ type: "HAPTIC", intensity })
    );
  } catch {}
}

export default function NativeAppLaunch() {
  const [mode, setMode] = useState<"LOGIN" | "REGISTER">("LOGIN");
  const [role, setRole] = useState<"STUDENT" | "TEACHER">("STUDENT");

  const [identifier, setIdentifier] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("mode") === "register") {
        setMode("REGISTER");
      }
    } catch {}
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setError("Enter your email/username and password.");
      haptic("HEAVY");
      return;
    }

    setLoading(true);
    setError(null);
    haptic("MEDIUM");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data?.error || "Invalid credentials. Please try again.");
        haptic("HEAVY");
        setLoading(false);
        return;
      }

      haptic("MEDIUM");
      const target =
        data?.role === "TEACHER" || data?.role === "FACULTY" || data?.role === "ADMIN"
          ? "/teacher"
          : "/dashboard";
      window.location.replace(target);
    } catch {
      setError("Network issue. Check your connection and retry.");
      haptic("HEAVY");
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || password.length < 6) {
      setError("Fill in your name, email, and a password (6+ characters).");
      haptic("HEAVY");
      return;
    }

    setLoading(true);
    setError(null);
    haptic("MEDIUM");

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          role,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data?.error || "Could not create account. Try another email or name.");
        haptic("HEAVY");
        setLoading(false);
        return;
      }

      haptic("MEDIUM");
      window.location.replace(role === "TEACHER" ? "/teacher" : "/dashboard");
    } catch {
      setError("Network issue. Check your connection and retry.");
      haptic("HEAVY");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full bg-[#0B0F19] text-white flex flex-col justify-between relative overflow-x-hidden select-none">
      {/* Subtle Native Ambient Glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[360px] h-[260px] rounded-full bg-indigo-600/25 blur-[95px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute top-28 -right-24 w-[220px] h-[220px] rounded-full bg-violet-500/15 blur-[85px]"
      />

      {/* Top Native Brand Hero */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 pt-8 pb-6 text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35 }}
          className="w-20 h-20 rounded-[26px] p-1 bg-gradient-to-br from-indigo-500/40 via-violet-500/25 to-white/10 shadow-[0_18px_50px_rgba(79,70,229,0.35)] mb-5"
        >
          <img
            src="/gurucool-logo.svg"
            alt="GuruCool"
            className="w-full h-full rounded-[22px] object-cover bg-[#121829]"
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.05 }}
          className="space-y-1.5"
        >
          <h1 className="text-[28px] font-black tracking-tight text-white">
            GuruCool
          </h1>
          <p className="text-[13px] font-medium text-slate-400 max-w-[260px] mx-auto leading-snug">
            Your personal AI classroom, live lectures &amp; direct faculty mentorship
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4, delay: 0.12 }}
          className="mt-5 flex items-center justify-center gap-2 flex-wrap"
        >
          {["GuruAI 24/7", "Live Classes", "1-on-1 Hubs"].map((pill) => (
            <span
              key={pill}
              className="px-3 py-1 rounded-full bg-white/[0.06] border border-white/[0.08] text-[11px] font-bold text-indigo-200"
            >
              {pill}
            </span>
          ))}
        </motion.div>
      </div>

      {/* Bottom-Anchored Native Auth Sheet */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.08 }}
        className="relative z-10 w-full max-w-md mx-auto rounded-t-[32px] bg-[#131929] border-t border-x border-white/[0.09] px-6 pt-5 pb-9 shadow-[0_-20px_60px_rgba(0,0,0,0.55)]"
      >
        <div className="w-10 h-1 rounded-full bg-white/15 mx-auto mb-5" />

        {/* Native Segmented Control */}
        <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#0B0F19] border border-white/[0.07] mb-5">
          {(["LOGIN", "REGISTER"] as const).map((tab) => {
            const active = mode === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  haptic("LIGHT");
                  setMode(tab);
                  setError(null);
                }}
                className={`py-2.5 rounded-xl text-xs font-extrabold transition-all ${
                  active
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-950/50"
                    : "text-slate-400 active:text-white"
                }`}
              >
                {tab === "LOGIN" ? "Sign In" : "Create Account"}
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          {mode === "LOGIN" ? (
            <motion.form
              key="login-form"
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              transition={{ duration: 0.18 }}
              onSubmit={handleLogin}
              className="space-y-3.5"
            >
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Email or Username
                </label>
                <input
                  type="text"
                  autoCapitalize="none"
                  autoCorrect="off"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter your email or name"
                  className="w-full px-4 py-3.5 rounded-2xl bg-[#0B0F19] border border-white/10 focus:border-indigo-500 focus:outline-none text-[15px] text-white placeholder:text-slate-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-4 py-3.5 pr-14 rounded-2xl bg-[#0B0F19] border border-white/10 focus:border-indigo-500 focus:outline-none text-[15px] text-white placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-1 text-[11px] font-extrabold text-indigo-400"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              {error && (
                <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs font-semibold text-rose-200">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-1 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 active:scale-[0.98] disabled:opacity-60 text-white text-sm font-black shadow-lg shadow-indigo-950/60 transition-transform"
              >
                {loading ? "Signing you in..." : "Sign In"}
              </button>
            </motion.form>
          ) : (
            <motion.form
              key="register-form"
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.18 }}
              onSubmit={handleRegister}
              className="space-y-3"
            >
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "STUDENT", label: "I'm a Student" },
                    { id: "TEACHER", label: "I'm Faculty" },
                  ] as const
                ).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      haptic("LIGHT");
                      setRole(r.id);
                    }}
                    className={`py-2.5 rounded-xl text-xs font-extrabold border transition-all ${
                      role === r.id
                        ? "bg-indigo-500/20 border-indigo-400/60 text-indigo-200"
                        : "bg-[#0B0F19] border-white/10 text-slate-400"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>

              <input
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full Name"
                className="w-full px-4 py-3 rounded-2xl bg-[#0B0F19] border border-white/10 focus:border-indigo-500 focus:outline-none text-[15px] text-white placeholder:text-slate-500"
              />

              <input
                type="email"
                autoCapitalize="none"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="w-full px-4 py-3 rounded-2xl bg-[#0B0F19] border border-white/10 focus:border-indigo-500 focus:outline-none text-[15px] text-white placeholder:text-slate-500"
              />

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create password (6+ chars)"
                  className="w-full px-4 py-3 pr-14 rounded-2xl bg-[#0B0F19] border border-white/10 focus:border-indigo-500 focus:outline-none text-[15px] text-white placeholder:text-slate-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-1 text-[11px] font-extrabold text-indigo-400"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>

              {error && (
                <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs font-semibold text-rose-200">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-1 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 active:scale-[0.98] disabled:opacity-60 text-white text-sm font-black shadow-lg shadow-indigo-950/60 transition-transform"
              >
                {loading ? "Creating account..." : "Create Account"}
              </button>
            </motion.form>
          )}
        </AnimatePresence>

        <p className="mt-5 text-center text-[10.5px] font-semibold text-slate-500 tracking-wide">
          House of GnOvATech • Secure Encrypted Classroom
        </p>
      </motion.div>
    </div>
  );
}
