"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

interface RadarStudent {
  studentId: string;
  name: string;
  email: string;
  subjects: string[];
  avgQuizPct: number | null;
  quizzesAttempted: number;
  totalQuizzes: number;
  pendingAssignments: number;
  openDoubts: number;
  riskScore: number;
  riskLevel: "CRITICAL" | "WATCH" | "ON_TRACK";
  reasons: string[];
}

export default function TeacherRadarPage() {
  const [students, setStudents] = useState<RadarStudent[]>([]);
  const [summary, setSummary] = useState({ total: 0, critical: 0, watch: 0, onTrack: 0 });
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"ALL" | "AT_RISK" | "ON_TRACK">("ALL");

  const [planLoadingId, setPlanLoadingId] = useState<string | null>(null);
  const [plans, setPlans] = useState<
    Record<string, { actionPlan: string[]; nudgeMessage: string }>
  >({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/teacher/radar")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setStudents(d.students || []);
        if (d.summary) setSummary(d.summary);
      })
      .finally(() => setLoading(false));
  }, []);

  const generatePlan = async (st: RadarStudent) => {
    setPlanLoadingId(st.studentId);
    try {
      const res = await fetch("/api/teacher/radar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentName: st.name,
          subjects: st.subjects,
          avgQuizPct: st.avgQuizPct,
          pendingAssignments: st.pendingAssignments,
          openDoubts: st.openDoubts,
          reasons: st.reasons,
        }),
      });
      const data = await res.json();
      if (res.ok && data.plan) {
        setPlans((prev) => ({ ...prev, [st.studentId]: data.plan }));
      }
    } finally {
      setPlanLoadingId(null);
    }
  };

  const filtered = students.filter((s) => {
    if (filter === "AT_RISK") return s.riskLevel !== "ON_TRACK";
    if (filter === "ON_TRACK") return s.riskLevel === "ON_TRACK";
    return true;
  });

  return (
    <div className="min-h-full p-4 sm:p-6 lg:p-10 max-w-5xl mx-auto pb-28 space-y-6">
      <section className="rounded-3xl bg-gradient-to-br from-slate-950 via-rose-950/75 to-slate-950 text-white p-6 sm:p-7 border border-rose-400/25 shadow-xl space-y-5">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-400/30 text-rose-200 text-[10.5px] font-extrabold uppercase tracking-wider">
            Proactive Cohort Telemetry
          </span>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            At-Risk Student Radar
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
            Spot struggling students weeks before exams across quiz averages, pending assignments,
            and unresolved doubts—then launch a 1-tap AI intervention plan.
          </p>
        </div>

        <div className="grid grid-cols-4 gap-2.5">
          <div className="p-3 rounded-2xl bg-white/10 text-center">
            <p className="text-[10px] font-bold text-slate-300">Total</p>
            <p className="text-xl font-black">{summary.total}</p>
          </div>
          <div className="p-3 rounded-2xl bg-rose-500/25 text-center">
            <p className="text-[10px] font-bold text-rose-200">Priority</p>
            <p className="text-xl font-black text-rose-200">{summary.critical}</p>
          </div>
          <div className="p-3 rounded-2xl bg-amber-500/25 text-center">
            <p className="text-[10px] font-bold text-amber-200">Watchlist</p>
            <p className="text-xl font-black text-amber-200">{summary.watch}</p>
          </div>
          <div className="p-3 rounded-2xl bg-emerald-500/25 text-center">
            <p className="text-[10px] font-bold text-emerald-200">On Track</p>
            <p className="text-xl font-black text-emerald-200">{summary.onTrack}</p>
          </div>
        </div>
      </section>

      <div className="flex items-center gap-2">
        {(
          [
            { id: "ALL", label: "All Students" },
            { id: "AT_RISK", label: `Needs Attention (${summary.critical + summary.watch})` },
            { id: "ON_TRACK", label: `On Track (${summary.onTrack})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`px-4 py-2 rounded-full text-xs font-extrabold ${
              filter === t.id
                ? "bg-indigo-600 text-white"
                : "bg-white dark:bg-[#151926] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-44 rounded-3xl gc-skeleton" />
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#151926] border border-slate-200 dark:border-white/10 p-10 text-center space-y-2">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            No students match this filter
          </h2>
          <p className="text-xs text-slate-500">
            Enrolled students in your subjects will appear automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((st) => {
            const plan = plans[st.studentId];
            const badgeStyle =
              st.riskLevel === "CRITICAL"
                ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                : st.riskLevel === "WATCH"
                ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300";

            return (
              <article
                key={st.studentId}
                className="rounded-3xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-5 space-y-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-black text-slate-900 dark:text-white">
                        {st.name}
                      </h3>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${badgeStyle}`}>
                        {st.riskLevel === "CRITICAL"
                          ? "High Attention"
                          : st.riskLevel === "WATCH"
                          ? "Watchlist"
                          : "On Track"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {st.email} • {st.subjects.join(", ")}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={planLoadingId === st.studentId}
                      onClick={() => generatePlan(st)}
                      className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-extrabold disabled:opacity-50"
                    >
                      {planLoadingId === st.studentId ? "Thinking..." : "✦ AI Intervention"}
                    </button>
                    <Link
                      href={`/teacher/student/${st.studentId}`}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-bold"
                    >
                      Profile →
                    </Link>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-black/25">
                    <p className="text-[10px] font-bold text-slate-400">Quiz Avg</p>
                    <p className="text-sm font-black text-slate-900 dark:text-white">
                      {st.avgQuizPct !== null ? `${st.avgQuizPct}%` : "—"}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-black/25">
                    <p className="text-[10px] font-bold text-slate-400">Pending Work</p>
                    <p className="text-sm font-black text-slate-900 dark:text-white">
                      {st.pendingAssignments}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-black/25">
                    <p className="text-[10px] font-bold text-slate-400">Open Doubts</p>
                    <p className="text-sm font-black text-slate-900 dark:text-white">
                      {st.openDoubts}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {st.reasons.map((r, i) => (
                    <span
                      key={i}
                      className="px-3 py-1 rounded-full bg-slate-100 dark:bg-white/10 text-[11px] font-bold text-slate-700 dark:text-slate-200"
                    >
                      {r}
                    </span>
                  ))}
                </div>

                {plan && (
                  <div className="rounded-2xl bg-indigo-50/70 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/25 p-4 space-y-3">
                    <p className="text-[11px] font-extrabold uppercase text-indigo-700 dark:text-indigo-300">
                      Recommended Action Plan
                    </p>
                    <ul className="space-y-1 text-xs text-slate-800 dark:text-slate-100">
                      {plan.actionPlan.map((step, i) => (
                        <li key={i}>
                          {i + 1}. {step}
                        </li>
                      ))}
                    </ul>
                    <div className="p-3 rounded-xl bg-white dark:bg-black/30 border border-indigo-100 dark:border-white/10 space-y-2">
                      <p className="text-[10px] font-extrabold uppercase text-slate-400">
                        Ready-to-Send Student Nudge
                      </p>
                      <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                        {plan.nudgeMessage}
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(plan.nudgeMessage);
                            setCopiedId(st.studentId);
                            setTimeout(() => setCopiedId(null), 2000);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-indigo-600 text-white text-[11px] font-extrabold"
                        >
                          {copiedId === st.studentId ? "✓ Copied!" : "Copy Nudge"}
                        </button>
                        <Link
                          href="/teacher/resolution-center"
                          className="px-3 py-1.5 rounded-lg bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 text-[11px] font-bold"
                        >
                          Open Resolution Hub →
                        </Link>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
