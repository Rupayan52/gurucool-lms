"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { GoalStreakStrip } from "@/components/GoalStreakStrip";

type InsightTab = "OVERVIEW" | "FACULTY" | "BATCH" | "PLAN";

export default function StudentStudyHomePage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<InsightTab>("OVERVIEW");
  const [quickPrompt, setQuickPrompt] = useState("");
  const [showMoreTools, setShowMoreTools] = useState(false);

  useEffect(() => {
    fetchMLInsights();
  }, []);

  const fetchMLInsights = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/student/ml-insights");
      if (res.ok) {
        setData(await res.json());
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const launchGuruAi = (prompt?: string) => {
    window.dispatchEvent(new CustomEvent("open-guru-ai", { detail: { prompt } }));
    setQuickPrompt("");
  };

  if (loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-10 max-w-6xl mx-auto space-y-5">
        <div className="h-11 w-full rounded-2xl gc-skeleton" />
        <div className="h-12 w-full rounded-2xl gc-skeleton" />
        <div className="grid grid-cols-3 gap-3">
          <div className="h-24 rounded-2xl gc-skeleton" />
          <div className="h-24 rounded-2xl gc-skeleton" />
          <div className="h-24 rounded-2xl gc-skeleton" />
        </div>
        <div className="h-52 w-full rounded-3xl gc-skeleton" />
      </div>
    );
  }

  const ml = data?.ml;
  const studentVec = ml?.studentVector;
  const subjects: any[] = ml?.subjectDiagnostics || [];
  const primaryFocus = ml?.primaryFocusSubject;

  const computedXp =
    (data?.quizzesCompleted || 0) * 50 +
    (data?.assignmentsSubmitted || 0) * 40 +
    (data?.liveClassTelemetry?.attendedClasses || 0) * 30 +
    (studentVec?.compositeIndex || 0) * 2;

  const masteryPct = Math.min(100, Math.max(0, studentVec?.bktMasteryPct ?? 45));
  const ringRadius = 34;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (masteryPct / 100) * ringCircumference;

  return (
    <div className="relative min-h-full">
      {/* SOFT ATMOSPHERIC TOP WASH (Matches PW's breezy native depth without visual clutter) */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 h-56 bg-gradient-to-b from-indigo-100/65 via-sky-50/40 to-transparent dark:from-indigo-950/40 dark:via-slate-900/20 dark:to-transparent" />

      <div className="relative z-10 p-4 sm:p-6 lg:p-10 max-w-6xl mx-auto pb-28 space-y-6">
        {/* 1. GOAL SELECTOR + STREAK + MASTERY XP */}
        <GoalStreakStrip role="STUDENT" xp={computedXp} />

        {/* 2. INTERACTIVE "ASK GURU-AI" LAUNCHER BAR */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            launchGuruAi(quickPrompt.trim() || undefined);
          }}
          className="flex items-center gap-2 p-1.5 pl-3.5 rounded-2xl bg-white/95 dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 shadow-[0_6px_22px_rgba(79,70,229,0.08)]"
        >
          <span className="w-7 h-7 rounded-xl bg-indigo-50 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3z" />
            </svg>
          </span>
          <input
            type="text"
            value={quickPrompt}
            onChange={(e) => setQuickPrompt(e.target.value)}
            placeholder="Ask GuruAI any doubt, formula, or topic..."
            className="flex-1 bg-transparent text-xs sm:text-sm font-medium text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none py-2"
          />
          <motion.button
            type="submit"
            whileTap={{ scale: 0.94 }}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold shrink-0"
          >
            Ask AI
          </motion.button>
        </form>

        {/* 3. TACTILE 3-TILE QUICK ACTION DECK */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          <motion.div whileTap={{ scale: 0.96 }}>
            <Link
              href="/dashboard/player"
              className="h-full rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 text-white shadow-[0_12px_26px_rgba(79,70,229,0.28)] flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-xl bg-white/18 flex items-center justify-center">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <rect x="2.5" y="5.5" width="13.5" height="13" rx="3" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16 10l5.2-3.1A.8.8 0 0122.4 7.6v8.8a.8.8 0 01-1.2.7L16 14v-4z" />
                  </svg>
                </div>
                <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-extrabold leading-tight">Live Class</p>
                <p className="text-[10px] sm:text-xs text-indigo-100 mt-0.5">
                  {data?.liveClassTelemetry?.attendedClasses || 0}/{data?.liveClassTelemetry?.totalAssignedClasses || 0} joined
                </p>
              </div>
            </Link>
          </motion.div>

          <motion.div whileTap={{ scale: 0.96 }}>
            <Link
              href="/dashboard/curriculum"
              className="h-full rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 shadow-[0_4px_16px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-3"
            >
              <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6.5A2.5 2.5 0 016.5 4H20v16H6.5A2.5 2.5 0 014 17.5v-11zM8 4v16" />
                </svg>
              </div>
              <div>
                <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white leading-tight">
                  Courses
                </p>
                <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Notes &amp; Tests
                </p>
              </div>
            </Link>
          </motion.div>

          <motion.div whileTap={{ scale: 0.96 }}>
            <Link
              href="/dashboard/doubts"
              className="h-full rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 shadow-[0_4px_16px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-3"
            >
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 18h6M10 21h4M12 3a6.5 6.5 0 00-4 11.6c.7.55 1 1.2 1 2.15V17h6v-.25c0-.95.3-1.6 1-2.15A6.5 6.5 0 0012 3z" />
                </svg>
              </div>
              <div>
                <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white leading-tight">
                  Doubt Desk
                </p>
                <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {data?.openDoubtsCount || 0} open
                </p>
              </div>
            </Link>
          </motion.div>
        </div>

        {/* 4. HORIZONTAL SNAP-SCROLL CAROUSEL: ACTIVE SUBJECTS & TODAY'S FOCUS */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Continue Studying
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Swipe across your enrolled subjects &amp; daily revision targets
              </p>
            </div>
            <Link
              href="/dashboard/curriculum"
              className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
            >
              View All →
            </Link>
          </div>

          <div className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 hide-scrollbar">
            {/* Card A: Animated Mastery Ring Snapshot */}
            <motion.div
              whileTap={{ scale: 0.99 }}
              className="w-[86%] sm:w-[340px] shrink-0 snap-start rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 shadow-[0_8px_28px_rgba(15,23,42,0.05)] flex flex-col justify-between gap-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    Study Readiness
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight mt-0.5 truncate">
                    {studentVec?.clusterLabel || "Active Learner"}
                  </h3>
                  <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10.5px] font-extrabold">
                      Top {100 - (ml?.percentile || 100) + 1}% Batch
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-[10.5px] font-bold">
                      {studentVec?.compositeIndex || 0}/100
                    </span>
                  </div>
                </div>

                {/* Animated Circular Mastery Ring */}
                <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                  <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                    <circle
                      cx="40"
                      cy="40"
                      r={ringRadius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="7"
                      className="text-slate-100 dark:text-white/10"
                    />
                    <motion.circle
                      cx="40"
                      cy="40"
                      r={ringRadius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      initial={{ strokeDashoffset: ringCircumference }}
                      animate={{ strokeDashoffset: ringOffset }}
                      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                      className="text-indigo-600 dark:text-indigo-400"
                    />
                  </svg>
                  <span className="absolute text-sm font-extrabold text-slate-900 dark:text-white">
                    {masteryPct}%
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-white/10 text-center">
                <div>
                  <p className="text-[10px] font-bold text-slate-400">Accuracy</p>
                  <p className="text-xs font-extrabold text-sky-600 dark:text-sky-400 mt-0.5">
                    {studentVec?.totalActivities > 0 ? `${studentVec.accuracy}%` : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400">Completed</p>
                  <p className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400 mt-0.5">
                    {studentVec?.completionRate || 0}%
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400">Pace</p>
                  <p className="text-xs font-extrabold text-amber-600 dark:text-amber-400 mt-0.5">
                    {studentVec?.totalActivities > 0 ? `${studentVec.velocityScore}%` : "—"}
                  </p>
                </div>
              </div>
            </motion.div>

            {/* Card B+: Enrolled Subject Cards (Peeking Horizontal Swipe!) */}
            {subjects.length > 0 ? (
              subjects.map((sd: any, idx: number) => {
                const isPriority = primaryFocus?.subjectId === sd.subjectId;
                return (
                  <motion.div
                    key={sd.subjectId}
                    whileTap={{ scale: 0.98 }}
                    className="w-[82%] sm:w-[310px] shrink-0 snap-start rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 shadow-[0_8px_28px_rgba(15,23,42,0.05)] flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                            isPriority
                              ? "bg-amber-50 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300"
                              : "bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300"
                          }`}
                        >
                          {isPriority ? "Priority Focus Today" : `Subject 0${idx + 1}`}
                        </span>
                        <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                          {sd.bktMasteryPct}% mastered
                        </span>
                      </div>

                      <div>
                        <h3 className="text-lg font-extrabold text-slate-900 dark:text-white capitalize truncate">
                          {sd.subjectName}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Prof. {sd.teacherName} • {sd.recommendedDailyHours} hrs/day goal
                        </p>
                      </div>

                      <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, sd.bktMasteryPct)}%` }}
                          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <Link
                        href="/dashboard/curriculum"
                        className="flex-1 text-center py-2.5 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white font-bold text-xs"
                      >
                        Study Now
                      </Link>
                      <Link
                        href="/dashboard/forum"
                        className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 font-bold text-xs"
                      >
                        Hub
                      </Link>
                    </div>
                  </motion.div>
                );
              })
            ) : (
              <div className="w-[82%] sm:w-[310px] shrink-0 snap-start rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 shadow-xs flex flex-col justify-between gap-4">
                <div>
                  <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-indigo-600">
                    Get Started
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
                    Enroll in your first batch
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Browse subjects to unlock notes, live sessions, and mentor hubs.
                  </p>
                </div>
                <Link
                  href="/dashboard/catalog"
                  className="text-center py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs"
                >
                  Explore Subjects →
                </Link>
              </div>
            )}

            {/* Final Peek Card: Discover More Subjects */}
            <Link
              href="/dashboard/catalog"
              className="w-[62%] sm:w-[220px] shrink-0 snap-start rounded-3xl bg-gradient-to-br from-slate-900 to-indigo-950 text-white p-5 flex flex-col justify-between gap-4 shadow-md"
            >
              <div className="w-10 h-10 rounded-2xl bg-white/12 flex items-center justify-center text-lg font-extrabold">
                +
              </div>
              <div>
                <h3 className="text-sm font-extrabold">Browse Catalog</h3>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Join more cohorts &amp; subjects
                </p>
              </div>
            </Link>
          </div>
        </section>

        {/* 5. CLEAN "EXPLORE" ACTION LIST WITH SPRING PRESS PHYSICS */}
        <section className="space-y-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              Explore
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Everything you need for daily prep—zero distractions
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              {
                href: "/dashboard/curriculum",
                title: "Library & Short Notes",
                subtitle: "Chapter modules, PDFs, quizzes & assignments",
                badgeBg: "bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300",
                icon: (
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 6.5A2.5 2.5 0 016.5 4H20v16H6.5A2.5 2.5 0 014 17.5v-11zM8 4v16" />
                  </svg>
                ),
              },
              {
                href: "/dashboard/forum",
                title: "1-on-1 Faculty Mentorship",
                subtitle: "Private mentor threads & subject cohort channels",
                badgeBg: "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300",
                icon: (
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M20 11.5c0 4.14-3.58 7.5-8 7.5a8.4 8.4 0 01-3.32-.67L4 19.5l1.2-3.55A7.18 7.18 0 014 11.5C4 7.36 7.58 4 12 4s8 3.36 8 7.5z" />
                  </svg>
                ),
              },
              {
                href: "/dashboard/doubts",
                title: "Doubt Resolution Queue",
                subtitle: "Track open doubts & teacher-verified solutions",
                badgeBg: "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
                icon: (
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 18h6M10 21h4M12 3a6.5 6.5 0 00-4 11.6c.7.55 1 1.2 1 2.15V17h6v-.25c0-.95.3-1.6 1-2.15A6.5 6.5 0 0012 3z" />
                  </svg>
                ),
              },
              {
                href: "/dashboard/catalog",
                title: "All Batches & Subjects",
                subtitle: "Discover new GuruCool cohorts and mentors",
                badgeBg: "bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-300",
                icon: (
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
                    <rect x="3" y="3" width="7.5" height="7.5" rx="2" />
                    <rect x="13.5" y="3" width="7.5" height="7.5" rx="2" />
                    <rect x="3" y="13.5" width="7.5" height="7.5" rx="2" />
                    <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" />
                  </svg>
                ),
              },
            ]
              .slice(0, showMoreTools ? 4 : 3)
              .map((row) => (
                <motion.div key={row.href} whileTap={{ scale: 0.985 }}>
                  <Link
                    href={row.href}
                    className="flex items-center justify-between gap-3.5 p-4 rounded-2xl bg-white dark:bg-[#161925] border border-slate-200/80 dark:border-white/10 hover:border-indigo-400 shadow-[0_3px_14px_rgba(15,23,42,0.03)] transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${row.badgeBg}`}>
                        {row.icon}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                          {row.title}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {row.subtitle}
                        </p>
                      </div>
                    </div>
                    <svg className="w-4 h-4 text-slate-400 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 3.5L10.5 8L6 12.5" />
                    </svg>
                  </Link>
                </motion.div>
              ))}
          </div>

          <div className="text-center">
            <button
              type="button"
              onClick={() => setShowMoreTools((v) => !v)}
              className="text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-indigo-600 inline-flex items-center gap-1 px-3 py-1"
            >
              <span>{showMoreTools ? "Show Less" : "Explore More"}</span>
              <span>{showMoreTools ? "▴" : "▾"}</span>
            </button>
          </div>
        </section>

        {/* 6. SMART PERFORMANCE BREAKDOWN (SPRING SLIDING TAB BAR) */}
        <section className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 shadow-[0_6px_28px_rgba(15,23,42,0.04)] overflow-hidden">
          <div className="px-5 pt-5 border-b border-slate-200/80 dark:border-white/10">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                  Smart Performance Insights
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Real-time strengths, faculty advice &amp; daily revision schedule
                </p>
              </div>
              <button
                type="button"
                onClick={fetchMLInsights}
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
              >
                Sync ↻
              </button>
            </div>

            <div className="flex items-center gap-5 overflow-x-auto hide-scrollbar">
              {(
                [
                  { id: "OVERVIEW", label: "Strengths" },
                  { id: "FACULTY", label: "Faculty Advisor" },
                  { id: "BATCH", label: "Batch Standing" },
                  { id: "PLAN", label: "Daily Plan" },
                ] as const
              ).map((t) => {
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`relative pb-3 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
                      active
                        ? "text-indigo-600 dark:text-indigo-400"
                        : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
                    }`}
                  >
                    {t.label}
                    {active && (
                      <motion.span
                        layoutId="studyInsightActiveTab"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-t-full bg-indigo-600 dark:bg-indigo-400"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-5 sm:p-6">
            {activeTab === "OVERVIEW" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/20 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-emerald-900 dark:text-emerald-300">
                      Strong Areas
                    </h3>
                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      {ml?.strengths?.length || 0} detected
                    </span>
                  </div>
                  {!ml?.strengths?.length ? (
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Complete a quiz or assignment to highlight your strongest topics.
                    </p>
                  ) : (
                    ml.strengths.map((st: any, idx: number) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-white dark:bg-black/25 border border-emerald-100 dark:border-white/5 flex items-start justify-between gap-2"
                      >
                        <div>
                          <span className="text-[10px] font-extrabold uppercase text-emerald-600 dark:text-emerald-400">
                            {st.subjectName}
                          </span>
                          <p className="text-xs text-slate-700 dark:text-slate-200 mt-0.5">{st.detail}</p>
                        </div>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold shrink-0">
                          {st.metric}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="p-4 rounded-2xl bg-rose-50/50 dark:bg-rose-500/10 border border-rose-200/70 dark:border-rose-500/20 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-rose-900 dark:text-rose-300">
                      Needs Quick Revision
                    </h3>
                    <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                      {ml?.weaknesses?.length || 0} items
                    </span>
                  </div>
                  {!ml?.weaknesses?.length ? (
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      Zero overdue gaps right now—keep up the consistency!
                    </p>
                  ) : (
                    ml.weaknesses.map((wk: any, idx: number) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-white dark:bg-black/25 border border-rose-100 dark:border-white/5 flex items-start justify-between gap-2"
                      >
                        <div>
                          <span className="text-[10px] font-extrabold uppercase text-rose-600 dark:text-rose-400">
                            {wk.subjectName}
                          </span>
                          <p className="text-xs text-slate-700 dark:text-slate-200 mt-0.5">{wk.detail}</p>
                        </div>
                        <span className="px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 text-[10px] font-bold shrink-0">
                          {wk.metric}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeTab === "FACULTY" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {!subjects.length ? (
                  <p className="text-xs text-slate-500">Enroll in a subject to receive mentor recommendations.</p>
                ) : (
                  subjects.map((sd: any) => {
                    const trig = sd.facultyTrigger;
                    return (
                      <div
                        key={sd.subjectId}
                        className="p-4 rounded-2xl bg-slate-50 dark:bg-black/25 border border-slate-200/70 dark:border-white/10 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
                              {sd.subjectName} • Prof. {trig.teacherName}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10">
                              {trig.urgency}
                            </span>
                          </div>
                          <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                            {trig.topicToDiscuss}
                          </h4>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            {trig.actionReason}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Link href="/dashboard/doubts" className="flex-1 text-center py-2 rounded-xl bg-indigo-600 text-white font-bold text-xs">
                            Post Doubt
                          </Link>
                          <Link href="/dashboard/forum" className="flex-1 text-center py-2 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 font-bold text-xs">
                            1-on-1 Meet
                          </Link>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {activeTab === "BATCH" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {ml?.cohortSegregation?.tiers?.map((tier: any) => (
                  <div
                    key={tier.id}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-black/25 border border-slate-200/70 dark:border-white/10 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">{tier.label}</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{tier.description}</p>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-bold shrink-0">
                        {tier.students?.length || 0}
                      </span>
                    </div>
                    {tier.students?.length > 0 && (
                      <div className="space-y-1.5">
                        {tier.students.map((st: any) => {
                          const isMe = st.studentId === studentVec?.studentId;
                          return (
                            <div
                              key={st.studentId}
                              className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs ${
                                isMe
                                  ? "bg-indigo-600 text-white font-bold"
                                  : "bg-white dark:bg-white/5 text-slate-700 dark:text-slate-200"
                              }`}
                            >
                              <span>{st.studentName} {isMe ? "(You)" : ""}</span>
                              <span>{st.compositeIndex}/100</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {activeTab === "PLAN" && (
              <div className="space-y-2.5">
                {!subjects.length ? (
                  <p className="text-xs text-slate-500">Enroll in a subject to generate your daily study plan.</p>
                ) : (
                  subjects.map((sd: any) => (
                    <div
                      key={sd.subjectId}
                      className="p-4 rounded-2xl bg-slate-50 dark:bg-black/25 border border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-3 flex-wrap"
                    >
                      <div>
                        <h4 className="text-sm font-extrabold text-slate-900 dark:text-white capitalize">
                          {sd.subjectName}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Review window: {sd.optimalReviewWindow} • Next forecast: {sd.predictedNextScorePct}%
                        </p>
                      </div>
                      <span className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-extrabold">
                        {sd.recommendedDailyHours} hrs/day
                      </span>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </section>

        {/* 7. WARM EMOTIONAL BRAND SIGN-OFF */}
        <footer className="pt-4 pb-2 px-1">
          <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-400 dark:text-slate-500 leading-snug">
            Padho shaanti se, manzil milegi yahi se...
          </p>
          <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 mt-1.5 flex items-center gap-1.5">
            <span className="text-rose-500">♥</span>
            <span>GuruCool • Bachhon Ki Nayi Udaan by House of GnOvATech</span>
          </p>
        </footer>
      </div>
    </div>
  );
}
