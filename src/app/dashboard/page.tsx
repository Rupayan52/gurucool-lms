"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { GoalStreakStrip } from "@/components/GoalStreakStrip";
import { AiDoubtTriageWidget } from "@/components/AiDoubtTriageWidget";

type InsightTab = "OVERVIEW" | "FACULTY" | "BATCH" | "PLAN";

export default function StudentStudyHomePage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<InsightTab>("OVERVIEW");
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

  if (loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-10 max-w-6xl mx-auto space-y-5">
        <div className="h-11 w-full rounded-2xl gc-skeleton" />
        <div className="grid grid-cols-3 gap-3">
          <div className="h-24 rounded-2xl gc-skeleton" />
          <div className="h-24 rounded-2xl gc-skeleton" />
          <div className="h-24 rounded-2xl gc-skeleton" />
        </div>
        <div className="h-52 w-full rounded-3xl gc-skeleton" />
        <div className="h-44 w-full rounded-3xl gc-skeleton" />
      </div>
    );
  }

  const ml = data?.ml;
  const studentVec = ml?.studentVector;
  const primaryFocus = ml?.primaryFocusSubject;

  const computedXp =
    (data?.quizzesCompleted || 0) * 50 +
    (data?.assignmentsSubmitted || 0) * 40 +
    (data?.liveClassTelemetry?.attendedClasses || 0) * 30 +
    (studentVec?.compositeIndex || 0) * 2;

  const masteryPct = studentVec?.bktMasteryPct ?? 45;

  return (
    <div className="p-4 sm:p-6 lg:p-10 max-w-6xl mx-auto pb-28 space-y-6 animate-in fade-in duration-300">
      {/* 1. HABIT-FORMING UTILITY BAR (GOAL SELECTOR + STREAK + MASTERY XP) */}
      <GoalStreakStrip role="STUDENT" xp={computedXp} />

      {/* 2. QUICK ACCESS 3-TILE GRID (ZERO ADS, PURE DAILY ACTION) */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <Link
          href="/dashboard/player"
          className="group rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 bg-indigo-600 text-white shadow-[0_10px_24px_rgba(79,70,229,0.25)] hover:bg-indigo-500 transition-all active:scale-[0.98] flex flex-col justify-between gap-3"
        >
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-white/15 flex items-center justify-center">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <rect x="2.5" y="5.5" width="13.5" height="13" rx="3" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M16 10l5.2-3.1A.8.8 0 0122.4 7.6v8.8a.8.8 0 01-1.2.7L16 14v-4z" />
            </svg>
          </div>
          <div>
            <p className="text-xs sm:text-sm font-extrabold leading-tight">Live Class</p>
            <p className="text-[10px] sm:text-xs text-indigo-100 mt-0.5">
              {data?.liveClassTelemetry?.attendedClasses || 0}/{data?.liveClassTelemetry?.totalAssignedClasses || 0} joined
            </p>
          </div>
        </Link>

        <Link
          href="/dashboard/curriculum"
          className="group rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 hover:border-indigo-400 shadow-xs transition-all active:scale-[0.98] flex flex-col justify-between gap-3"
        >
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6.5A2.5 2.5 0 016.5 4H20v16H6.5A2.5 2.5 0 014 17.5v-11z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 4v16" />
            </svg>
          </div>
          <div>
            <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white leading-tight">
              Courses
            </p>
            <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Notes &amp; Quizzes
            </p>
          </div>
        </Link>

        <Link
          href="/dashboard/doubts"
          className="group rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 hover:border-emerald-400 shadow-xs transition-all active:scale-[0.98] flex flex-col justify-between gap-3"
        >
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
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
      </div>

      {/* 3. STUDY READINESS & TODAY'S FOCUS ROW (PLAIN ENGLISH + REAL AI TELEMETRY) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Readiness Snapshot Card */}
        <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 sm:p-7 shadow-[0_6px_28px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                Your Study Readiness
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-1">
                {studentVec?.clusterLabel || "Building Your Study Profile"}
              </h1>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/70 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold">
                Top {100 - (ml?.percentile || 100) + 1}% Batch
              </span>
              <span className="px-3 py-1 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold">
                Score {studentVec?.compositeIndex || 0}/100
              </span>
            </div>
          </div>

          {/* 4 Clean Progress Metric Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              {
                label: "Concept Mastery",
                val: `${masteryPct}%`,
                pct: masteryPct,
                bar: "bg-emerald-500",
                text: "text-emerald-600 dark:text-emerald-400",
              },
              {
                label: "Quiz Accuracy",
                val: studentVec?.totalActivities > 0 ? `${studentVec.accuracy}%` : "—",
                pct: studentVec?.accuracy || 0,
                bar: "bg-sky-500",
                text: "text-sky-600 dark:text-sky-400",
              },
              {
                label: "Completion",
                val: `${studentVec?.completionRate || 0}%`,
                pct: studentVec?.completionRate || 0,
                bar: "bg-indigo-500",
                text: "text-indigo-600 dark:text-indigo-400",
              },
              {
                label: "Study Pace",
                val: studentVec?.totalActivities > 0 ? `${studentVec.velocityScore}%` : "—",
                pct: studentVec?.velocityScore || 0,
                bar: "bg-amber-500",
                text: "text-amber-600 dark:text-amber-400",
              },
            ].map((m) => (
              <div
                key={m.label}
                className="rounded-2xl p-3.5 bg-slate-50 dark:bg-black/25 border border-slate-100 dark:border-white/5"
              >
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {m.label}
                </p>
                <p className={`text-xl font-extrabold mt-1 ${m.text}`}>{m.val}</p>
                <div className="w-full h-1.5 bg-slate-200 dark:bg-white/10 rounded-full mt-2 overflow-hidden">
                  <div className={`h-full rounded-full ${m.bar}`} style={{ width: `${Math.min(100, m.pct)}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap pt-1 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Based on <strong className="text-slate-800 dark:text-slate-200">{data?.quizzesCompleted || 0}/{data?.totalQuizzes || 0}</strong> quizzes &amp;{" "}
              <strong className="text-slate-800 dark:text-slate-200">{data?.assignmentsSubmitted || 0}/{data?.totalAssignments || 0}</strong> assignments
            </span>
            <button
              type="button"
              onClick={fetchMLInsights}
              className="text-indigo-600 dark:text-indigo-400 hover:underline font-bold"
            >
              Refresh insights ↻
            </button>
          </div>
        </div>

        {/* Today's Priority Focus Subject */}
        <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 sm:p-7 shadow-[0_6px_28px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Recommended Focus Today
              </span>
              {primaryFocus && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                  {primaryFocus.recommendedDailyHours} hrs/day
                </span>
              )}
            </div>

            {!primaryFocus ? (
              <div className="py-3">
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Pick your first subject
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  Enroll in a course to unlock personalized daily revision targets and live teacher tracking.
                </p>
              </div>
            ) : (
              <>
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900 dark:text-white capitalize">
                    {primaryFocus.subjectName}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Prof. {primaryFocus.teacherName} • Mastery {primaryFocus.bktMasteryPct}%
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-black/25 border border-slate-100 dark:border-white/5 space-y-1.5">
                  {primaryFocus.focusReasons?.length > 0 ? (
                    <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1 list-disc list-inside">
                      {primaryFocus.focusReasons.map((r: string, i: number) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      All published tasks complete! Predicted next quiz score: {primaryFocus.predictedNextScorePct}%.
                    </p>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="flex gap-2.5 pt-1">
            <Link
              href="/dashboard/curriculum"
              className="flex-1 text-center py-3 rounded-2xl bg-slate-900 dark:bg-indigo-600 hover:bg-indigo-600 dark:hover:bg-indigo-500 text-white font-bold text-xs transition-colors"
            >
              Open Coursework
            </Link>
            <Link
              href="/dashboard/forum"
              className="flex-1 text-center py-3 rounded-2xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-800 dark:text-white font-bold text-xs transition-colors"
            >
              Ask Mentor
            </Link>
          </div>
        </div>
      </div>

      {/* 4. PW-STYLE CLEAN "EXPLORE" ACTION LIST (ZERO AD CLUTTER) */}
      <section className="space-y-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
            Explore Your Workspace
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Jump straight into study material, live classes, and personal mentorship
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            {
              href: "/dashboard/curriculum",
              title: "Library & Study Notes",
              subtitle: "Access chapter modules, PDFs, quizzes & assignments",
              badgeBg: "bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300",
              icon: (
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6.5A2.5 2.5 0 016.5 4H20v16H6.5A2.5 2.5 0 014 17.5v-11zM8 4v16" />
                </svg>
              ),
            },
            {
              href: "/dashboard/forum",
              title: "Course Hubs & 1-on-1 Mentorship",
              subtitle: "Direct batch channels and private teacher guidance",
              badgeBg: "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300",
              icon: (
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M20 11.5c0 4.14-3.58 7.5-8 7.5a8.4 8.4 0 01-3.32-.67L4 19.5l1.2-3.55A7.18 7.18 0 014 11.5C4 7.36 7.58 4 12 4s8 3.36 8 7.5z" />
                </svg>
              ),
            },
            {
              href: "/dashboard/doubts",
              title: "Doubt Resolution Center",
              subtitle: "Track your questions and verified faculty answers",
              badgeBg: "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
              icon: (
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 18h6M10 21h4M12 3a6.5 6.5 0 00-4 11.6c.7.55 1 1.2 1 2.15V17h6v-.25c0-.95.3-1.6 1-2.15A6.5 6.5 0 0012 3z" />
                </svg>
              ),
            },
            {
              href: "/dashboard/catalog",
              title: "Browse Subjects & Batches",
              subtitle: "Discover and enroll in new GuruCool courses",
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
              <Link
                key={row.href}
                href={row.href}
                className="flex items-center justify-between gap-3.5 p-4 rounded-2xl bg-white dark:bg-[#161925] border border-slate-200/80 dark:border-white/10 hover:border-indigo-400 shadow-[0_2px_12px_rgba(15,23,42,0.03)] transition-all active:scale-[0.99]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className={`w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 ${row.badgeBg}`}>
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
                <svg
                  className="w-4 h-4 text-slate-400 flex-shrink-0"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 3.5L10.5 8L6 12.5" />
                </svg>
              </Link>
            ))}
        </div>

        <div className="text-center pt-1">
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

      {/* 5. DEEP AI PERFORMANCE INSIGHTS (CLEAN UNDERLINE SUB-TABS) */}
      <section className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 shadow-[0_6px_28px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="px-5 pt-5 border-b border-slate-200/80 dark:border-white/10">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Smart Performance Breakdown
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Strengths, revision timing, and faculty check-in recommendations
              </p>
            </div>
          </div>

          <div className="flex items-center gap-5 overflow-x-auto hide-scrollbar">
            {(
              [
                { id: "OVERVIEW", label: "Strengths & Subjects" },
                { id: "FACULTY", label: "Faculty Advisor" },
                { id: "BATCH", label: "Batch Standing" },
                { id: "PLAN", label: "Daily Study Plan" },
              ] as const
            ).map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`pb-3 text-xs sm:text-sm font-bold whitespace-nowrap border-b-2 transition-colors ${
                    active
                      ? "border-indigo-600 text-indigo-600 dark:text-indigo-400 dark:border-indigo-400"
                      : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5 sm:p-6">
          {/* TAB 1: STRENGTHS, GAPS & SUBJECT MATRIX */}
          {activeTab === "OVERVIEW" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/20 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-emerald-900 dark:text-emerald-300">
                      Strong Areas
                    </h3>
                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      {ml?.strengths?.length || 0} topics
                    </span>
                  </div>
                  {!ml?.strengths?.length ? (
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Complete a quiz or assignment to highlight your strongest chapters.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {ml.strengths.map((st: any, idx: number) => (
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
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-4 rounded-2xl bg-rose-50/50 dark:bg-rose-500/10 border border-rose-200/70 dark:border-rose-500/20 space-y-3">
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
                      No missed questions or pending gaps right now—great consistency!
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {ml.weaknesses.map((wk: any, idx: number) => (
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
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Subject Breakdown */}
              {ml?.subjectDiagnostics?.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-white/10 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        <th className="py-2.5 px-3">Subject</th>
                        <th className="py-2.5 px-3">Mastery</th>
                        <th className="py-2.5 px-3">Forecast</th>
                        <th className="py-2.5 px-3">Review Window</th>
                        <th className="py-2.5 px-3">Daily Goal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/5 text-xs">
                      {ml.subjectDiagnostics.map((sd: any) => (
                        <tr key={sd.subjectId}>
                          <td className="py-3 px-3 font-bold text-slate-900 dark:text-white">
                            {sd.subjectName}
                            <span className="block text-[10px] font-normal text-slate-500">
                              Prof. {sd.teacherName}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-extrabold text-emerald-600 dark:text-emerald-400">
                            {sd.bktMasteryPct}%
                          </td>
                          <td className="py-3 px-3 font-bold text-indigo-600 dark:text-indigo-300">
                            {sd.predictedNextScorePct}%
                          </td>
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                            {sd.optimalReviewWindow}
                          </td>
                          <td className="py-3 px-3 font-bold text-amber-600 dark:text-amber-300">
                            {sd.recommendedDailyHours} hrs/day
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: FACULTY MENTOR ADVISOR */}
          {activeTab === "FACULTY" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {!ml?.subjectDiagnostics?.length ? (
                <p className="text-xs text-slate-500">Enroll in a subject to see mentor check-in recommendations.</p>
              ) : (
                ml.subjectDiagnostics.map((sd: any) => {
                  const trig = sd.facultyTrigger;
                  return (
                    <div
                      key={sd.subjectId}
                      className="p-5 rounded-2xl bg-slate-50 dark:bg-black/25 border border-slate-200/70 dark:border-white/10 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
                            {sd.subjectName} • Prof. {trig.teacherName}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-white dark:bg-white/10 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10">
                            {trig.urgency}
                          </span>
                        </div>
                        <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {trig.topicToDiscuss}
                        </h4>
                        <p className="text-xs font-semibold text-amber-600 dark:text-amber-300">
                          Best time: {trig.whenToApproach}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {trig.actionReason}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Link
                          href="/dashboard/doubts"
                          className="flex-1 text-center py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs"
                        >
                          Post Doubt
                        </Link>
                        <Link
                          href="/dashboard/forum"
                          className="flex-1 text-center py-2.5 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-800 dark:text-white font-bold text-xs"
                        >
                          1-on-1 Meet
                        </Link>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 3: BATCH STANDING */}
          {activeTab === "BATCH" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {ml?.cohortSegregation?.tiers?.map((tier: any) => (
                <div
                  key={tier.id}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-black/25 border border-slate-200/70 dark:border-white/10 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {tier.label}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {tier.description}
                      </p>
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

          {/* TAB 4: DAILY STUDY PLAN */}
          {activeTab === "PLAN" && (
            <div className="space-y-3">
              {!ml?.subjectDiagnostics?.length ? (
                <p className="text-xs text-slate-500">Enroll in a subject to generate a daily study plan.</p>
              ) : (
                ml.subjectDiagnostics.map((sd: any) => (
                  <div
                    key={sd.subjectId}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-black/25 border border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white capitalize">
                        {sd.subjectName}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Optimal revision: {sd.optimalReviewWindow} • Predicted next score: {sd.predictedNextScorePct}%
                      </p>
                    </div>
                    <span className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-extrabold">
                      {sd.recommendedDailyHours} hrs / day
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </section>

      {/* 6. INLINE INSTANT DOUBT TRIAGE WIDGET */}
      <AiDoubtTriageWidget />

      {/* 7. WARM EMOTIONAL BRAND SIGN-OFF (BRIDGING FORMAL & INFORMAL) */}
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
  );
}
