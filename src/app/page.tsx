"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

type ShowcaseTab = "mastery" | "live" | "hubs";

export default function LandingPage() {
  const [activeTab, setActiveTab] = useState<ShowcaseTab>("mastery");

  return (
    <div
      id="gc-flagship-landing"
      className="min-h-screen bg-[#04060D] text-slate-50 selection:bg-indigo-500/30 selection:text-indigo-200 overflow-x-hidden relative"
    >
      {/* AMBIENT ARCHITECTURAL BACKGROUND */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute inset-0 gc-dot-grid [mask-image:radial-gradient(ellipse_80%_60%_at_50%_0%,#000_55%,transparent_100%)]" />
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[480px] rounded-full bg-indigo-600/20 blur-[140px]" />
        <div className="absolute top-[28%] -right-32 w-[460px] h-[460px] rounded-full bg-emerald-500/10 blur-[130px]" />
        <div className="absolute top-[55%] -left-32 w-[460px] h-[460px] rounded-full bg-violet-600/10 blur-[130px]" />
      </div>

      {/* FLOATING GLASSMORPHIC NAVIGATION BAR */}
      <header className="sticky top-0 z-50 px-4 pt-3 sm:pt-4">
        <div className="max-w-6xl mx-auto rounded-2xl bg-[#0A0E1A]/80 backdrop-blur-xl border border-white/[0.08] shadow-[0_8px_32px_rgba(0,0,0,0.45)] px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="relative">
              <div className="absolute -inset-1 rounded-xl bg-indigo-500/30 blur opacity-60 group-hover:opacity-100 transition-opacity" />
              <img
                src="/gurucool-logo.svg"
                alt="GuruCool"
                className="relative w-9 h-9 rounded-xl object-cover border border-white/15"
              />
            </div>
            <div className="flex flex-col">
              <span className="text-base sm:text-lg font-extrabold tracking-tight text-white leading-none">
                GuruCool<span className="text-indigo-400">.</span>
              </span>
              <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-slate-400 mt-1">
                by GnOvATech
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs font-semibold text-slate-300">
            <a href="#ecosystem" className="hover:text-white transition-colors">
              Architecture
            </a>
            <a href="#inauguration" className="hover:text-white transition-colors">
              Live Telemetry
            </a>
            <a href="#outcomes" className="hover:text-white transition-colors">
              AI Mastery
            </a>
            <a href="#leadership" className="hover:text-white transition-colors">
              GnOvATech
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl bg-white text-slate-950 hover:bg-indigo-50 font-bold text-xs sm:text-sm tracking-tight shadow-[0_0_24px_rgba(255,255,255,0.18)] transition-all active:scale-[0.98]"
            >
              <span>Portal Sign In</span>
              <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none">
                <path
                  d="M3.5 8H12.5M12.5 8L8.5 4M12.5 8L8.5 12"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
      <main className="relative z-10">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 sm:pt-20 pb-16 sm:pb-24 text-center">
          {/* Eyebrow Status Badge */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
            className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.1] backdrop-blur-md mb-7"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
            </span>
            <span className="font-mono text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-300">
              Phygital Learning OS • Made in India
            </span>
          </motion.div>

          {/* Editorial Display Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.08, ease: EASE_OUT_EXPO }}
            className="max-w-4xl mx-auto text-[38px] sm:text-6xl lg:text-[72px] font-extrabold tracking-[-0.04em] leading-[1.04] text-white"
          >
            Where Elite Pedagogy Meets{" "}
            <span className="bg-gradient-to-r from-indigo-400 via-sky-300 to-emerald-300 bg-clip-text text-transparent">
              Real-Time AI Mastery.
            </span>
          </motion.h1>

          {/* Crisp Subheadline */}
          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.16, ease: EASE_OUT_EXPO }}
            className="max-w-2xl mx-auto mt-6 text-base sm:text-lg text-slate-400 leading-relaxed font-normal"
          >
            <strong className="text-slate-200 font-semibold">GuruCool by GnOvATech</strong>{" "}
            unifies sub-second live classroom broadcasts, AI-triaged doubt resolution, and
            cohort-isolated 1-on-1 faculty mentorship into a single distraction-free academic
            workspace.
          </motion.p>

          {/* Dual High-Contrast CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.24, ease: EASE_OUT_EXPO }}
            className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3.5"
          >
            <Link
              href="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm tracking-tight shadow-[0_0_40px_rgba(79,70,229,0.45)] border border-indigo-400/30 transition-all active:scale-[0.98]"
            >
              <span>Enter Academic Workspace</span>
              <svg className="w-4 h-4" viewBox="0 0 16 16" fill="none">
                <path
                  d="M3.5 8H12.5M12.5 8L8.5 4M12.5 8L8.5 12"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>

            <a
              href="#ecosystem"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-4 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 font-semibold text-sm border border-white/[0.1] backdrop-blur-md transition-all"
            >
              <span>Explore Platform Architecture</span>
            </a>
          </motion.div>

          {/* INTERACTIVE LIVE PRODUCT PREVIEW STAGE */}
          <motion.div
            id="inauguration"
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.32, ease: EASE_OUT_EXPO }}
            className="mt-14 sm:mt-16 max-w-5xl mx-auto text-left"
          >
            <div className="rounded-3xl bg-[#0A0F1D]/90 border border-white/[0.1] shadow-[0_24px_90px_rgba(0,0,0,0.75)] backdrop-blur-2xl overflow-hidden">
              {/* Window Chrome + Interactive Switcher */}
              <div className="px-4 sm:px-6 py-3.5 border-b border-white/[0.08] bg-white/[0.02] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                  <span className="ml-2 font-mono text-[11px] text-slate-400 hidden sm:inline">
                    workspace.gurucool.edu • v3.4-prod
                  </span>
                </div>

                {/* Interactive Module Switcher */}
                <div className="flex items-center gap-1 p-1 rounded-xl bg-black/40 border border-white/[0.07]">
                  {(
                    [
                      { id: "mastery", label: "AI Mastery" },
                      { id: "live", label: "Live Studio" },
                      { id: "hubs", label: "Cohort Hubs" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        activeTab === tab.id
                          ? "bg-indigo-600 text-white shadow-sm"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dynamic Preview Canvas */}
              <div className="p-5 sm:p-8 min-h-[290px] flex flex-col justify-between">
                <AnimatePresence mode="wait">
                  {activeTab === "mastery" && (
                    <motion.div
                      key="mastery"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.22 }}
                      className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
                    >
                      <div className="lg:col-span-7 space-y-4">
                        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-indigo-500/15 border border-indigo-400/25 font-mono text-[10px] font-bold text-indigo-300 uppercase">
                          BKT + IRT θ + Ebbinghaus Retention
                        </div>
                        <h3 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                          Psychometric Mastery Telemetry
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                          Every quiz attempt, doubt query, and live session updates your Bayesian
                          Knowledge Tracing probability in real time—pinpointing conceptual gaps
                          before exams.
                        </p>
                        <div className="grid grid-cols-3 gap-3 pt-1">
                          <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07]">
                            <div className="font-mono text-[10px] text-slate-400 uppercase">
                              BKT Mastery
                            </div>
                            <div className="text-lg sm:text-2xl font-black text-emerald-400 mt-1">
                              94.2%
                            </div>
                          </div>
                          <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07]">
                            <div className="font-mono text-[10px] text-slate-400 uppercase">
                              IRT Ability θ
                            </div>
                            <div className="text-lg sm:text-2xl font-black text-indigo-300 mt-1">
                              +2.48
                            </div>
                          </div>
                          <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.07]">
                            <div className="font-mono text-[10px] text-slate-400 uppercase">
                              AI Triage
                            </div>
                            <div className="text-lg sm:text-2xl font-black text-sky-300 mt-1">
                              &lt; 0.4s
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="lg:col-span-5 rounded-2xl bg-[#060913] border border-white/[0.08] p-5 space-y-3.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400">
                            ● Instant Doubt Triage
                          </span>
                          <span className="font-mono text-[10px] text-slate-500">
                            Physical Chemistry
                          </span>
                        </div>
                        <div className="p-3 rounded-xl bg-white/[0.04] text-xs text-slate-200 font-medium">
                          “How does temperature alter equilibrium potential in the Nernst equation?”
                        </div>
                        <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-400/20 text-xs text-indigo-100 leading-relaxed">
                          <span className="font-bold text-indigo-300 block mb-1">
                            GuruCool AI Resolution:
                          </span>
                          As temperature T rises, the thermal voltage factor (RT/nF) scales
                          linearly, amplifying the logarithmic reaction quotient shift ln(Q).
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {activeTab === "live" && (
                    <motion.div
                      key="live"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.22 }}
                      className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
                    >
                      <div className="lg:col-span-7 space-y-4">
                        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-rose-500/15 border border-rose-400/25 font-mono text-[10px] font-bold text-rose-300 uppercase">
                          ● Live Mission Control • Zero-Buffer Stream
                        </div>
                        <h3 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                          Sub-Second Classroom Broadcasts
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                          Faculty launch live sessions in one tap from desktop or mobile. Students
                          join with synchronized digital whiteboards, live telemetry polls, and
                          instant hand-raise queues.
                        </p>
                        <div className="flex flex-wrap gap-2.5 pt-1 font-mono text-[11px]">
                          <span className="px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-slate-200">
                            Latency: 18ms
                          </span>
                          <span className="px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-emerald-300">
                            4K Whiteboard Sync
                          </span>
                          <span className="px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-indigo-300">
                            Auto-Archived Notes
                          </span>
                        </div>
                      </div>

                      <div className="lg:col-span-5 rounded-2xl bg-[#060913] border border-white/[0.08] p-5 space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-300 font-mono text-[10px] font-bold">
                            ON AIR • 142 STUDENTS
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">00:42:19</span>
                        </div>
                        <div className="h-24 rounded-xl bg-gradient-to-br from-indigo-950/80 via-slate-900 to-emerald-950/50 border border-white/[0.07] flex items-center justify-center">
                          <div className="text-center">
                            <div className="font-mono text-xs font-bold text-white">
                              Quantum Mechanics & Wavefunctions
                            </div>
                            <div className="text-[11px] text-slate-400 mt-1">
                              Faculty Stream • Encrypted Cohort Room
                            </div>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {activeTab === "hubs" && (
                    <motion.div
                      key="hubs"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.22 }}
                      className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
                    >
                      <div className="lg:col-span-7 space-y-4">
                        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-400/25 font-mono text-[10px] font-bold text-emerald-300 uppercase">
                          Strict Cohort & Role Isolation
                        </div>
                        <h3 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                          Subject-Partitioned Course Hubs
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                          Each subject and assigned faculty operates inside an isolated channel
                          with dedicated 1-on-1 faculty consultation threads—eliminating cross-batch
                          noise and session leakage.
                        </p>
                      </div>

                      <div className="lg:col-span-5 rounded-2xl bg-[#060913] border border-white/[0.08] p-5 space-y-3">
                        <div className="flex items-center justify-between text-xs font-bold text-white pb-2 border-b border-white/[0.06]">
                          <span># Organic-Chemistry-Cohort</span>
                          <span className="text-[10px] font-mono text-emerald-400">VERIFIED</span>
                        </div>
                        <div className="space-y-2 text-xs">
                          <div className="p-2.5 rounded-xl bg-white/[0.04] text-slate-300">
                            <span className="font-bold text-indigo-300">Student:</span> Uploaded
                            stereochemistry mechanism sheet for review.
                          </div>
                          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-100">
                            <span className="font-bold text-emerald-300">Faculty:</span> Approved —
                            1-on-1 doubt slot scheduled at 18:30 IST.
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        </section>

        {/* TELEMETRY & TRUST STRIP */}
        <section id="outcomes" className="border-y border-white/[0.07] bg-white/[0.015]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            {[
              { metric: "0ms", label: "SWR Instant View Hydration" },
              { metric: "100%", label: "Cohort & Role Session Isolation" },
              { metric: "24/7", label: "Autonomous AI Doubt Triage" },
              { metric: "3-OS", label: "Web • Android • Windows Native" },
            ].map((stat) => (
              <div key={stat.label} className="text-center sm:text-left">
                <div className="font-mono text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                  {stat.metric}
                </div>
                <div className="text-xs sm:text-sm text-slate-400 mt-1 font-medium">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ASYMMETRIC BENTO GRID: CORE ARCHITECTURE */}
        <section id="ecosystem" className="max-w-6xl mx-auto px-4 sm:px-6 py-20 sm:py-28">
          <div className="max-w-2xl mb-12 sm:mb-16">
            <span className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-indigo-400">
              01 // Phygital Architecture
            </span>
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-white mt-3 leading-tight">
              Engineered like mission-critical software. Built for classrooms.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* Card 01 — 7 Cols */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
              className="md:col-span-7 rounded-3xl bg-[#0A0F1D]/85 border border-white/[0.08] hover:border-indigo-500/40 p-7 sm:p-9 transition-colors relative overflow-hidden group"
            >
              <div className="flex items-center justify-between mb-6">
                <span className="font-mono text-xs font-bold px-3 py-1 rounded-lg bg-indigo-500/15 text-indigo-300 border border-indigo-400/20">
                  01 • LIVE MISSION CONTROL
                </span>
                <span className="font-mono text-[11px] text-emerald-400">● WebRTC Ready</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                Zero-Buffer Interactive Broadcasts
              </h3>
              <p className="text-sm text-slate-400 mt-3 leading-relaxed max-w-xl">
                Synchronized digital whiteboards, instant student telemetry, and low-latency audio/video
                engineered to stay crisp even on fluctuating mobile 5G networks.
              </p>
              <div className="mt-7 pt-5 border-t border-white/[0.06] flex flex-wrap gap-2 font-mono text-[11px] text-slate-300">
                <span className="px-2.5 py-1 rounded-md bg-white/[0.04]">Adaptive Bitrate</span>
                <span className="px-2.5 py-1 rounded-md bg-white/[0.04]">Faculty Command Studio</span>
                <span className="px-2.5 py-1 rounded-md bg-white/[0.04]">Session Recording</span>
              </div>
            </motion.div>

            {/* Card 02 — 5 Cols */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, delay: 0.06, ease: EASE_OUT_EXPO }}
              className="md:col-span-5 rounded-3xl bg-[#0A0F1D]/85 border border-white/[0.08] hover:border-emerald-500/40 p-7 sm:p-9 transition-colors flex flex-col justify-between"
            >
              <div>
                <span className="font-mono text-xs font-bold px-3 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-400/20">
                  02 • AI DOUBT TRIAGE
                </span>
                <h3 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight mt-6">
                  Instant Pedagogical Reasoning
                </h3>
                <p className="text-sm text-slate-400 mt-3 leading-relaxed">
                  Conceptual questions receive immediate step-by-step derivations, while deep
                  curriculum edge cases escalate automatically to your assigned faculty queue.
                </p>
              </div>
              <div className="mt-6 font-mono text-[11px] text-emerald-300">
                → Escalation-aware triage pipeline
              </div>
            </motion.div>

            {/* Card 03 — 5 Cols */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, delay: 0.1, ease: EASE_OUT_EXPO }}
              className="md:col-span-5 rounded-3xl bg-[#0A0F1D]/85 border border-white/[0.08] hover:border-sky-500/40 p-7 sm:p-9 transition-colors flex flex-col justify-between"
            >
              <div>
                <span className="font-mono text-xs font-bold px-3 py-1 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-400/20">
                  03 • COGNITIVE ANALYTICS
                </span>
                <h3 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight mt-6">
                  BKT & Ebbinghaus Memory Curves
                </h3>
                <p className="text-sm text-slate-400 mt-3 leading-relaxed">
                  Tracks per-topic retention decay and IRT proficiency scores so every learner knows
                  exactly what to revise and when.
                </p>
              </div>
              <div className="mt-6 font-mono text-[11px] text-sky-300">
                → Real-time dossier completeness
              </div>
            </motion.div>

            {/* Card 04 — 7 Cols */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, delay: 0.14, ease: EASE_OUT_EXPO }}
              className="md:col-span-7 rounded-3xl bg-[#0A0F1D]/85 border border-white/[0.08] hover:border-violet-500/40 p-7 sm:p-9 transition-colors"
            >
              <div className="flex items-center justify-between mb-6">
                <span className="font-mono text-xs font-bold px-3 py-1 rounded-lg bg-violet-500/15 text-violet-300 border border-violet-400/20">
                  04 • COHORT HUBS & 1-ON-1 MENTORSHIP
                </span>
                <span className="font-mono text-[11px] text-slate-400">OWASP Hardened</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                Distraction-Free Academic Channels
              </h3>
              <p className="text-sm text-slate-400 mt-3 leading-relaxed max-w-xl">
                Strict cryptographic role boundaries separate Student Workspaces from Faculty
                Resolution Centers, pairing group subject hubs with scheduled 1-on-1 mentorship
                threads.
              </p>
              <div className="mt-7 pt-5 border-t border-white/[0.06] flex flex-wrap gap-2 font-mono text-[11px] text-slate-300">
                <span className="px-2.5 py-1 rounded-md bg-white/[0.04]">Android APK</span>
                <span className="px-2.5 py-1 rounded-md bg-white/[0.04]">Windows Desktop .EXE</span>
                <span className="px-2.5 py-1 rounded-md bg-white/[0.04]">Progressive Web</span>
              </div>
            </motion.div>
          </div>
        </section>

        {/* HOUSE OF GNOVATECH BRAND & LEADERSHIP SECTION */}
        <section id="leadership" className="max-w-6xl mx-auto px-4 sm:px-6 pb-20 sm:pb-28">
          <div className="rounded-3xl bg-gradient-to-br from-[#0D1326] via-[#090D1A] to-[#060912] border border-white/[0.1] p-8 sm:p-12 relative overflow-hidden">
            <div className="absolute -right-20 -bottom-20 w-80 h-80 rounded-full bg-indigo-500/15 blur-[90px] pointer-events-none" />

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 relative z-10">
              <div className="space-y-4 max-w-2xl">
                <div className="inline-flex items-center gap-3">
                  <img
                    src="/gnovatech-logo.svg"
                    alt="House of GnOvATech"
                    className="w-10 h-10 rounded-xl border border-white/15 bg-white/5 p-1"
                  />
                  <div>
                    <div className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-indigo-400">
                      House of GnOvATech
                    </div>
                    <div className="text-sm font-bold text-slate-200">
                      Bachhon Ki Nayi Udaan • Made in India
                    </div>
                  </div>
                </div>

                <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
                  Ready to step into your Academic Workspace?
                </h2>
                <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
                  Sign in with your verified Student or Faculty credentials to access live
                  classes, psychometric mastery insights, and cohort resolution hubs.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col gap-3 flex-shrink-0">
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2 px-7 py-4 rounded-2xl bg-white text-slate-950 hover:bg-indigo-50 font-extrabold text-sm tracking-tight shadow-xl transition-all"
                >
                  <span>Authenticate Identity →</span>
                </Link>
                <Link
                  href="/contact-support"
                  className="inline-flex items-center justify-center px-7 py-3.5 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 font-semibold text-xs border border-white/[0.1] transition-all"
                >
                  Institutional Onboarding & Support
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* PRECISION FOOTER */}
      <footer className="relative z-10 border-t border-white/[0.08] bg-[#03050A]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <img
              src="/gurucool-logo.svg"
              alt="GuruCool"
              className="w-7 h-7 rounded-lg border border-white/15"
            />
            <span className="text-xs sm:text-sm font-bold text-slate-300">
              GuruCool by GnOvATech{" "}
              <span className="text-slate-500 font-normal">
                • AI • Innovate • Elevate
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-xs font-medium text-slate-400">
            <Link href="/login" className="hover:text-white transition-colors">
              Portal Login
            </Link>
            <Link href="/privacy-policy" className="hover:text-white transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms-of-service" className="hover:text-white transition-colors">
              Terms of Service
            </Link>
            <Link href="/contact-support" className="hover:text-white transition-colors">
              Contact Support
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
