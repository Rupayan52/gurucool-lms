"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";

export default function LoginPage() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.role === "TEACHER" || data.role === "FACULTY") {
          router.push("/teacher/resolution-center");
        } else if (data.role === "ADMIN") {
          router.push("/admin");
        } else {
          router.push("/dashboard");
        }
        router.refresh();
      } else {
        const data = await res.json();
        setError(data.error || "Incorrect email or password. Please try again.");
        setLoading(false);
      }
    } catch {
      setError("Could not connect right now. Please check your internet and try again.");
      setLoading(false);
    }
  };

  return (
    <div
      style={{ colorScheme: "light" }}
      className="min-h-screen bg-[#FBF9F5] text-[#141518] flex flex-col justify-between px-4 py-6 sm:p-8 relative overflow-hidden"
    >
      {/* Subtle daylight ambient glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[620px] h-[340px] rounded-full bg-indigo-200/35 blur-[110px]" />
        <div className="absolute bottom-0 right-0 w-[340px] h-[340px] rounded-full bg-amber-200/25 blur-[100px]" />
      </div>

      {/* Top Back Bar */}
      <div className="relative z-10 max-w-md w-full mx-auto flex items-center justify-between pt-1">
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/90 hover:bg-white border border-[#E8E4DC] text-xs font-semibold text-slate-700 shadow-xs transition-colors"
        >
          <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none">
            <path
              d="M10 3.5L5.5 8L10 12.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>Home</span>
        </Link>

        <span className="text-[11px] font-semibold text-slate-500">
          Student &amp; Faculty Sign In
        </span>
      </div>

      {/* Main Card */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-[430px] mx-auto my-auto py-8"
      >
        <div className="bg-white rounded-[28px] border border-[#E8E4DC] shadow-[0_20px_60px_rgba(20,21,24,0.06)] p-6 sm:p-9">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center mb-8">
            <div className="w-14 h-14 rounded-2xl bg-[#FBF9F5] border border-[#E8E4DC] p-1.5 shadow-xs mb-4">
              <img
                src="/gurucool-logo.svg"
                alt="GuruCool"
                className="w-full h-full rounded-xl object-cover"
              />
            </div>
            <h1 className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-[#141518]">
              Welcome back to GuruCool
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-xs leading-relaxed">
              Sign in to pick up your live classes, notes, and doubts right where you left off.
            </p>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200/80 text-rose-700 text-xs sm:text-sm font-medium flex items-start gap-2.5"
            >
              <span className="mt-0.5 text-rose-500 font-bold">!</span>
              <span>{error}</span>
            </motion.div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            {/* Floating-Label Style Email Input */}
            <div className="relative">
              <label
                htmlFor="gc-login-email"
                className="absolute -top-2.5 left-3.5 px-1.5 bg-white text-[11px] font-bold text-indigo-600 z-10"
              >
                Email Address
              </label>
              <input
                id="gc-login-email"
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-2xl bg-white border-[1.5px] border-slate-200 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10 text-sm font-medium text-[#141518] placeholder:text-slate-400 px-4 py-3.5 outline-none transition-all"
              />
            </div>

            {/* Floating-Label Style Password Input */}
            <div className="space-y-2">
              <div className="relative">
                <label
                  htmlFor="gc-login-password"
                  className="absolute -top-2.5 left-3.5 px-1.5 bg-white text-[11px] font-bold text-indigo-600 z-10"
                >
                  Password
                </label>
                <input
                  id="gc-login-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-2xl bg-white border-[1.5px] border-slate-200 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10 text-sm font-medium text-[#141518] placeholder:text-slate-400 pl-4 pr-12 py-3.5 outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-indigo-600 transition-colors"
                >
                  {showPassword ? (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.542-7a10.05 10.05 0 015.058-5.058m1.28-1.28A10.05 10.05 0 0112 5c4.478 0 8.268 2.943 9.542 7a10.05 10.05 0 01-1.28 1.28m-1.42 1.42a3 3 0 01-4.242-4.242M3 3l18 18" />
                    </svg>
                  )}
                </button>
              </div>

              <div className="flex justify-end">
                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors"
                >
                  Forgot password?
                </Link>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !identifier.trim() || !password}
              className="w-full py-3.5 px-5 rounded-2xl bg-[#141518] hover:bg-indigo-600 disabled:bg-slate-300 disabled:text-slate-500 text-white font-bold text-sm sm:text-[15px] shadow-[0_10px_24px_rgba(20,21,24,0.12)] transition-all active:scale-[0.98]"
            >
              {loading ? "Opening your classroom..." : "Continue to Classroom →"}
            </button>
          </form>

          {/* Warm Sign-Up Prompt */}
          <div className="mt-7 pt-6 border-t border-[#F0EDE6] text-center">
            <p className="text-xs sm:text-sm text-slate-600">
              New to GuruCool?{" "}
              <Link
                href="/register"
                className="font-bold text-indigo-600 hover:text-indigo-800 hover:underline"
              >
                Create your free account
              </Link>
            </p>
          </div>
        </div>
      </motion.div>

      {/* Quiet Brand Sign-off */}
      <div className="relative z-10 text-center pb-2">
        <p className="text-[11px] font-medium text-slate-400">
          Bachhon Ki Nayi Udaan • House of GnOvATech
        </p>
      </div>
    </div>
  );
}
