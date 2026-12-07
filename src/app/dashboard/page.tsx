"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { GoalStreakStrip } from "@/components/GoalStreakStrip";
import { getStudyGoalConfig } from "@/lib/study-goals";

type InsightTab = "OVERVIEW" | "FACULTY" | "BATCH" | "PLAN";

function friendlyLearnerTier(label?: string) {
  if (!label) return "Active Learner";
  if (label.toLowerCase().includes("accelerated")) return "Top Performer";
  if (label.toLowerCase().includes("deliberate") || label.toLowerCase().includes("methodical")) {
    return "Steady Achiever";
  }
  return label;
}

export default function StudentStudyHomePage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<InsightTab>("OVERVIEW");
  const [quickPrompt, setQuickPrompt] = useState("");
  const [showMoreTools, setShowMoreTools] = useState(false);
  const [activeGoal, setActiveGoal] = useState("Class 9-12 Boards");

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
        <div className="h-32 w-full rounded-3xl gc-skeleton" />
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

  const readinessPct = Math.min(100, Math.max(0, studentVec?.bktMasteryPct ?? 45));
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

  return (
    <div className="relative min-h-full">
      <div className="pointer-events-none absolute top-0 left-0 right-0 h-56 bg-gradient-to-b from-indigo-100/65 via-sky-50/40 to-transparent dark:from-indigo-950/40 dark:via-slate-900/20 dark:to-transparent" />

      <div className="relative z-10 p-4 sm:p-6 lg:p-10 max-w-6xl mx-auto pb-28 space-y-6">
        <GoalStreakStrip role="STUDENT" xp={computedXp} onGoalChange={(g) => setActiveGoal(getStudyGoalConfig(g).id)} />

        {/* PERSONALIZED GURU-AI STUDY COACH CARD */}
        <section className="rounded-3xl bg-slate-950 text-white p-4 sm:p-5 shadow-[0_18px_42px_rgba(15,23,42,0.22)] border border-indigo-400/20 relative overflow-hidden">
          <div className="pointer-events-none absolute -top-16 -right-16 w-48 h-48 rounded-full bg-indigo-500/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 -left-16 w-40 h-40 rounded-full bg-sky-500/20 blur-3xl" />

          <div className="relative z-10 space-y-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-sky-400 flex items-center justify-center shadow-md shrink-0">
                <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 3.5L14.1 9.7L20.3 11.8L14.1 13.9L12 20.1L9.9 13.9L3.7 11.8L9.9 9.7L12 3.5Z" />
                </svg>
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm sm:text-base font-extrabold tracking-tight">
                    GuruAI Study Coach
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[9.5px] font-extrabold uppercase tracking-wider">
                    Synced
                  </span>
                </div>
                <p className="text-[11px] text-slate-300">
                  {goalCfg.coachSubtitle}
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                launchGuruAi(quickPrompt.trim() || undefined);
              }}
              className="flex items-center gap-2 p-1.5 pl-3.5 rounded-2xl bg-white/10 border border-white/15 focus-within:border-indigo-400 transition-colors"
            >
              <input
                type="text"
                value={quickPrompt}
                onChange={(e) => setQuickPrompt(e.target.value)}
                placeholder="Ask a doubt, formula, or request a practice quiz..."
                className="flex-1 bg-transparent text-xs sm:text-sm font-medium text-white placeholder:text-slate-300/75 focus:outline-none py-1.5"
              />
              <motion.button
                type="submit"
                whileTap={{ scale: 0.94 }}
                className="px-3.5 py-2 rounded-xl bg-white text-slate-950 hover:bg-indigo-50 text-xs font-extrabold shrink-0 transition-colors"
              >
                Ask AI →
              </motion.button>
            </form>

            <div className="flex items-center gap-2 overflow-x-auto hide-scrollbar pt-0.5">
              {aiQuickActions.map((act) => (
                <button
                  key={act.label}
                  type="button"
                  onClick={() => launchGuruAi(act.prompt)}
                  className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 text-[11px] font-bold text-indigo-100 whitespace-nowrap transition-colors shrink-0"
                >
                  ✦ {act.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* TACTILE 3-TILE QUICK ACTION DECK */}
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

                {/* AI SUPER-TOOLS SUITE SHOWCASE */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                GuruCool AI Super-Tools
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Visual solver, mock exams, voice viva, roadmaps &amp; offline vault
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              { href: "/dashboard/lens", tag: "Vision AI", title: "GuruLens", sub: "Snap & solve photos", grad: "from-cyan-500 to-indigo-600" },
              { href: "/dashboard/mock-lab", tag: "Popular", title: "Mock Test Lab", sub: "Timed exams & mistakes", grad: "from-emerald-500 to-teal-600" },
              { href: "/dashboard/talk", tag: "Voice + Viva", title: "GuruTalk", sub: "Speak doubts & oral viva", grad: "from-violet-500 to-fuchsia-600" },
              { href: "/dashboard/roadmap", tag: "Planner", title: "Disha Roadmap", sub: "7-day exam sprint", grad: "from-amber-500 to-orange-600" },
              { href: "/dashboard/focus", tag: "Saarthi", title: "Focus Studio", sub: "Pomodoro + ambient audio", grad: "from-indigo-500 to-blue-600" },
              { href: "/dashboard/vault", tag: "Offline Ready", title: "Formula Vault", sub: "3D flashcards & sheets", grad: "from-rose-500 to-pink-600" },
            ].map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="group rounded-2xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 hover:border-indigo-400 p-4 shadow-xs transition-all flex flex-col justify-between gap-3"
              >
                <span className={`self-start px-2.5 py-0.5 rounded-full bg-gradient-to-r ${tool.grad} text-white text-[9.5px] font-extrabold uppercase tracking-wider`}>
                  {tool.tag}
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white group-hover:text-indigo-600 transition-colors">
                    {tool.title} →
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {tool.sub}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* CONTINUE STUDYING CAROUSEL */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Continue Studying
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Swipe through your overall readiness and active subjects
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
            <motion.div
              whileTap={{ scale: 0.99 }}
              className="w-[86%] sm:w-[340px] shrink-0 snap-start rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 shadow-[0_8px_28px_rgba(15,23,42,0.05)] flex flex-col justify-between gap-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    Exam Readiness
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight mt-0.5 truncate">
                    {friendlyLearnerTier(studentVec?.clusterLabel)}
                  </h3>
                  <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10.5px] font-extrabold">
                      Top {topPct}% in Batch
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-[10.5px] font-bold">
                      Score {studentVec?.compositeIndex || 0}/100
                    </span>
                  </div>
                </div>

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
                    {readinessPct}%
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-white/10 text-center">
                <div>
                  <p className="text-[10px] font-bold text-slate-400">Quiz Score</p>
                  <p className="text-xs font-extrabold text-sky-600 dark:text-sky-400 mt-0.5">
                    {studentVec?.totalActivities > 0 ? `${studentVec.accuracy}%` : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400">Work Done</p>
                  <p className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400 mt-0.5">
                    {studentVec?.completionRate || 0}%
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400">Consistency</p>
                  <p className="text-xs font-extrabold text-amber-600 dark:text-amber-400 mt-0.5">
                    {studentVec?.totalActivities > 0 ? `${studentVec.velocityScore}%` : "—"}
                  </p>
                </div>
              </div>
            </motion.div>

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
                          {isPriority ? "Focus Today" : `Subject 0${idx + 1}`}
                        </span>
                        <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                          {sd.bktMasteryPct}% ready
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
                      <button
                        type="button"
                        onClick={() =>
                          launchGuruAi(
                            `Help me revise ${sd.subjectName} step-by-step based on my syllabus notes and recent scores.`
                          )
                        }
                        className="px-3 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-extrabold text-xs"
                      >
                        ✦ AI Coach
                      </button>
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
                    Join your first subject
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Enroll in a batch to unlock chapter notes, live classes, and mentor support.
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
                  Join more batches &amp; subjects
                </p>
              </div>
            </Link>
          </div>
        </section>

        {/* EXPLORE TOOLS */}
        <section className="space-y-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              Explore
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Everything you need for daily study—clean and distraction-free
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              {
                href: "/dashboard/curriculum",
                title: "Notes, Chapters & Quizzes",
                subtitle: "All faculty PDFs, chapter summaries & practice tests",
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
                subtitle: "Private mentor chats & batch discussion channels",
                badgeBg: "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300",
                icon: (
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M20 11.5c0 4.14-3.58 7.5-8 7.5a8.4 8.4 0 01-3.32-.67L4 19.5l1.2-3.55A7.18 7.18 0 014 11.5C4 7.36 7.58 4 12 4s8 3.36 8 7.5z" />
                  </svg>
                ),
              },
              {
                href: "/dashboard/doubts",
                title: "Doubt Desk",
                subtitle: "Track open questions & teacher-verified solutions",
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
                subtitle: "Discover new GuruCool courses and teachers",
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

        {/* PLAIN-ENGLISH STUDY INSIGHTS */}
        <section className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 shadow-[0_6px_28px_rgba(15,23,42,0.04)] overflow-hidden">
          <div className="px-5 pt-5 border-b border-slate-200/80 dark:border-white/10">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                  Your Study Insights
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Clear view of your strong chapters, revision items &amp; daily goals
                </p>
              </div>
              <button
                type="button"
                onClick={fetchMLInsights}
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
              >
                Refresh ↻
              </button>
            </div>

            <div className="flex items-center gap-5 overflow-x-auto hide-scrollbar">
              {(
                [
                  { id: "OVERVIEW", label: "Strengths" },
                  { id: "FACULTY", label: "Mentor Tips" },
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
                      What You Know Well
                    </h3>
                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      {ml?.strengths?.length || 0} {(ml?.strengths?.length || 0) === 1 ? "topic" : "topics"}
                    </span>
                  </div>
                  {!ml?.strengths?.length ? (
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Complete your first quiz or assignment to highlight your strongest chapters.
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
                          <p className="text-xs text-slate-700 dark:text-slate-200 mt-0.5 leading-relaxed">
                            {st.detail}
                          </p>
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
                      Needs Quick Attention
                    </h3>
                    <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                      {ml?.weaknesses?.length || 0} {(ml?.weaknesses?.length || 0) === 1 ? "item" : "items"}
                    </span>
                  </div>
                  {!ml?.weaknesses?.length ? (
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      You are completely caught up—no pending gaps right now!
                    </p>
                  ) : (
                    ml.weaknesses.map((wk: any, idx: number) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-white dark:bg-black/25 border border-rose-100 dark:border-white/5 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[10px] font-extrabold uppercase text-rose-600 dark:text-rose-400">
                              {wk.subjectName}
                            </span>
                            <p className="text-xs text-slate-700 dark:text-slate-200 mt-0.5 leading-relaxed">
                              {wk.detail}
                            </p>
                          </div>
                          <span className="px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 text-[10px] font-bold shrink-0">
                            {wk.metric}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            launchGuruAi(
                              `Help me clear this ${wk.subjectName} gap quickly: ${wk.detail}`
                            )
                          }
                          className="text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                          ✦ Revise this with GuruAI →
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeTab === "FACULTY" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {!subjects.length ? (
                  <p className="text-xs text-slate-500">Enroll in a subject to receive personalized mentor tips.</p>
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
                          <button
                            type="button"
                            onClick={() =>
                              launchGuruAi(
                                `Explain "${trig.topicToDiscuss}" in ${sd.subjectName} clearly before I meet Prof. ${trig.teacherName}.`
                              )
                            }
                            className="flex-1 text-center py-2 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white font-bold text-xs"
                          >
                            ✦ Prep with AI
                          </button>
                          <Link
                            href="/dashboard/doubts"
                            className="flex-1 text-center py-2 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 font-bold text-xs"
                          >
                            Ask Faculty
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
                        <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {friendlyLearnerTier(tier.label)}
                        </h4>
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
                              <span>
                                {st.studentName} {isMe ? "(You)" : ""}
                              </span>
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
                  <p className="text-xs text-slate-500">Enroll in a subject to unlock your daily study plan.</p>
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
                          Best review window: {sd.optimalReviewWindow} • Projected next score: {sd.predictedNextScorePct}%
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-extrabold">
                          {sd.recommendedDailyHours} hrs/day
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            launchGuruAi(
                              `Start a focused ${sd.recommendedDailyHours}-hour revision session for ${sd.subjectName} with key takeaways and 3 quick questions.`
                            )
                          }
                          className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-bold"
                        >
                          Start with AI →
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </section>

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
