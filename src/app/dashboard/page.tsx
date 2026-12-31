"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { GoalStreakStrip } from "@/components/GoalStreakStrip";
import { getStudyGoalConfig } from "@/lib/study-goals";

function getTimeGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return "Good morning";
  if (hr < 17) return "Good afternoon";
  return "Good evening";
}

function friendlyLearnerTier(label?: string) {
  if (!label) return "Rising Scholar";
  const low = label.toLowerCase();
  if (low.includes("accelerated")) return "Top Performer";
  if (low.includes("deliberate") || low.includes("methodical")) return "Steady Achiever";
  return label;
}

interface SuperTool {
  href: string;
  tag: string;
  title: string;
  subtitle: string;
  cardGrad: string;
  borderTint: string;
  tagClass: string;
  iconGrad: string;
  watermarkColor: string;
  icon: React.ReactNode;
  watermark: React.ReactNode;
}

const SUPER_TOOLS: SuperTool[] = [
  {
    href: "/dashboard/lens",
    tag: "SNAP & SOLVE",
    title: "GuruLens",
    subtitle: "Camera & diagram solver",
    cardGrad: "from-sky-500/[0.13] via-cyan-500/[0.06] to-white dark:from-sky-500/[0.18] dark:via-cyan-950/30 dark:to-[#121829]",
    borderTint: "border-sky-200/80 dark:border-sky-500/25",
    tagClass: "bg-gradient-to-r from-sky-600 to-cyan-500 text-white",
    iconGrad: "from-sky-500 to-blue-600 shadow-sky-500/30",
    watermarkColor: "text-sky-500/[0.13] dark:text-sky-400/[0.14]",
    icon: (
      <svg className="w-[18px] h-[18px] text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 8V6a2 2 0 012-2h2M4 16v2a2 2 0 002 2h2m8-16h2a2 2 0 012 2v2m-4 12h2a2 2 0 002-2v-2" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    ),
    watermark: (
      <svg className="w-20 h-20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.3}>
        <path d="M4 8V6a2 2 0 012-2h2M4 16v2a2 2 0 002 2h2m8-16h2a2 2 0 012 2v2m-4 12h2a2 2 0 002-2v-2" />
        <circle cx="12" cy="12" r="4" />
      </svg>
    ),
  },
  {
    href: "/dashboard/mock-lab",
    tag: "TIMED + REVIEW",
    title: "Mock Test Lab",
    subtitle: "Full exams & error log",
    cardGrad: "from-emerald-500/[0.14] via-teal-500/[0.06] to-white dark:from-emerald-500/[0.18] dark:via-teal-950/30 dark:to-[#121829]",
    borderTint: "border-emerald-200/80 dark:border-emerald-500/25",
    tagClass: "bg-gradient-to-r from-emerald-600 to-teal-500 text-white",
    iconGrad: "from-emerald-500 to-teal-600 shadow-emerald-500/30",
    watermarkColor: "text-emerald-500/[0.14] dark:text-emerald-400/[0.14]",
    icon: (
      <svg className="w-[18px] h-[18px] text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <circle cx="12" cy="13" r="7.5" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9.5V13l2.5 1.7M9.5 3h5" />
      </svg>
    ),
    watermark: (
      <svg className="w-20 h-20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.3}>
        <circle cx="12" cy="13" r="8" />
        <path d="M12 8.5V13l3 2M9 3h6" />
      </svg>
    ),
  },
  {
    href: "/dashboard/talk",
    tag: "VOICE + VIVA",
    title: "GuruTalk",
    subtitle: "Speak doubts & oral drills",
    cardGrad: "from-violet-500/[0.14] via-fuchsia-500/[0.07] to-white dark:from-violet-500/[0.20] dark:via-fuchsia-950/30 dark:to-[#121829]",
    borderTint: "border-violet-200/80 dark:border-violet-500/25",
    tagClass: "bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white",
    iconGrad: "from-violet-500 to-fuchsia-600 shadow-violet-500/30",
    watermarkColor: "text-violet-500/[0.14] dark:text-violet-400/[0.15]",
    icon: (
      <svg className="w-[18px] h-[18px] text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <rect x="9" y="3.5" width="6" height="10.5" rx="3" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3m-3 0h6" />
      </svg>
    ),
    watermark: (
      <svg className="w-20 h-20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.3}>
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5 11a7 7 0 0014 0M12 18v3" />
      </svg>
    ),
  },
  {
    href: "/dashboard/roadmap",
    tag: "7-DAY SPRINT",
    title: "Disha Plan",
    subtitle: "AI exam countdown plan",
    cardGrad: "from-amber-500/[0.16] via-orange-500/[0.07] to-white dark:from-amber-500/[0.20] dark:via-orange-950/30 dark:to-[#121829]",
    borderTint: "border-amber-200/85 dark:border-amber-500/25",
    tagClass: "bg-gradient-to-r from-amber-500 to-orange-600 text-white",
    iconGrad: "from-amber-500 to-orange-600 shadow-amber-500/30",
    watermarkColor: "text-amber-500/[0.16] dark:text-amber-400/[0.16]",
    icon: (
      <svg className="w-[18px] h-[18px] text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 19l5.5-5.5 3.5 3.5L20 7m0 0h-5m5 0v5" />
      </svg>
    ),
    watermark: (
      <svg className="w-20 h-20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.3}>
        <path d="M3 19l6-6 4 4 8-10M15 7h6v6" />
      </svg>
    ),
  },
  {
    href: "/dashboard/focus",
    tag: "DEEP FOCUS",
    title: "Focus Studio",
    subtitle: "Pomodoro + ambient audio",
    cardGrad: "from-indigo-500/[0.14] via-blue-500/[0.07] to-white dark:from-indigo-500/[0.20] dark:via-blue-950/30 dark:to-[#121829]",
    borderTint: "border-indigo-200/80 dark:border-indigo-500/25",
    tagClass: "bg-gradient-to-r from-indigo-600 to-blue-600 text-white",
    iconGrad: "from-indigo-500 to-blue-600 shadow-indigo-500/30",
    watermarkColor: "text-indigo-500/[0.14] dark:text-indigo-400/[0.15]",
    icon: (
      <svg className="w-[18px] h-[18px] text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3a9 9 0 109 9 7 7 0 01-9-9z" />
      </svg>
    ),
    watermark: (
      <svg className="w-20 h-20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.3}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 3" />
      </svg>
    ),
  },
  {
    href: "/dashboard/vault",
    tag: "OFFLINE READY",
    title: "Formula Vault",
    subtitle: "3D flashcards & sheets",
    cardGrad: "from-rose-500/[0.14] via-pink-500/[0.07] to-white dark:from-rose-500/[0.20] dark:via-pink-950/30 dark:to-[#121829]",
    borderTint: "border-rose-200/80 dark:border-rose-500/25",
    tagClass: "bg-gradient-to-r from-rose-500 to-pink-600 text-white",
    iconGrad: "from-rose-500 to-pink-600 shadow-rose-500/30",
    watermarkColor: "text-rose-500/[0.14] dark:text-rose-400/[0.15]",
    icon: (
      <svg className="w-[18px] h-[18px] text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <rect x="4" y="4.5" width="16" height="15" rx="3" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M8.5 9.5h7M8.5 13.5h4.5" />
      </svg>
    ),
    watermark: (
      <svg className="w-20 h-20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.3}>
        <path d="M18 5H7l6 7-6 7h11" />
      </svg>
    ),
  },
];

