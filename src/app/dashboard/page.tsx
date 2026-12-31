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
  if (!label) return "Active Scholar";
  const low = label.toLowerCase();
  if (low.includes("accelerated")) return "Top Performer";
  if (low.includes("deliberate") || low.includes("methodical")) return "Steady Achiever";
  return label;
}

interface StudioTool {
  href: string;
  title: string;
  subtitle: string;
  accent: string;
  icon: React.ReactNode;
}

const STUDIO_TOOLS: StudioTool[] = [
  {
    href: "/dashboard/lens",
    title: "GuruLens",
    subtitle: "Photo & diagram solver",
    accent: "text-sky-400 bg-sky-500/10 ring-sky-500/20",
    icon: (
      <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 8V6a2 2 0 012-2h2M4 16v2a2 2 0 002 2h2m8-16h2a2 2 0 012 2v2m-4 12h2a2 2 0 002-2v-2" />
        <circle cx="12" cy="12" r="3.2" />
      </svg>
    ),
  },
  {
    href: "/dashboard/mock-lab",
    title: "Mock Lab",
    subtitle: "Timed tests & review",
    accent: "text-emerald-400 bg-emerald-500/10 ring-emerald-500/20",
    icon: (
      <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
        <circle cx="12" cy="13" r="7.5" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9.5V13l2.4 1.6M9.5 3h5" />
      </svg>
    ),
  },
  {
    href: "/dashboard/talk",
    title: "GuruTalk",
    subtitle: "Voice tutor & oral viva",
    accent: "text-violet-400 bg-violet-500/10 ring-violet-500/20",
    icon: (
      <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
        <rect x="9" y="3.5" width="6" height="10.5" rx="3" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3m-3 0h6" />
      </svg>
    ),
  },
  {
    href: "/dashboard/roadmap",
    title: "Disha Plan",
    subtitle: "7-day sprint roadmap",
    accent: "text-amber-400 bg-amber-500/10 ring-amber-500/20",
    icon: (
      <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 19l5.5-5.5 3.5 3.5L20 7m0 0h-5m5 0v5" />
      </svg>
    ),
  },
  {
    href: "/dashboard/focus",
    title: "Focus Room",
    subtitle: "Deep work & soundscapes",
    accent: "text-indigo-400 bg-indigo-500/10 ring-indigo-500/20",
    icon: (
      <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3a9 9 0 109 9 7 7 0 01-9-9z" />
      </svg>
    ),
  },
  {
    href: "/dashboard/vault",
    title: "Formula Vault",
    subtitle: "Flashcards & key sheets",
    accent: "text-rose-400 bg-rose-500/10 ring-rose-500/20",
    icon: (
      <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
        <rect x="4" y="4.5" width="16" height="15" rx="3" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M8.5 9.5h7M8.5 13.5h4.5" />
      </svg>
    ),
  },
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
      <div className="px-4 sm:px-6 lg:px-10 pt-4 pb-24 max-w-5xl mx-auto space-y-5">
        <div className="space-y-2">
          <div className="h-6 w-40 rounded-lg gc-skeleton" />
          <div className="h-10 w-full rounded-2xl gc-skeleton" />
        </div>
        <div className="h-44 w-full rounded-[26px] gc-skeleton" />
        <div className="grid grid-cols-3 gap-2.5">
          <div className="h-24 rounded-2xl gc-skeleton" />
          <div className="h-24 rounded-2xl gc-skeleton" />
          <div className="h-24 rounded-2xl gc-skeleton" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="h-28 rounded-2xl gc-skeleton" />
          <div className="h-28 rounded-2xl gc-skeleton" />
          <div className="h-28 rounded-2xl gc-skeleton" />
          <div className="h-28 rounded-2xl gc-skeleton" />
        </div>
      </div>
    );
  }

  const ml = data?.ml;
  const studentVec = ml?.studentVector;
  const subjects: any[] = Array.isArray(ml?.subjectDiagnostics) ? ml.subjectDiagnostics : [];
  const primaryFocus = ml?.primaryFocusSubject;

  const computedXp =
    (data?.quizzesCompleted || 0) * 50 +
    (data?.assignmentsSubmitted || 0) * 40 +
    (data?.liveClassTelemetry?.attendedClasses || 0) * 30 +
    (studentVec?.compositeIndex || 0) * 2;

  const readinessPct = Math.min(100, Math.max(0, Math.round(studentVec?.bktMasteryPct ?? 45)));
  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (readinessPct / 100) * ringCircumference;
  const topPct = Math.max(1, 100 - (ml?.percentile || 100) + 1);
  const focusSubjectName = primaryFocus?.subjectName || subjects[0]?.subjectName || "my subjects";

  const goalCfg = getStudyGoalConfig(activeGoal);
  const aiQuickActions = goalCfg.quickPrompts.map((qp) => ({
    label: qp.label,
    prompt: qp.buildPrompt(focusSubjectName),
  }));

  const attendedLive = data?.liveClassTelemetry?.attendedClasses || 0;
  const totalLive = data?.liveClassTelemetry?.totalAssignedClasses || 0;
  const openDoubts = data?.openDoubtsCount || 0;

  return (
    <div className="relative min-h-full w-full max-w-full overflow-x-hidden bg-[#F8F9FC] dark:bg-[#0B0F19]">
      {/* Subtle Top Atmospheric Glow (Edge-to-Edge, Never Boxed) */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 right-0 h-64 bg-[radial-gradient(ellipse_at_top,_rgba(99,102,241,0.14),_transparent_70%)] dark:bg-[radial-gradient(ellipse_at_top,_rgba(99,102,241,0.18),_transparent_68%)]"
      />

      <div className="relative z-10 px-4 sm:px-6 lg:px-10 pt-3.5 pb-12 max-w-5xl mx-auto space-y-6">
        {/* 1. EDITORIAL GREETING + GOAL / STREAK BAR */}
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[22px] sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
              {greeting}
              {firstName ? `, ${firstName}` : ""}
            </h2>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
              {goalCfg.shortLabel}
            </span>
          </div>

          <GoalStreakStrip
            role="STUDENT"
            xp={computedXp}
            onGoalChange={(g) => setActiveGoal(getStudyGoalConfig(g).id)}
          />
        </section>

        {/* 2. CENTERPIECE GURU-AI COMMAND SURFACE */}
        <section className="rounded-[26px] bg-[#111625] dark:bg-[#131A2B] text-white p-4 sm:p-5 border border-slate-800/80 dark:border-white/[0.09] shadow-[0_14px_40px_rgba(2,6,23,0.22)] relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-20 -right-14 w-52 h-52 rounded-full bg-indigo-500/20 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-24 -left-16 w-48 h-48 rounded-full bg-violet-500/12 blur-3xl"
          />

          <div className="relative z-10 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center shadow-inner shrink-0">
                  <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 3.2L14 9.8L20.6 11.8L14 13.8L12 20.4L10 13.8L3.4 11.8L10 9.8L12 3.2Z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-[14.5px] font-bold tracking-tight text-white">
                      GuruAI
                    </h3>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-300/90">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      Synced
                    </span>
                  </div>
                  <p className="text-[11.5px] text-slate-400 truncate">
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
              className="flex items-center gap-2 pl-4 pr-1.5 py-1.5 rounded-2xl bg-white/[0.06] border border-white/[0.1] focus-within:border-indigo-400/70 focus-within:bg-white/[0.08] transition-all"
            >
              <input
                type="text"
                value={quickPrompt}
                onChange={(e) => setQuickPrompt(e.target.value)}
                placeholder="Ask a doubt, concept, or quiz..."
                className="min-w-0 flex-1 bg-transparent text-[14px] text-white placeholder:text-slate-400 focus:outline-none py-1.5"
              />
              <motion.button
                type="submit"
                whileTap={{ scale: 0.92 }}
                aria-label="Ask GuruAI"
                className="w-9 h-9 rounded-xl bg-white text-slate-950 hover:bg-indigo-50 flex items-center justify-center shrink-0 shadow-sm"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </motion.button>
            </form>

            {/* Horizontally Scrollable Prompt Chips with Subtle Edge Fade */}
            <div className="relative w-full max-w-full overflow-hidden">
              <div className="flex items-center gap-2 overflow-x-auto hide-scrollbar px-1 pr-6">
                {aiQuickActions.map((act) => (
                  <button
                    key={act.label}
                    type="button"
                    onClick={() => launchGuruAi(act.prompt)}
                    className="px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-[11.5px] font-medium text-slate-200 whitespace-nowrap transition-colors shrink-0"
                  >
                    {act.label}
                  </button>
                ))}
              </div>
              <div
                aria-hidden
                className="pointer-events-none absolute top-0 right-0 bottom-0 w-8 bg-gradient-to-l from-[#111625] dark:from-[#131A2B] to-transparent"
              />
            </div>
          </div>
        </section>

        {/* 3. TODAY'S PULSE (DISCIPLINED 3-COLUMN ACTION STRIP) */}
        <section className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
          <Link
            href="/dashboard/player"
            className="group rounded-2xl p-3.5 sm:p-4 bg-white dark:bg-[#121827] border border-slate-200/80 dark:border-white/[0.08] shadow-[0_1px_2px_rgba(15,23,42,0.03)] active:scale-[0.98] transition-all flex flex-col justify-between gap-3.5"
          >
            <div className="flex items-center justify-between">
              <span className="w-8 h-8 rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
                  <rect x="2.5" y="5.5" width="13.5" height="13" rx="3" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 10l5.2-3.1A.8.8 0 0122.4 7.6v8.8a.8.8 0 01-1.2.7L16 14v-4z" />
                </svg>
              </span>
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
            </div>
            <div>
              <p className="text-[13px] font-bold text-slate-900 dark:text-white leading-tight">
                Live Class
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {attendedLive}/{totalLive} joined
              </p>
            </div>
          </Link>

          <Link
            href="/dashboard/curriculum"
            className="group rounded-2xl p-3.5 sm:p-4 bg-white dark:bg-[#121827] border border-slate-200/80 dark:border-white/[0.08] shadow-[0_1px_2px_rgba(15,23,42,0.03)] active:scale-[0.98] transition-all flex flex-col justify-between gap-3.5"
          >
            <span className="w-8 h-8 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6.5A2.5 2.5 0 016.5 4H20v16H6.5A2.5 2.5 0 014 17.5v-11zM8 4v16" />
              </svg>
            </span>
            <div>
              <p className="text-[13px] font-bold text-slate-900 dark:text-white leading-tight">
                Courses
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {subjects.length > 0 ? `${subjects.length} active` : "Notes & Tests"}
              </p>
            </div>
          </Link>

          <Link
            href="/dashboard/doubts"
            className="group rounded-2xl p-3.5 sm:p-4 bg-white dark:bg-[#121827] border border-slate-200/80 dark:border-white/[0.08] shadow-[0_1px_2px_rgba(15,23,42,0.03)] active:scale-[0.98] transition-all flex flex-col justify-between gap-3.5"
          >
            <div className="flex items-center justify-between">
              <span className="w-8 h-8 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <svg className="w-[17px] h-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 18h6M10 21h4M12 3a6.5 6.5 0 00-4 11.6c.7.55 1 1.2 1 2.15V17h6v-.25c0-.95.3-1.6 1-2.15A6.5 6.5 0 0012 3z" />
                </svg>
              </span>
              {openDoubts > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-500 dark:text-indigo-300 text-[10px] font-bold tabular-nums">
                  {openDoubts}
                </span>
              )}
            </div>
            <div>
              <p className="text-[13px] font-bold text-slate-900 dark:text-white leading-tight">
                Doubts
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {openDoubts === 0 ? "All clear" : `${openDoubts} open`}
              </p>
            </div>
          </Link>
        </section>

        {/* 4. AI STUDY STUDIO (PRECISION 2-COLUMN BENTO GRID — ZERO RAINBOW BADGES) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-white">
              Study Studio
            </h3>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              6 AI Tools
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3.5">
            {STUDIO_TOOLS.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="group rounded-2xl p-4 bg-white dark:bg-[#121827] border border-slate-200/80 dark:border-white/[0.08] hover:border-indigo-400/50 dark:hover:border-indigo-400/35 shadow-[0_1px_2px_rgba(15,23,42,0.03)] active:scale-[0.98] transition-all flex flex-col justify-between gap-4"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`w-9 h-9 rounded-xl ring-1 flex items-center justify-center ${tool.accent}`}
                  >
                    {tool.icon}
                  </span>
                  <svg
                    className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-indigo-400 transition-colors"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M7 17L17 7M9 7h8v8" />
                  </svg>
                </div>

                <div>
                  <p className="text-[14px] font-bold text-slate-900 dark:text-white tracking-tight leading-snug">
                    {tool.title}
                  </p>
                  <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    {tool.subtitle}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* 5. EXAM READINESS & SUBJECT MASTERY */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-white">
              Progress &amp; Mastery
            </h3>
            <Link
              href="/dashboard/curriculum"
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400"
            >
              All courses
            </Link>
          </div>

          <div className="rounded-[24px] bg-white dark:bg-[#121827] border border-slate-200/80 dark:border-white/[0.08] p-5 space-y-5 shadow-[0_1px_3px_rgba(15,23,42,0.03)]">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Exam Readiness
                </p>
                <h4 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                  {friendlyLearnerTier(studentVec?.clusterLabel)}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Top {topPct}% in batch • Score {studentVec?.compositeIndex || 0}/100
                </p>
              </div>

              <div className="relative w-[76px] h-[76px] shrink-0 flex items-center justify-center">
                <svg className="w-[76px] h-[76px] -rotate-90" viewBox="0 0 80 80">
                  <circle
                    cx="40"
                    cy="40"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="6"
                    className="text-slate-100 dark:text-white/[0.07]"
                  />
                  <motion.circle
                    cx="40"
                    cy="40"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    initial={{ strokeDashoffset: ringCircumference }}
                    animate={{ strokeDashoffset: ringOffset }}
                    transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                    className="text-indigo-600 dark:text-indigo-400"
                  />
                </svg>
                <span className="absolute text-[14px] font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {readinessPct}%
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-4 border-t border-slate-100 dark:border-white/[0.07]">
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Quizzes</p>
                <p className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {data?.quizzesCompleted || 0}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Assignments</p>
                <p className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {data?.assignmentsSubmitted || 0}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Live Classes</p>
                <p className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {attendedLive}
                </p>
              </div>
            </div>

            {subjects.length > 0 && (
              <div className="pt-4 border-t border-slate-100 dark:border-white/[0.07] space-y-3">
                {subjects.slice(0, 4).map((sub: any, idx: number) => {
                  const pct = Math.min(
                    100,
                    Math.max(0, Math.round(sub.masteryPct ?? sub.bktMastery ?? sub.avgScore ?? 50))
                  );
                  return (
                    <Link
                      key={sub.subjectId || sub.subjectName || idx}
                      href="/dashboard/curriculum"
                      className="block space-y-1.5 group"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate pr-3 group-hover:text-indigo-400 transition-colors">
                          {sub.subjectName || sub.name || "Subject"}
                        </span>
                        <span className="font-bold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                          {pct}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-white/[0.07] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-indigo-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* 6. CLEAN GROUPED QUICK-ACCESS LIST */}
        <section className="rounded-[22px] bg-white dark:bg-[#121827] border border-slate-200/80 dark:border-white/[0.08] divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden">
          {[
            {
              href: "/dashboard/forum",
              title: "1-on-1 Mentor Hubs",
              sub: "Direct sessions & group channels",
            },
            {
              href: "/dashboard/catalog",
              title: "Course Catalog",
              sub: "Enroll in new batches & subjects",
            },
            {
              href: "/dashboard/offline",
              title: "Offline Library",
              sub: "Saved notes & flashcards without internet",
            },
          ].map((row) => (
            <Link
              key={row.href}
              href={row.href}
              className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
            >
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-slate-900 dark:text-white">
                  {row.title}
                </p>
                <p className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate">
                  {row.sub}
                </p>
              </div>
              <svg
                className="w-4 h-4 text-slate-400 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 6l6 6-6 6" />
              </svg>
            </Link>
          ))}
        </section>
      </div>
    </div>
  );
}
