"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence, useScroll, useSpring } from "framer-motion";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

type DeskTab = "doubt" | "classroom" | "compare";
type RoleView = "student" | "teacher";

interface DoubtSample {
  id: string;
  tag: string;
  question: string;
  steps: string[];
  examTip: string;
}

const DOUBT_SAMPLES: DoubtSample[] = [
  {
    id: "ice",
    tag: "Science • Class 9–10",
    question: "Why does ice float on water even though it is a solid?",
    steps: [
      "Most liquids shrink and get heavier when they freeze—water does the exact opposite.",
      "As water freezes, its molecules lock into open hexagonal rings with tiny air-like pockets between them.",
      "Because the same weight now takes up more space, ice becomes ~9% lighter than liquid water and floats.",
    ],
    examTip: "Write this keyword in exams: 'Open cage-like hydrogen-bonded structure reduces density.'",
  },
  {
    id: "trig",
    tag: "Maths • Daily Trick",
    question: "How do I stop mixing up sin, cos, and tan during tests?",
    steps: [
      "Use the timeless rhythm: Pandit Badri Prasad / Har Har Bole (P-B-P / H-H-B).",
      "Read vertically: Sin = P/H, Cos = B/H, and Tan = P/B.",
      "Quick sanity check: Hypotenuse is always the longest side, so sin and cos can never exceed 1.",
    ],
    examTip: "Always label Opposite (P) across from the given angle θ first—never guess by orientation.",
  },
  {
    id: "nernst",
    tag: "Chemistry • Class 12 / JEE",
    question: "What does the Nernst equation actually mean in plain English?",
    steps: [
      "Standard cell voltage (E°) only holds in perfect textbook lab conditions (1 M concentration, 298 K).",
      "In real life, as a battery runs, reactant concentrations drop and temperature changes.",
      "The Nernst equation simply updates E° to tell you the battery's true voltage right now.",
    ],
    examTip: "At 298 K, skip the long constants and use E = E° − (0.0591 / n) log Q directly.",
  },
];

const ROLE_DATA: Record<
  RoleView,
  {
    eyebrow: string;
    title: string;
    subtitle: string;
    cards: { num: string; title: string; copy: string; pill: string }[];
    closingPrompt: string;
  }
> = {
  student: {
    eyebrow: "For Students & Parents",
    title: "Study with a clear mind, not ten open apps.",
    subtitle:
      "Every live class, handwritten note, quiz score, and teacher reply lives in one quiet room built for daily consistency.",
    cards: [
      {
        num: "01",
        title: "Ask without feeling shy",
        copy: "Never hold back a question in a crowded batch again. Get a clear, judgment-free answer in seconds—or message your teacher privately.",
        pill: "24/7 Doubt Desk",
      },
      {
        num: "02",
        title: "Front-bench clarity, anywhere",
        copy: "Watch live classes smoothly even on ordinary mobile data. Every whiteboard slide and formula is saved neatly under the chapter.",
        pill: "Low-Data Live Class",
      },
      {
        num: "03",
        title: "Calm exam preparation",
        copy: "Instead of panicking the night before, see which chapters are strong and which two topics actually need 20 minutes of revision today.",
        pill: "Smart Revision",
      },
    ],
    closingPrompt: "Your subjects, notes, and teachers are waiting inside.",
  },
  teacher: {
    eyebrow: "For Educators & Coaching Faculty",
    title: "Teach at your best—without WhatsApp chaos.",
    subtitle:
      "Keep every batch separated, protect your personal phone number, and focus your time on the doubts that truly need a mentor.",
    cards: [
      {
        num: "01",
        title: "Clean rooms per batch & subject",
        copy: "Physics never mixes with Chemistry, and Class 10 never collides with Class 12. Share notices and notes in one structured place.",
        pill: "Zero Batch Clutter",
      },
      {
        num: "02",
        title: "Your time, respected",
        copy: "Everyday formula doubts are resolved immediately by GuruCool AI, while deeper student questions arrive neatly in your 1-on-1 queue.",
        pill: "Smart Resolution",
      },
      {
        num: "03",
        title: "Start class in one tap",
        copy: "Go live from your laptop or phone in seconds, track attendance effortlessly, and spot struggling students weeks before exams.",
        pill: "Live Studio",
      },
    ],
    closingPrompt: "Your Faculty Studio and student cohorts are ready inside.",
  },
};