const BAR_GRADIENTS = [
  "from-indigo-500 via-violet-500 to-fuchsia-500",
  "from-sky-500 via-cyan-500 to-emerald-500",
  "from-amber-500 via-orange-500 to-rose-500",
  "from-emerald-500 via-teal-500 to-cyan-500",
];

export default function StudentStudyHomePage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [quickPrompt, setQuickPrompt] = useState("");
  const [activeGoal, setActiveGoal] = useState("Class 9-12 Boards");
  const [firstName, setFirstName] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = localStorage.getItem("gc_user_goal");
    if (saved) setActiveGoal(getStudyGoalConfig(saved).id);
    const onGoal = (e: Event) => {
      const g = (e as CustomEvent)?.detail?.goal;
      if (g) setActiveGoal(getStudyGoalConfig(g).id);
    };
    window.addEventListener("gc-goal-changed", onGoal);
    return () => window.removeEventListener("gc-goal-changed", onGoal);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [mlRes, profRes] = await Promise.all([
          fetch("/api/student/ml-insights"),
          fetch("/api/student/profile"),
        ]);
        if (!active) return;
        if (mlRes.ok) {
          setData(await mlRes.json());
        }
        if (profRes.ok) {
          const p = await profRes.json();
          const rawName = p?.user?.name || "";
          if (rawName) setFirstName(rawName.trim().split(/\s+/)[0]);
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const launchGuruAi = (prompt?: string) => {
    window.dispatchEvent(new CustomEvent("open-guru-ai", { detail: { prompt } }));
    setQuickPrompt("");
  };

  const greeting = useMemo(() => getTimeGreeting(), []);

  if (loading) {
    return (
      <div className="px-4 sm:px-6 lg:px-10 pt-4 pb-32 max-w-5xl mx-auto space-y-5 bg-[#EEF1FA] dark:bg-[#0A0E19] min-h-full">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-xl gc-skeleton" />
          <div className="h-11 w-full rounded-2xl gc-skeleton" />
        </div>
        <div className="h-48 w-full rounded-[28px] gc-skeleton" />
        <div className="grid grid-cols-4 gap-2.5">
          <div className="h-24 rounded-2xl gc-skeleton" />
          <div className="h-24 rounded-2xl gc-skeleton" />
          <div className="h-24 rounded-2xl gc-skeleton" />
          <div className="h-24 rounded-2xl gc-skeleton" />
        </div>
        <div className="h-24 w-full rounded-2xl gc-skeleton" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-36 rounded-[24px] gc-skeleton" />
          <div className="h-36 rounded-[24px] gc-skeleton" />
          <div className="h-36 rounded-[24px] gc-skeleton" />
          <div className="h-36 rounded-[24px] gc-skeleton" />
        </div>
      </div>
    );
  }

  const ml = data?.ml;
  const studentVec = ml?.studentVector;
  const subjects: any[] = Array.isArray(ml?.subjectDiagnostics) ? ml.subjectDiagnostics : [];
  const primaryFocus = ml?.primaryFocusSubject;

  const quizzes = data?.quizzesCompleted || 0;
  const assignments = data?.assignmentsSubmitted || 0;
  const attendedLive = data?.liveClassTelemetry?.attendedClasses || 0;
  const totalLive = data?.liveClassTelemetry?.totalAssignedClasses || 0;
  const openDoubts = data?.openDoubtsCount || 0;

  const computedXp =
    quizzes * 50 +
    assignments * 40 +
    attendedLive * 30 +
    (studentVec?.compositeIndex || 0) * 2;

  const readinessPct = Math.min(100, Math.max(0, Math.round(studentVec?.bktMasteryPct ?? 45)));
  const ringRadius = 34;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (readinessPct / 100) * ringCircumference;
  const topPct = Math.max(1, 100 - (ml?.percentile || 100) + 1);
  const focusSubjectName = primaryFocus?.subjectName || subjects[0]?.subjectName || "my subjects";

  const goalCfg = getStudyGoalConfig(activeGoal);
  const aiQuickActions = goalCfg.quickPrompts.map((qp) => ({
    label: qp.label,
    prompt: qp.buildPrompt(focusSubjectName),
  }));

  const milestonePillars = [
    { label: "Live", done: attendedLive > 0 },
    { label: "Quiz", done: quizzes > 0 },
    { label: "Task", done: assignments > 0 },
  ];
  const doneCount = milestonePillars.filter((m) => m.done).length;
  const milestonePct = Math.round((doneCount / milestonePillars.length) * 100);

  return (
    <div className="relative min-h-full w-full max-w-full overflow-x-hidden bg-[#EEF1FA] dark:bg-[#0A0E19]">
      {/* Rich Top Atmospheric Wash */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 right-0 h-72 bg-[radial-gradient(ellipse_at_top_left,_rgba(99,102,241,0.22),_transparent_60%),radial-gradient(ellipse_at_top_right,_rgba(236,72,153,0.14),_transparent_55%)] dark:bg-[radial-gradient(ellipse_at_top_left,_rgba(99,102,241,0.28),_transparent_60%),radial-gradient(ellipse_at_top_right,_rgba(168,85,247,0.20),_transparent_55%)]"
      />

      <div className="relative z-10 px-4 sm:px-6 lg:px-10 pt-3 pb-32 max-w-5xl mx-auto space-y-5">
        {/* 1. HIGH-ENERGY GREETING + GOAL / STREAK / XP BAR */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-indigo-600 dark:text-indigo-400">
                {goalCfg.shortLabel} Prep Hub
              </p>
              <h2 className="text-[23px] sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white leading-tight truncate">
                {greeting}
                {firstName ? `, ${firstName}` : ""}
              </h2>
            </div>

            <Link
              href="/dashboard/roadmap"
              className="px-3 py-1.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[11px] font-extrabold shadow-md shadow-orange-500/25 shrink-0 flex items-center gap-1"
            >
              <span>Sprint</span>
              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>

          <GoalStreakStrip
            role="STUDENT"
            xp={computedXp}
            onGoalChange={(g) => setActiveGoal(getStudyGoalConfig(g).id)}
          />
        </section>

        {/* 2. COSMIC GURU-AI HERO BANNER */}
        <section className="rounded-[28px] bg-gradient-to-br from-[#17153B] via-[#271C63] to-[#4C1D95] text-white p-4 sm:p-5 border border-indigo-300/25 shadow-[0_18px_46px_rgba(67,56,202,0.34)] relative overflow-hidden">
          {/* Subtle Grid Overlay & Glowing Orbs */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.14]"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.18) 1px, transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -top-16 -right-12 w-52 h-52 rounded-full bg-fuchsia-500/35 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-20 -left-14 w-52 h-52 rounded-full bg-cyan-400/25 blur-3xl"
          />

          <div className="relative z-10 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-fuchsia-500 via-indigo-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-indigo-950/50 ring-1 ring-white/30 shrink-0">
                  <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2.8L14.1 9.6L21 11.7L14.1 13.8L12 20.6L9.9 13.8L3 11.7L9.9 9.6L12 2.8Z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-[15.5px] font-black tracking-tight text-white">
                      GuruAI Mentor
                    </h3>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/35 text-[9.5px] font-extrabold uppercase tracking-wider text-emerald-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
                      Synced 24/7
                    </span>
                  </div>
                  <p className="text-[11.5px] text-indigo-100/90 truncate mt-0.5">
                    {goalCfg.coachSubtitle}
                  </p>
                </div>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                launchGuruAi(quickPrompt.trim() || undefined);
              }}
              className="flex items-center gap-2 pl-4 pr-1.5 py-1.5 rounded-2xl bg-slate-950/45 border border-white/25 backdrop-blur-md focus-within:border-cyan-300 transition-all shadow-inner"
            >
              <input
                type="text"
                value={quickPrompt}
                onChange={(e) => setQuickPrompt(e.target.value)}
                placeholder="Ask any doubt, formula, or MCQ..."
                className="min-w-0 flex-1 bg-transparent text-[14px] font-medium text-white placeholder:text-indigo-200/75 focus:outline-none py-1.5"
              />
              <motion.button
                type="submit"
                whileTap={{ scale: 0.92 }}
                aria-label="Ask GuruAI"
                className="h-9 px-3.5 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 text-slate-950 font-black text-xs flex items-center gap-1 shrink-0 shadow-md"
              >
                <span>Ask</span>
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </motion.button>
            </form>

            {/* Quick Action Chips */}
            <div className="relative w-full max-w-full overflow-hidden">
              <div className="flex items-center gap-2 overflow-x-auto hide-scrollbar pr-8">
                {aiQuickActions.map((act) => (
                  <button
                    key={act.label}
                    type="button"
                    onClick={() => launchGuruAi(act.prompt)}
                    className="px-3 py-1.5 rounded-full bg-white/14 hover:bg-white/24 border border-white/20 text-[11.5px] font-bold text-white whitespace-nowrap transition-colors shrink-0 backdrop-blur-sm"
                  >
                    ✦ {act.label}
                  </button>
                ))}
              </div>
              <div
                aria-hidden
                className="pointer-events-none absolute top-0 right-0 bottom-0 w-10 bg-gradient-to-l from-[#3D1D82] to-transparent"
              />
            </div>
          </div>
        </section>

        {/* 3. SATURATED 4-TILE EDTECH POWER DECK */}
        <section className="grid grid-cols-4 gap-2 sm:gap-3">
          {[
            {
              href: "/dashboard/player",
              label: "Live",
              sub: `${attendedLive}/${totalLive}`,
              badge: "LIVE",
              badgeBg: "bg-rose-500 text-white",
              tileGrad: "from-rose-500 via-red-500 to-orange-500 shadow-rose-500/30",
              icon: (
                <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1}>
                  <rect x="2.5" y="5.5" width="13.5" height="13" rx="3" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 10l5.2-3.1A.8.8 0 0122.4 7.6v8.8a.8.8 0 01-1.2.7L16 14v-4z" />
                </svg>
              ),
            },
            {
              href: "/dashboard/curriculum",
              label: "Courses",
              sub: subjects.length > 0 ? `${subjects.length} active` : "Notes",
              badge: null,
              badgeBg: "",
              tileGrad: "from-blue-500 via-indigo-500 to-indigo-600 shadow-indigo-500/30",
              icon: (
                <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6.5A2.5 2.5 0 016.5 4H20v16H6.5A2.5 2.5 0 014 17.5v-11zM8 4v16" />
                </svg>
              ),
            },
            {
              href: "/dashboard/doubts",
              label: "Doubts",
              sub: openDoubts > 0 ? `${openDoubts} open` : "Clear",
              badge: openDoubts > 0 ? `${openDoubts}` : null,
              badgeBg: "bg-emerald-500 text-white",
              tileGrad: "from-emerald-500 via-teal-500 to-cyan-600 shadow-emerald-500/30",
              icon: (
                <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 18h6M10 21h4M12 3a6.5 6.5 0 00-4 11.6c.7.55 1 1.2 1 2.15V17h6v-.25c0-.95.3-1.6 1-2.15A6.5 6.5 0 0012 3z" />
                </svg>
              ),
            },
            {
              href: "/dashboard/mock-lab",
              label: "Tests",
              sub: `${quizzes} done`,
              badge: "HOT",
              badgeBg: "bg-amber-500 text-slate-950",
              tileGrad: "from-amber-500 via-orange-500 to-pink-500 shadow-amber-500/30",
              icon: (
                <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
              ),
            },
          ].map((tile) => (
            <Link
              key={tile.href}
              href={tile.href}
              className="relative rounded-[22px] bg-white dark:bg-[#13192A] border border-slate-200/80 dark:border-white/[0.09] p-2.5 sm:p-3.5 shadow-[0_6px_18px_rgba(15,23,42,0.06)] active:scale-[0.95] transition-transform flex flex-col items-center text-center gap-2"
            >
              {tile.badge && (
                <span
                  className={`absolute -top-1.5 right-1.5 px-1.5 py-0.5 rounded-full text-[8px] font-black tracking-wider shadow-sm ${tile.badgeBg}`}
                >
                  {tile.badge}
                </span>
              )}
              <div
                className={`w-11 h-11 rounded-[15px] bg-gradient-to-br ${tile.tileGrad} shadow-md flex items-center justify-center`}
              >
                {tile.icon}
              </div>
              <div className="leading-tight">
                <p className="text-[12px] font-extrabold text-slate-900 dark:text-white">
                  {tile.label}
                </p>
                <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {tile.sub}
                </p>
              </div>
            </Link>
          ))}
        </section>

        {/* 4. DAILY STUDY MISSION & XP PROGRESS BAR */}
        <section className="rounded-[24px] bg-gradient-to-r from-[#FFF7E6] via-[#FFFBEB] to-[#FEF3C7] dark:from-[#1F1A10] dark:via-[#1B1822] dark:to-[#151A2C] border border-amber-300/65 dark:border-amber-500/30 p-4 shadow-[0_8px_24px_rgba(245,158,11,0.12)] space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 text-white flex items-center justify-center shadow-md shadow-orange-500/30 shrink-0">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
                </svg>
              </div>
              <div className="min-w-0">
                <h3 className="text-[14px] font-black text-slate-900 dark:text-white leading-tight">
                  Momentum Tracker
                </h3>
                <p className="text-[11px] font-semibold text-amber-800/80 dark:text-amber-200/80">
                  {doneCount}/3 core pillars active • {computedXp} XP earned
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-500/30 text-[11px] font-black text-amber-900 dark:text-amber-200 tabular-nums shrink-0">
              {milestonePct}%
            </span>
          </div>

          <div className="h-2.5 w-full rounded-full bg-amber-200/60 dark:bg-white/10 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(12, milestonePct)}%` }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="h-full rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              {milestonePillars.map((m) => (
                <span
                  key={m.label}
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                    m.done
                      ? "bg-emerald-500 text-white shadow-xs"
                      : "bg-white/80 dark:bg-white/10 text-slate-600 dark:text-slate-300 border border-amber-200/70 dark:border-white/10"
                  }`}
                >
                  {m.done ? "✓" : "○"} {m.label}
                </span>
              ))}
            </div>
            <Link
              href="/dashboard/mock-lab"
              className="text-[11px] font-black text-orange-700 dark:text-amber-300 shrink-0"
            >
              Boost XP →
            </Link>
          </div>
        </section>

        {/* 5. RICH COLOR-WASHED AI SUPER-TOOLS BENTO GRID */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[17px] font-black tracking-tight text-slate-900 dark:text-white leading-tight">
                AI Super-Tools
              </h3>
              <p className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400">
                Visual solver, mocks, voice viva &amp; offline cards
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-indigo-600 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
              6 Live
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {SUPER_TOOLS.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className={`group relative overflow-hidden rounded-[24px] p-4 bg-gradient-to-br ${tool.cardGrad} border ${tool.borderTint} shadow-[0_8px_22px_rgba(15,23,42,0.05)] active:scale-[0.97] transition-all flex flex-col justify-between gap-4 min-h-[140px]`}
              >
                {/* Decorative Background Watermark */}
                <div
                  aria-hidden
                  className={`pointer-events-none absolute -right-3 -bottom-3 ${tool.watermarkColor} transform rotate-[-8deg]`}
                >
                  {tool.watermark}
                </div>

                <div className="relative z-10 flex items-center justify-between gap-2">
                  <div
                    className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${tool.iconGrad} shadow-md flex items-center justify-center shrink-0`}
                  >
                    {tool.icon}
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[8.5px] font-black uppercase tracking-wider ${tool.tagClass} shadow-xs`}
                  >
                    {tool.tag}
                  </span>
                </div>

                <div className="relative z-10">
                  <h4 className="text-[15px] font-black text-slate-900 dark:text-white tracking-tight leading-tight">
                    {tool.title}
                  </h4>
                  <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                    {tool.subtitle}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* 6. ROYAL NAVY READINESS, RANK & SUBJECT MASTERY SHOWCASE */}
        <section className="rounded-[28px] bg-gradient-to-br from-[#0F172A] via-[#17203B] to-[#1E1B4B] text-white p-5 border border-indigo-400/20 shadow-[0_18px_42px_rgba(15,23,42,0.28)] space-y-5 relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-20 -right-16 w-48 h-48 rounded-full bg-indigo-500/25 blur-3xl"
          />

          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="min-w-0 space-y-1.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-500/25 border border-indigo-400/35 text-[10px] font-extrabold uppercase tracking-wider text-indigo-200">
                Exam Readiness
              </span>
              <h3 className="text-xl font-black tracking-tight text-white truncate">
                {friendlyLearnerTier(studentVec?.clusterLabel)}
              </h3>
              <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[10.5px] font-extrabold">
                  Top {topPct}% in Batch
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-slate-200 text-[10.5px] font-bold tabular-nums">
                  Score {studentVec?.compositeIndex || 0}/100
                </span>
              </div>
            </div>

            <div className="relative w-[84px] h-[84px] shrink-0 flex items-center justify-center">
              <svg className="w-[84px] h-[84px] -rotate-90" viewBox="0 0 80 80">
                <defs>
                  <linearGradient id="gcReadinessGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#38BDF8" />
                    <stop offset="50%" stopColor="#818CF8" />
                    <stop offset="100%" stopColor="#F472B6" />
                  </linearGradient>
                </defs>
                <circle
                  cx="40"
                  cy="40"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="7"
                />
                <motion.circle
                  cx="40"
                  cy="40"
                  r={ringRadius}
                  fill="none"
                  stroke="url(#gcReadinessGrad)"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  initial={{ strokeDashoffset: ringCircumference }}
                  animate={{ strokeDashoffset: ringOffset }}
                  transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                />
              </svg>
              <div className="absolute flex flex-col items-center leading-none">
                <span className="text-[16px] font-black text-white tabular-nums">
                  {readinessPct}%
                </span>
                <span className="text-[8px] font-bold uppercase tracking-wider text-indigo-200 mt-0.5">
                  Ready
                </span>
              </div>
            </div>
          </div>

          <div className="relative z-10 grid grid-cols-3 gap-2.5">
            {[
              { label: "Quizzes", value: quizzes, tint: "text-sky-300" },
              { label: "Tasks", value: assignments, tint: "text-amber-300" },
              { label: "Live", value: attendedLive, tint: "text-emerald-300" },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl bg-white/[0.07] border border-white/10 p-3 text-center"
              >
                <p className={`text-lg font-black tabular-nums ${stat.tint}`}>
                  {stat.value}
                </p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-300 mt-0.5">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>

          {subjects.length > 0 && (
            <div className="relative z-10 space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-200">
                  Subject Mastery
                </p>
                <Link
                  href="/dashboard/curriculum"
                  className="text-[11px] font-bold text-sky-300"
                >
                  Open Courses →
                </Link>
              </div>
              {subjects.slice(0, 4).map((sub: any, idx: number) => {
                const pct = Math.min(
                  100,
                  Math.max(0, Math.round(sub.masteryPct ?? sub.bktMastery ?? sub.avgScore ?? 50))
                );
                const grad = BAR_GRADIENTS[idx % BAR_GRADIENTS.length];
                return (
                  <Link
                    key={sub.subjectId || sub.subjectName || idx}
                    href="/dashboard/curriculum"
                    className="block space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white truncate pr-3">
                        {sub.subjectName || sub.name || "Subject"}
                      </span>
                      <span className="font-black text-indigo-200 tabular-nums shrink-0">
                        {pct}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-white/12 overflow-hidden">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${grad}`}
                        style={{ width: `${Math.max(8, pct)}%` }}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* 7. 1-ON-1 MENTOR HUB BANNER */}
        <Link
          href="/dashboard/forum"
          className="flex items-center justify-between gap-3 rounded-[24px] p-4 bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 text-white shadow-[0_12px_28px_rgba(13,148,136,0.28)] active:scale-[0.98] transition-transform"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
              <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2v10z" />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-[14.5px] font-black leading-tight">
                1-on-1 Mentor Hubs
              </p>
              <p className="text-[11.5px] text-emerald-50/90 truncate">
                Direct sessions, peer rooms &amp; faculty threads
              </p>
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-full bg-white text-teal-800 text-[11px] font-black shrink-0">
            Enter
          </span>
        </Link>

        {/* 8. CATALOG & OFFLINE PROMO TILES */}
        <section className="grid grid-cols-2 gap-3">
          <Link
            href="/dashboard/catalog"
            className="rounded-[22px] p-4 bg-gradient-to-br from-indigo-600 to-violet-700 text-white shadow-md shadow-indigo-500/25 active:scale-[0.97] transition-transform space-y-2"
          >
            <span className="inline-block px-2 py-0.5 rounded-full bg-white/20 text-[9px] font-black uppercase tracking-wider">
              Explore
            </span>
            <div>
              <p className="text-[14px] font-black leading-tight">Course Catalog</p>
              <p className="text-[11px] text-indigo-100 mt-0.5">Join new batches →</p>
            </div>
          </Link>

          <Link
            href="/dashboard/offline"
            className="rounded-[22px] p-4 bg-gradient-to-br from-slate-800 to-slate-950 text-white border border-white/10 shadow-md active:scale-[0.97] transition-transform space-y-2"
          >
            <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-500/25 text-emerald-300 text-[9px] font-black uppercase tracking-wider">
              No Wi-Fi
            </span>
            <div>
              <p className="text-[14px] font-black leading-tight">Offline Library</p>
              <p className="text-[11px] text-slate-300 mt-0.5">Saved notes &amp; cards →</p>
            </div>
          </Link>
        </section>
      </div>
    </div>
  );
}
