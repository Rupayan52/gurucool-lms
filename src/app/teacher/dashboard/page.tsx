"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";

export default function FacultyExecutiveDashboard() {
  const [profile, setProfile] = useState<any>(null);
  const [doubts, setDoubts] = useState<any[]>([]);
  const [studioSummary, setStudioSummary] = useState<{
    modulesCount: number;
    quizzesCount: number;
    assignmentsCount: number;
    pendingSubmissions: any[];
  }>({
    modulesCount: 0,
    quizzesCount: 0,
    assignmentsCount: 0,
    pendingSubmissions: [],
  });
  const [loading, setLoading] = useState(true);

  const [quickAnswers, setQuickAnswers] = useState<Record<string, string>>({});
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  useEffect(() => {
    fetchDashboardEverything();
  }, []);

  const fetchDashboardEverything = async () => {
    setLoading(true);
    try {
      const [profRes, doubtRes, currRes] = await Promise.all([
        fetch("/api/teacher/profile"),
        fetch("/api/doubts?role=teacher"),
        fetch("/api/teacher/curriculum"),
      ]);

      if (profRes.ok) {
        const pData = await profRes.json();
        setProfile(pData.teacher);
      }

      if (doubtRes.ok) {
        const dData = await doubtRes.json();
        setDoubts(dData.doubts || []);
      }

      if (currRes.ok) {
        const cData = await currRes.json();
        const assignments = cData.assignments || [];
        const pendingSubs: any[] = [];
        assignments.forEach((a: any) => {
          (a.submissions || []).forEach((s: any) => {
            if (s.status !== "GRADED") {
              pendingSubs.push({
                ...s,
                assignmentTitle: a.title,
                maxMarks: a.maxMarks,
              });
            }
          });
        });

        setStudioSummary({
          modulesCount: (cData.modules || []).length,
          quizzesCount: (cData.quizzes || []).length,
          assignmentsCount: assignments.length,
          pendingSubmissions: pendingSubs,
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickResolveDoubt = async (doubtId: string) => {
    const answerText = quickAnswers[doubtId];
    if (!answerText?.trim()) return;
    setResolvingId(doubtId);
    const res = await fetch("/api/doubts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ANSWER_DOUBT",
        doubtId,
        teacherAnswer: answerText,
        includeMeetLink: true,
      }),
    });
    if (res.ok) {
      setQuickAnswers((prev) => ({ ...prev, [doubtId]: "" }));
      await fetchDashboardEverything();
    }
    setResolvingId(null);
  };

  if (loading || !profile) {
    return (
      <div className="p-4 sm:p-6 lg:p-10 max-w-6xl mx-auto space-y-5">
        <div className="h-14 w-64 rounded-2xl gc-skeleton" />
        <div className="grid grid-cols-3 gap-3">
          <div className="h-24 rounded-2xl gc-skeleton" />
          <div className="h-24 rounded-2xl gc-skeleton" />
          <div className="h-24 rounded-2xl gc-skeleton" />
        </div>
        <div className="h-56 w-full rounded-3xl gc-skeleton" />
      </div>
    );
  }

  const totalStudents = profile.teacherRegistrations.reduce(
    (acc: number, tr: any) => acc + (tr.subject.registrations?.length || 0),
    0
  );
  const openDoubts = doubts.filter((d) => d.status === "OPEN");
  const resolvedDoubts = doubts.filter((d) => d.status === "RESOLVED");

  return (
    <div className="relative min-h-full">
      {/* Soft Atmospheric Top Wash */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 h-52 bg-gradient-to-b from-rose-100/55 via-indigo-50/35 to-transparent dark:from-rose-950/30 dark:via-indigo-950/20 dark:to-transparent" />

      <div className="relative z-10 p-4 sm:p-6 lg:p-10 max-w-6xl mx-auto pb-28 space-y-6">
        {/* GREETING BAR */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 text-[10.5px] font-extrabold uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Faculty Command
            </span>
            <h1 className="text-xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-1">
              Welcome, Prof. {profile.name}
            </h1>
          </div>

          <button
            type="button"
            onClick={fetchDashboardEverything}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-indigo-400 transition-colors"
          >
            Sync Desk ↻
          </button>
        </div>

        {/* 3-TILE QUICK STUDIO LAUNCHER */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          <motion.div whileTap={{ scale: 0.96 }}>
            <Link
              href="/teacher/live-classes"
              className="h-full rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 bg-gradient-to-br from-rose-500 via-pink-600 to-indigo-600 text-white shadow-[0_12px_26px_rgba(244,63,94,0.28)] flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-xl bg-white/18 flex items-center justify-center">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <rect x="2.5" y="5.5" width="13.5" height="13" rx="3" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16 10l5.2-3.1A.8.8 0 0122.4 7.6v8.8a.8.8 0 01-1.2.7L16 14v-4z" />
                  </svg>
                </div>
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-extrabold leading-tight">Go Live</p>
                <p className="text-[10px] sm:text-xs text-rose-100 mt-0.5">Broadcast Studio</p>
              </div>
            </Link>
          </motion.div>

          <motion.div whileTap={{ scale: 0.96 }}>
            <Link
              href="/teacher/curriculum"
              className="h-full rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 shadow-xs flex flex-col justify-between gap-3"
            >
              <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6.5A2.5 2.5 0 016.5 4H20v16H6.5A2.5 2.5 0 014 17.5v-11zM8 4v16" />
                </svg>
              </div>
              <div>
                <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white leading-tight">
                  Syllabus
                </p>
                <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {studioSummary.modulesCount} modules
                </p>
              </div>
            </Link>
          </motion.div>

          <motion.div whileTap={{ scale: 0.96 }}>
            <Link
              href="/teacher/resolution-center"
              className="h-full rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 shadow-xs flex flex-col justify-between gap-3"
            >
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M20 11.5c0 4.14-3.58 7.5-8 7.5a8.4 8.4 0 01-3.32-.67L4 19.5l1.2-3.55A7.18 7.18 0 014 11.5C4 7.36 7.58 4 12 4s8 3.36 8 7.5z" />
                </svg>
              </div>
              <div>
                <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white leading-tight">
                  Hubs
                </p>
                <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  1-on-1 &amp; Cohorts
                </p>
              </div>
            </Link>
          </motion.div>
        </div>

        {/* HORIZONTAL SNAP-SCROLL KPI DECK ON MOBILE -> 4-COL GRID ON DESKTOP */}
        <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5 overflow-x-auto snap-x snap-mandatory pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 hide-scrollbar">
          {[
            {
              label: "Active Subjects",
              value: profile.teacherRegistrations.length,
              sub: `${totalStudents} enrolled students`,
              href: "/teacher/profile",
              linkText: "Manage roster →",
              accent: "text-emerald-600 dark:text-emerald-400",
            },
            {
              label: "Published Content",
              value: studioSummary.modulesCount,
              sub: `${studioSummary.quizzesCount} quizzes • ${studioSummary.assignmentsCount} tasks`,
              href: "/teacher/curriculum",
              linkText: "Open studio →",
              accent: "text-indigo-600 dark:text-indigo-400",
            },
            {
              label: "Open Doubts",
              value: openDoubts.length,
              sub: `${resolvedDoubts.length} resolved total`,
              href: "/teacher/doubts",
              linkText: "Answer doubts →",
              accent: "text-amber-600 dark:text-amber-400",
            },
            {
              label: "Pending Grading",
              value: studioSummary.pendingSubmissions.length,
              sub: "Assignment submissions",
              href: "/teacher/curriculum",
              linkText: "Review & grade →",
              accent: "text-rose-600 dark:text-rose-400",
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="w-[72%] sm:w-auto shrink-0 snap-start rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 shadow-[0_6px_24px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-3"
            >
              <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400">
                {kpi.label}
              </span>
              <div>
                <p className={`text-3xl font-extrabold ${kpi.accent}`}>{kpi.value}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{kpi.sub}</p>
              </div>
              <Link href={kpi.href} className="text-xs font-bold text-slate-800 dark:text-slate-200 hover:text-indigo-600">
                {kpi.linkText}
              </Link>
            </div>
          ))}
        </div>

        {/* TWO-COLUMN ACTION WORKSPACE: QUICK DOUBT RESOLVER & PENDING SUBMISSIONS */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Open Doubts Quick-Reply Queue */}
          <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 shadow-[0_6px_24px_rgba(15,23,42,0.04)] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Quick Doubt Resolution
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Reply right here with an automatic 1-on-1 video meet link
                </p>
              </div>
              <Link href="/teacher/doubts" className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline">
                Full Desk →
              </Link>
            </div>

            {openDoubts.length === 0 ? (
              <div className="p-6 rounded-2xl bg-emerald-50/60 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/20 text-center">
                <p className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
                  All caught up! Zero pending doubts.
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  New student doubts from your cohorts will appear here instantly.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {openDoubts.slice(0, 4).map((d: any) => (
                  <div
                    key={d.id}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-black/25 border border-slate-100 dark:border-white/5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400">
                        {d.subject?.name || d.subjectName || "Subject"} • {d.student?.name || d.studentName || "Student"}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                        OPEN
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {d.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                      {d.description}
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={quickAnswers[d.id] || ""}
                        onChange={(e) =>
                          setQuickAnswers((prev) => ({ ...prev, [d.id]: e.target.value }))
                        }
                        placeholder="Write a clear explanation..."
                        className="flex-1 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                      />
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.95 }}
                        disabled={resolvingId === d.id || !(quickAnswers[d.id] || "").trim()}
                        onClick={() => handleQuickResolveDoubt(d.id)}
                        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-bold text-xs shrink-0"
                      >
                        {resolvingId === d.id ? "Sending..." : "Resolve"}
                      </motion.button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pending Grading & Active Cohorts */}
          <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 shadow-[0_6px_24px_rgba(15,23,42,0.04)] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Submissions to Grade
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Latest student assignment uploads
                </p>
              </div>
              <Link href="/teacher/curriculum" className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline">
                Grade All →
              </Link>
            </div>

            {studioSummary.pendingSubmissions.length === 0 ? (
              <div className="p-6 rounded-2xl bg-slate-50 dark:bg-black/25 text-center">
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  No ungraded assignments waiting right now.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {studioSummary.pendingSubmissions.slice(0, 5).map((sub: any) => (
                  <Link
                    key={sub.id}
                    href="/teacher/curriculum"
                    className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-black/25 border border-slate-100 dark:border-white/5 hover:border-indigo-400 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                        {sub.assignmentTitle}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {sub.student?.name || sub.studentName || "Student"} • Max {sub.maxMarks} marks
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-[10px] font-extrabold shrink-0">
                      Grade →
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