export default function LandingPage() {
  const [deskTab, setDeskTab] = useState<DeskTab>("doubt");
  const [selectedDoubtId, setSelectedDoubtId] = useState<string>(DOUBT_SAMPLES[0].id);
  const [customQuestion, setCustomQuestion] = useState("");
  const [customReply, setCustomReply] = useState<string | null>(null);
  const [isThinking, setIsThinking] = useState(false);

  // Interactive Live Classroom states
  const [noteSaved, setNoteSaved] = useState(false);
  const [handRaised, setHandRaised] = useState(false);

  // Emotional Compare toggle
  const [compareAfter, setCompareAfter] = useState(true);

  // Role self-selection
  const [roleView, setRoleView] = useState<RoleView>("student");

  // Mobile Thumb-Zone Menu Drawer
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Subtle reading progress bar
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 24, restDelta: 0.001 });

  const activeDoubt = DOUBT_SAMPLES.find((d) => d.id === selectedDoubtId) || DOUBT_SAMPLES[0];
  const activeRole = ROLE_DATA[roleView];

  const handleTryCustomDoubt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customQuestion.trim()) return;
    setIsThinking(true);
    setCustomReply(null);
    const q = customQuestion.trim();
    setTimeout(() => {
      setIsThinking(false);
      setCustomReply(
        `Here is how GuruCool approaches "${q}": first we break the core concept into 3 plain steps, highlight the exact formula or keyword examiners look for, and—if it's from your school worksheet—let you escalate it straight to your subject teacher in one tap.`
      );
    }, 450);
  };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div
      id="gc-home-surface"
      className="min-h-screen bg-[#FBF9F5] text-[#141518] selection:bg-indigo-100 selection:text-indigo-950 overflow-x-hidden relative pb-24 md:pb-0"
    >
      {/* 2PX EDITORIAL READING PROGRESS LINE */}
      <motion.div
        style={{ scaleX }}
        className="fixed top-0 left-0 right-0 h-[2.5px] bg-gradient-to-r from-indigo-600 via-amber-500 to-emerald-500 origin-left z-[100]"
      />

      {/* AMBIENT WARM PAPER TEXTURE & SUNLIGHT DEPTH */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute inset-0 gc-editorial-grain [mask-image:radial-gradient(ellipse_90%_55%_at_50%_0%,#000_45%,transparent_100%)]" />
        <div className="absolute -top-36 left-1/2 -translate-x-1/2 w-[820px] h-[420px] rounded-full bg-indigo-200/30 blur-[130px]" />
        <div className="absolute top-[28%] -right-28 w-[360px] h-[360px] rounded-full bg-amber-200/30 blur-[120px]" />
        <div className="absolute top-[62%] -left-28 w-[360px] h-[360px] rounded-full bg-emerald-200/20 blur-[120px]" />
      </div>

      {/* =====================================================================
          DESKTOP-ONLY EDITORIAL NAVIGATION BAR (Hidden on Mobile Phones!)
         ===================================================================== */}
      <header className="hidden md:block sticky top-0 z-50 px-6 pt-4">
        <div className="max-w-5xl mx-auto rounded-2xl bg-[#FBF9F5]/85 backdrop-blur-xl border border-[#E8E4DC] shadow-[0_8px_30px_rgba(20,21,24,0.04)] px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <img
              src="/gurucool-logo.svg"
              alt="GuruCool"
              className="w-9 h-9 rounded-xl object-cover border border-[#E8E4DC]"
            />
            <div className="flex flex-col">
              <span className="text-[17px] font-extrabold tracking-tight text-[#141518] leading-none">
                GuruCool
              </span>
              <span className="text-[10px] font-semibold tracking-wide text-slate-500 mt-0.5">
                by GnOvATech
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-8 text-[13.5px] font-medium text-slate-600">
            <a href="#experience" className="hover:text-[#141518] transition-colors">
              Live Experience
            </a>
            <a href="#ecosystem" className="hover:text-[#141518] transition-colors">
              For Students &amp; Teachers
            </a>
            <a href="#daily-flow" className="hover:text-[#141518] transition-colors">
              Daily Rhythm
            </a>
            <a href="#leadership" className="hover:text-[#141518] transition-colors">
              GnOvATech
            </a>
          </nav>

          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#141518] hover:bg-indigo-700 text-white font-semibold text-xs tracking-tight transition-colors"
          >
            <span>Open Classroom</span>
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
      </header>

      {/* =====================================================================
          MOBILE-ONLY FEATHERLIGHT INLINE BRAND SIGNATURE (No Sticky Header!)
         ===================================================================== */}
      <div className="md:hidden relative z-10 px-5 pt-5 pb-1 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img
            src="/gurucool-logo.svg"
            alt="GuruCool"
            className="w-8 h-8 rounded-xl border border-[#E8E4DC] shadow-xs"
          />
          <div className="leading-tight">
            <span className="text-[15px] font-extrabold tracking-tight text-[#141518] block">
              GuruCool
            </span>
            <span className="text-[10px] font-medium text-slate-500 block">
              by GnOvATech
            </span>
          </div>
        </div>

        <Link
          href="/login"
          className="text-xs font-bold text-indigo-700 hover:text-indigo-900 px-3 py-1.5 rounded-full bg-indigo-50/90 border border-indigo-200/70 transition-colors"
        >
          Sign in →
        </Link>
      </div>

      {/* =====================================================================
          MAIN EDITORIAL STORY
         ===================================================================== */}
      <main className="relative z-10">
        {/* HERO SECTION — CALM, HUMAN, INVITING */}
        <section className="max-w-4xl mx-auto px-5 sm:px-6 pt-8 sm:pt-16 pb-12 sm:pb-16 text-center">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 border border-[#E8E4DC] shadow-[0_2px_10px_rgba(20,21,24,0.03)] mb-6"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span className="text-[11px] sm:text-xs font-semibold text-slate-700">
              Bachhon Ki Nayi Udaan • Made in India
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.06, ease: EASE }}
            className="text-[36px] sm:text-5xl lg:text-[64px] font-extrabold tracking-[-0.038em] leading-[1.06] text-[#141518]"
          >
            Where studying finally feels{" "}
            <span className="relative inline-block text-indigo-700">
              calm and clear.
              <svg
                className="w-full h-3 -mt-1.5 text-amber-400/85"
                viewBox="0 0 240 14"
                fill="none"
                preserveAspectRatio="none"
              >
                <path
                  d="M3 10.5C65 3 175 3 237 10.5"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.12, ease: EASE }}
            className="max-w-xl mx-auto mt-5 text-[15.5px] sm:text-lg text-slate-600 leading-relaxed"
          >
            Join live classes, clear doubts in plain language, and stay connected
            with your teachers—without endless WhatsApp forwards or distraction.
          </motion.p>

          {/* COOPERATIVE PATHS: EXPERIENCE FIRST, VOLUNTARY ENTRY SECOND */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.18, ease: EASE }}
            className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3"
          >
            <a
              href="#experience"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-4 rounded-2xl bg-[#141518] hover:bg-indigo-700 text-white font-bold text-sm sm:text-[15px] shadow-[0_14px_34px_rgba(20,21,24,0.16)] transition-all active:scale-[0.98]"
            >
              <span>Feel how it works</span>
              <span className="text-amber-300 text-xs">↓</span>
            </a>

            <Link
              href="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-4 rounded-2xl bg-white hover:bg-[#F5F2EB] text-[#141518] font-semibold text-sm sm:text-[15px] border border-[#E4DFD5] transition-all"
            >
              <span>Already have an account? Log in</span>
            </Link>
          </motion.div>

          {/* QUIET EVERYDAY CREDIBILITY LINE */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11.5px] font-medium text-slate-500">
            <span>✓ Smooth on 4G / 5G</span>
            <span>✓ Private teacher chats</span>
            <span>✓ Android, Windows &amp; Web</span>
          </div>
        </section>

        {/* =====================================================================
            THE "LIVE IT" INTERACTIVE STUDY DESK (3 TANGIBLE MICRO-EXPERIENCES)
           ===================================================================== */}
        <section id="experience" className="max-w-5xl mx-auto px-4 sm:px-6 pb-20 sm:pb-24">
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="rounded-[28px] sm:rounded-[34px] bg-white border border-[#E8E4DC] shadow-[0_24px_70px_rgba(20,21,24,0.06)] overflow-hidden"
          >
            {/* Interactive Mode Switcher Bar */}
            <div className="px-4 sm:px-8 pt-5 pb-4 border-b border-[#EFECE6] bg-[#FAF8F4] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-indigo-600 block">
                  Live Interactive Preview • Tap to try
                </span>
                <h2 className="text-lg sm:text-xl font-extrabold text-[#141518] tracking-tight mt-0.5">
                  Step inside a GuruCool study session
                </h2>
              </div>

              <div className="grid grid-cols-3 sm:inline-flex p-1 rounded-2xl bg-[#EFECE6] border border-[#E5E0D7]">
                {(
                  [
                    { id: "doubt", label: "Doubt Desk" },
                    { id: "classroom", label: "Live Class" },
                    { id: "compare", label: "Old vs New" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDeskTab(tab.id)}
                    className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                      deskTab === tab.id
                        ? "bg-white text-[#141518] shadow-sm"
                        : "text-slate-600 hover:text-[#141518]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Interactive Stage Content */}
            <div className="p-5 sm:p-8 min-h-[340px]">
              <AnimatePresence mode="wait">
                {/* 1. LIVE DOUBT DESK (TAP SAMPLES OR TYPE YOUR OWN) */}
                {deskTab === "doubt" && (
                  <motion.div
                    key="doubt"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.25 }}
                    className="space-y-5"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                      {DOUBT_SAMPLES.map((sample) => {
                        const isSelected = sample.id === activeDoubt.id && !customReply;
                        return (
                          <button
                            key={sample.id}
                            type="button"
                            onClick={() => {
                              setSelectedDoubtId(sample.id);
                              setCustomReply(null);
                            }}
                            className={`text-left p-3.5 rounded-2xl border transition-all ${
                              isSelected
                                ? "bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/15"
                                : "bg-[#FAF8F4] hover:bg-[#F3EFE7] text-[#141518] border-[#E8E4DC]"
                            }`}
                          >
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider block mb-1 ${
                                isSelected ? "text-indigo-200" : "text-indigo-600"
                              }`}
                            >
                              {sample.tag}
                            </span>
                            <span className="text-xs sm:text-[13px] font-semibold leading-snug block">
                              {sample.question}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Structured Answer Canvas */}
                    <div className="rounded-2xl bg-[#FBF9F5] border border-[#E8E4DC] p-5 sm:p-6 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <img
                            src="/gurucool-logo.svg"
                            alt="GuruCool"
                            className="w-6 h-6 rounded-lg border border-[#E8E4DC]"
                          />
                          <span className="text-xs font-extrabold text-[#141518]">
                            GuruCool Clear Explanation
                          </span>
                        </div>
                        <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 rounded-full">
                          Instant • Plain English
                        </span>
                      </div>

                      {isThinking ? (
                        <div className="py-6 flex items-center gap-3 text-sm font-medium text-indigo-700">
                          <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 animate-ping" />
                          <span>Breaking your doubt into simple steps...</span>
                        </div>
                      ) : customReply ? (
                        <p className="text-sm sm:text-[15px] text-slate-700 leading-relaxed">
                          {customReply}
                        </p>
                      ) : (
                        <>
                          <ol className="space-y-2.5">
                            {activeDoubt.steps.map((step, index) => (
                              <li
                                key={step}
                                className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed"
                              >
                                <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-bold text-[11px] flex items-center justify-center flex-shrink-0 mt-0.5">
                                  {index + 1}
                                </span>
                                <span>{step}</span>
                              </li>
                            ))}
                          </ol>
                          <div className="p-3.5 rounded-xl bg-amber-50/90 border border-amber-200/80 text-xs font-semibold text-amber-900">
                            ✦ {activeDoubt.examTip}
                          </div>
                        </>
                      )}

                      {/* Type-Your-Own Micro-Commitment Input */}
                      <form
                        onSubmit={handleTryCustomDoubt}
                        className="pt-3 border-t border-[#EAE5DC] flex flex-col sm:flex-row gap-2.5"
                      >
                        <input
                          type="text"
                          value={customQuestion}
                          onChange={(e) => setCustomQuestion(e.target.value)}
                          placeholder="Or type any syllabus doubt of your own to preview..."
                          className="flex-1 px-4 py-2.5 rounded-xl bg-white border border-[#E4DFD5] text-xs sm:text-sm text-[#141518] placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2.5 rounded-xl bg-[#141518] hover:bg-indigo-700 text-white text-xs font-bold transition-colors flex-shrink-0"
                        >
                          Preview Answer
                        </button>
                      </form>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-slate-500">
                          Need a personal reply from your faculty?
                        </span>
                        <Link
                          href="/login"
                          className="text-xs font-bold text-indigo-700 hover:underline"
                        >
                          Ask inside your classroom →
                        </Link>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* 2. INTERACTIVE LIVE CLASSROOM EXPERIENCE */}
                {deskTab === "classroom" && (
                  <motion.div
                    key="classroom"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.25 }}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
                  >
                    {/* Simulated Live Whiteboard */}
                    <div className="lg:col-span-7 rounded-2xl bg-[#141821] text-white p-5 sm:p-6 border border-slate-800 shadow-lg space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-300 text-[10px] font-bold">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />
                          LIVE • PHYSICS BATCH A
                        </div>
                        <span className="text-[11px] text-slate-400 font-medium">
                          38 classmates joined
                        </span>
                      </div>

                      {/* Clean Visual Board Illustration */}
                      <div className="rounded-xl bg-[#1B2130] border border-white/10 p-5 space-y-3">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                          Board Note #04 — Ohm&apos;s Law Visualized
                        </div>
                        <div className="flex items-center justify-between gap-4 py-2">
                          <div className="space-y-1">
                            <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                              V = I × R
                            </div>
                            <p className="text-xs text-slate-300">
                              Higher voltage pushes more current; higher resistance slows it down.
                            </p>
                          </div>
                          <div className="w-14 h-14 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300 font-extrabold text-sm flex-shrink-0">
                            ⚡
                          </div>
                        </div>
                      </div>

                      {/* Real Interactive Student Controls */}
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setNoteSaved((v) => !v)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                            noteSaved
                              ? "bg-emerald-500 text-slate-950"
                              : "bg-white/10 hover:bg-white/15 text-white"
                          }`}
                        >
                          {noteSaved ? "✓ Saved to Revision Notebook" : "Save Board Note"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setHandRaised((v) => !v)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                            handRaised
                              ? "bg-amber-400 text-slate-950"
                              : "bg-white/10 hover:bg-white/15 text-white"
                          }`}
                        >
                          {handRaised ? "✋ Hand Raised (Teacher Notified)" : "✋ Raise Hand"}
                        </button>
                      </div>
                    </div>

                    {/* Calm Explanation Beside the Board */}
                    <div className="lg:col-span-5 space-y-4">
                      <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                        Built for Indian networks
                      </span>
                      <h3 className="text-xl sm:text-2xl font-extrabold text-[#141518] leading-snug">
                        Never squint at a blurry board again.
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        Try tapping <strong>Save Board Note</strong> or <strong>Raise Hand</strong>{" "}
                        on the class screen. Every diagram stays sharp on mobile data, and missed
                        classes stay organized chapter-by-chapter.
                      </p>
                      <Link
                        href="/login"
                        className="inline-flex items-center gap-1.5 text-sm font-bold text-indigo-700 hover:text-indigo-900"
                      >
                        <span>Enter your live schedule →</span>
                      </Link>
                    </div>
                  </motion.div>
                )}

                {/* 3. EMOTIONAL "BEFORE VS AFTER" REALITY CHECK */}
                {deskTab === "compare" && (
                  <motion.div
                    key="compare"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.25 }}
                    className="space-y-6"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-sm text-slate-600">
                        Switch between how daily studying usually feels—and how it feels on GuruCool.
                      </p>
                      <div className="inline-flex p-1 rounded-xl bg-[#EFECE6] self-start">
                        <button
                          type="button"
                          onClick={() => setCompareAfter(false)}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                            !compareAfter ? "bg-white text-rose-700 shadow-xs" : "text-slate-600"
                          }`}
                        >
                          Without GuruCool
                        </button>
                        <button
                          type="button"
                          onClick={() => setCompareAfter(true)}
                          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                            compareAfter ? "bg-white text-emerald-700 shadow-xs" : "text-slate-600"
                          }`}
                        >
                          With GuruCool
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {(compareAfter
                        ? [
                            {
                              label: "Class Notes",
                              title: "Sorted by chapter, always",
                              desc: "Every PDF, quiz, and board note stays pinned inside its exact subject hub—zero scrolling through 300 chat messages.",
                            },
                            {
                              label: "Doubt Clearing",
                              title: "Solved the moment you're stuck",
                              desc: "Get an instant step-by-step breakdown at 11 PM, or book a clean 1-on-1 reply with your teacher.",
                            },
                            {
                              label: "Focus & Peace",
                              title: "Zero social-media pull",
                              desc: "Open the app to study, finish your daily target, and close it feeling proud—not distracted.",
                            },
                          ]
                        : [
                            {
                              label: "Class Notes",
                              title: "Buried in WhatsApp groups",
                              desc: "Important exam PDFs get lost under 'Good Morning' forwards, link spam, and mixed batch conversations.",
                            },
                            {
                              label: "Doubt Clearing",
                              title: "Wait days—or stay silent",
                              desc: "Students hesitate to ask basic questions in front of 60 peers and end up carrying confusion into exams.",
                            },
                            {
                              label: "Focus & Peace",
                              title: "One notification derails an hour",
                              desc: "Opening YouTube or chat apps to find a lecture link quickly turns into 45 minutes of reels.",
                            },
                          ]
                      ).map((item) => (
                        <div
                          key={item.title}
                          className={`rounded-2xl p-5 border transition-colors ${
                            compareAfter
                              ? "bg-emerald-50/45 border-emerald-200/80"
                              : "bg-rose-50/45 border-rose-200/80"
                          }`}
                        >
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider ${
                              compareAfter ? "text-emerald-700" : "text-rose-700"
                            }`}
                          >
                            {item.label}
                          </span>
                          <h4 className="text-base font-extrabold text-[#141518] mt-1.5">
                            {item.title}
                          </h4>
                          <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                            {item.desc}
                          </p>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </section>

        {/* =====================================================================
            SELF-SELECTION SECTION: STUDENT VS TEACHER
           ===================================================================== */}
        <section id="ecosystem" className="max-w-5xl mx-auto px-5 sm:px-6 pb-20 sm:pb-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="max-w-xl">
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-indigo-700">
                {activeRole.eyebrow}
              </span>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#141518] mt-2 leading-tight">
                {activeRole.title}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
                {activeRole.subtitle}
              </p>
            </div>

            <div className="inline-flex p-1.5 rounded-2xl bg-[#EFECE6] border border-[#E4DFD5] self-start">
              <button
                type="button"
                onClick={() => setRoleView("student")}
                className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                  roleView === "student"
                    ? "bg-white text-[#141518] shadow-sm"
                    : "text-slate-600 hover:text-[#141518]"
                }`}
              >
                I&apos;m a Student
              </button>
              <button
                type="button"
                onClick={() => setRoleView("teacher")}
                className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                  roleView === "teacher"
                    ? "bg-white text-[#141518] shadow-sm"
                    : "text-slate-600 hover:text-[#141518]"
                }`}
              >
                I&apos;m a Teacher
              </button>
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={roleView}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28 }}
              className="grid grid-cols-1 md:grid-cols-3 gap-5"
            >
              {activeRole.cards.map((card) => (
                <div
                  key={card.title}
                  className="rounded-3xl bg-white border border-[#E8E4DC] p-6 sm:p-7 shadow-[0_6px_26px_rgba(20,21,24,0.035)] flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-5">
                      <span className="text-xs font-extrabold text-slate-400">
                        {card.num}
                      </span>
                      <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2.5 py-1 rounded-full">
                        {card.pill}
                      </span>
                    </div>
                    <h3 className="text-lg font-extrabold text-[#141518] leading-snug">
                      {card.title}
                    </h3>
                    <p className="text-sm text-slate-600 mt-2.5 leading-relaxed">
                      {card.copy}
                    </p>
                  </div>
                </div>
              ))}
            </motion.div>
          </AnimatePresence>
        </section>

        {/* =====================================================================
            DAILY RHYTHM — EFFORTLESS MENTAL SIMULATION
           ===================================================================== */}
        <section
          id="daily-flow"
          className="border-y border-[#E8E4DC] bg-white/80 py-16 sm:py-22"
        >
          <div className="max-w-5xl mx-auto px-5 sm:px-6">
            <div className="max-w-xl mb-10">
              <span className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-700">
                Built for Daily Life
              </span>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#141518] mt-2">
                Three quiet habits that change exam results.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                {
                  step: "Morning / Afternoon",
                  title: "Attend without friction",
                  copy: "Tap into your subject's live room from your phone or laptop—notes and recordings line up automatically.",
                },
                {
                  step: "Evening Self-Study",
                  title: "Clear every doubt the same day",
                  copy: "Don't carry confusion into tomorrow. Ask GuruCool's instant helper or message your faculty in your private cohort.",
                },
                {
                  step: "Before Tests",
                  title: "Walk in knowing where you stand",
                  copy: "Short chapter check-ins quietly show you what's mastered and what deserves one quick revision.",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-3xl bg-[#FBF9F5] border border-[#E8E4DC] p-6 space-y-2"
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                    {item.step}
                  </span>
                  <h3 className="text-lg font-extrabold text-[#141518]">{item.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.copy}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* =====================================================================
            WARM, VOLUNTARY FINAL INVITATION (HOUSE OF GNOVATECH)
           ===================================================================== */}
        <section id="leadership" className="max-w-5xl mx-auto px-5 sm:px-6 py-16 sm:py-24">
          <div className="rounded-[32px] bg-[#141518] text-white p-7 sm:p-12 shadow-[0_26px_70px_rgba(20,21,24,0.18)] relative overflow-hidden">
            <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-indigo-500/25 blur-[90px] pointer-events-none" />
            <div className="absolute -left-20 -bottom-24 w-72 h-72 rounded-full bg-amber-400/15 blur-[90px] pointer-events-none" />

            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="space-y-4 max-w-xl">
                <div className="inline-flex items-center gap-3">
                  <img
                    src="/gnovatech-logo.svg"
                    alt="House of GnOvATech"
                    className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 p-1"
                  />
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-300">
                      House of GnOvATech
                    </div>
                    <div className="text-xs text-slate-300">
                      Bachhon Ki Nayi Udaan • Built in India
                    </div>
                  </div>
                </div>

                <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                  Ready whenever you are.
                </h2>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  {activeRole.closingPrompt} Step in smoothly with your student or
                  faculty email—no setup hassle.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col gap-3 flex-shrink-0">
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2 px-7 py-4 rounded-2xl bg-white hover:bg-amber-50 text-[#141518] font-extrabold text-sm sm:text-base shadow-lg transition-all active:scale-[0.98]"
                >
                  <span>Continue to Log In →</span>
                </Link>
                <Link
                  href="/contact-support"
                  className="inline-flex items-center justify-center px-6 py-3 rounded-2xl bg-white/10 hover:bg-white/15 text-slate-200 font-semibold text-xs sm:text-sm border border-white/15 transition-colors"
                >
                  Need help with access?
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* CLEAN FOOTER */}
      <footer className="relative z-10 border-t border-[#E8E4DC] bg-white">
        <div className="max-w-5xl mx-auto px-5 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-5">
          <div className="flex items-center gap-2.5">
            <img
              src="/gurucool-logo.svg"
              alt="GuruCool"
              className="w-7 h-7 rounded-lg border border-[#E8E4DC]"
            />
            <span className="text-xs sm:text-sm font-bold text-[#141518]">
              GuruCool by GnOvATech{" "}
              <span className="text-slate-400 font-normal">• Made in India</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-medium text-slate-500">
            <Link href="/login" className="hover:text-[#141518] transition-colors">
              Log In
            </Link>
            <Link href="/privacy-policy" className="hover:text-[#141518] transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms-of-service" className="hover:text-[#141518] transition-colors">
              Terms of Service
            </Link>
            <Link href="/contact-support" className="hover:text-[#141518] transition-colors">
              Help &amp; Support
            </Link>
          </div>
        </div>
      </footer>

      {/* =====================================================================
          MOBILE THUMB-ZONE FLOATING EXPLORE PILL + SPRING BOTTOM SHEET DRAWER
          (Placed naturally where the thumb rests — replaces bulky top header)
         ===================================================================== */}
      <div className="md:hidden fixed bottom-5 left-1/2 -translate-x-1/2 z-[90]">
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label="Open quick navigation menu"
          className="inline-flex items-center gap-3 pl-4 pr-3.5 py-3 rounded-full bg-[#141518]/92 backdrop-blur-xl text-white border border-white/15 shadow-[0_14px_38px_rgba(20,21,24,0.34)] active:scale-95 transition-transform"
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-300 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-400" />
          </span>
          <span className="text-xs font-bold tracking-wide">
            {mobileMenuOpen ? "Close Menu" : "Explore GuruCool"}
          </span>
          <motion.span
            animate={{ rotate: mobileMenuOpen ? 180 : 0 }}
            transition={{ duration: 0.2 }}
            className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center text-[10px]"
          >
            ▴
          </motion.span>
        </button>
      </div>

      {/* SPRING-ANIMATED MOBILE BOTTOM SHEET */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden fixed inset-0 z-[85] bg-black/35 backdrop-blur-[3px] flex items-end justify-center px-3 pb-20"
          >
            <motion.div
              initial={{ opacity: 0, y: 36, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-[28px] bg-[#FBF9F5] border border-[#E4DFD5] shadow-[0_24px_60px_rgba(0,0,0,0.28)] p-4 space-y-2"
            >
              <div className="px-2 pt-1 pb-2 flex items-center justify-between border-b border-[#EAE5DC]">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Quick Jump
                </span>
                <span className="text-[11px] font-semibold text-indigo-700">
                  GuruCool
                </span>
              </div>

              {[
                {
                  id: "experience",
                  title: "Try Live Class & Doubt Desk",
                  desc: "Interactive preview — no sign-in needed",
                },
                {
                  id: "ecosystem",
                  title: "For Students & Teachers",
                  desc: "See what changes in daily study",
                },
                {
                  id: "daily-flow",
                  title: "Your Daily Study Rhythm",
                  desc: "Morning class to exam-night calm",
                },
                {
                  id: "leadership",
                  title: "House of GnOvATech",
                  desc: "Built in India • Support & Help",
                },
              ].map((nav) => (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => scrollToSection(nav.id)}
                  className="w-full text-left px-3.5 py-2.5 rounded-2xl hover:bg-white active:bg-white border border-transparent hover:border-[#E8E4DC] transition-all"
                >
                  <div className="text-sm font-bold text-[#141518]">{nav.title}</div>
                  <div className="text-[11px] text-slate-500">{nav.desc}</div>
                </button>
              ))}

              <div className="pt-2">
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-[#141518] text-white font-bold text-sm shadow-md"
                >
                  <span>Open My Classroom →</span>
                </Link>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
