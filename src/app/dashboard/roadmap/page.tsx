"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { saveOfflineItem } from "@/lib/offline-vault";

interface Milestone {
  id: string;
  dayLabel: string;
  subject: string;
  title: string;
  durationMins: number;
  priority: "HIGH" | "MEDIUM" | "REVISION";
  aiPrompt: string;
}

const ROADMAP_STORAGE_KEY = "gurucool_disha_roadmap_v1";

export default function DishaRoadmapPage() {
  const [targetExam, setTargetExam] = useState("Final Semester / JEE / Boards");
  const [examDate, setExamDate] = useState(() => {
    const d = new Date(Date.now() + 30 * 86400 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [dailyHours, setDailyHours] = useState(3);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [weakFocus, setWeakFocus] = useState("");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<{
    strategyHeadline: string;
    dailySplitSummary: string;
    milestones: Milestone[];
  } | null>(null);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [offlineSaved, setOfflineSaved] = useState(false);

  useEffect(() => {
    try {
      const cached = localStorage.getItem(ROADMAP_STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed.plan) setPlan(parsed.plan);
        if (Array.isArray(parsed.completedIds)) setCompletedIds(parsed.completedIds);
        if (parsed.examDate) setExamDate(parsed.examDate);
        if (parsed.targetExam) setTargetExam(parsed.targetExam);
      }
    } catch {}

    fetch("/api/ai/roadmap")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        if (d.targetExam) setTargetExam(d.targetExam);
        if (Array.isArray(d.subjects) && d.subjects.length > 0) {
          setSubjects(d.subjects.map((s: any) => s.name));
        }
        if (Array.isArray(d.recentScores) && d.recentScores.length > 0) {
          const lowest = [...d.recentScores].sort((a, b) => a.pct - b.pct)[0];
          if (lowest && lowest.pct < 75) {
            setWeakFocus(`${lowest.subject} (${lowest.quizTitle})`);
          }
        }
      })
      .catch(() => {});
  }, []);

  const daysRemaining = Math.max(
    1,
    Math.ceil((new Date(examDate).getTime() - Date.now()) / 86400000)
  );

  const persistState = (nextPlan: any, nextDone: string[]) => {
    try {
      localStorage.setItem(
        ROADMAP_STORAGE_KEY,
        JSON.stringify({ plan: nextPlan, completedIds: nextDone, examDate, targetExam })
      );
    } catch {}
  };

  const handleBuildRoadmap = async () => {
    setGenerating(true);
    setError(null);
    setOfflineSaved(false);
    try {
      const res = await fetch("/api/ai/roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetExam,
          daysRemaining,
          dailyHours,
          subjects: subjects.length ? subjects : ["Physics", "Chemistry", "Mathematics"],
          weakFocus,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not generate Disha plan.");
      } else {
        setPlan(data.plan);
        setCompletedIds([]);
        persistState(data.plan, []);
      }
    } catch {
      setError("Network error while building plan.");
    } finally {
      setGenerating(false);
    }
  };

  const toggleMilestone = (id: string) => {
    const next = completedIds.includes(id)
      ? completedIds.filter((x) => x !== id)
      : [...completedIds, id];
    setCompletedIds(next);
    persistState(plan, next);
  };

  const handleSaveOffline = () => {
    if (!plan) return;
    saveOfflineItem({
      category: "ROADMAP",
      subject: targetExam,
      title: `Disha 7-Day Sprint (${daysRemaining}d to Exam)`,
      body: [
        plan.strategyHeadline,
        plan.dailySplitSummary,
        "",
        ...plan.milestones.map(
          (m) => `• ${m.dayLabel} [${m.subject} • ${m.durationMins}m]: ${m.title}`
        ),
      ].join("\n"),
    });
    setOfflineSaved(true);
  };

  const completionPct = plan?.milestones?.length
    ? Math.round((completedIds.length / plan.milestones.length) * 100)
    : 0;

  return (
    <div className="min-h-full p-4 sm:p-6 lg:p-10 max-w-4xl mx-auto pb-28 space-y-6">
      {/* Countdown Hero */}
      <section className="rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950 text-white p-6 sm:p-7 border border-indigo-400/20 shadow-[0_20px_50px_rgba(15,23,42,0.28)]">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="space-y-1.5 max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 text-[10.5px] font-extrabold uppercase tracking-wider">
              Disha • Personalized Exam Navigator
            </span>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Your 7-Day Precision Study Roadmap
            </h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Synced with your enrolled subjects and recent quiz scores to turn exam pressure into
              calm daily milestones.
            </p>
          </div>

          <div className="px-5 py-3.5 rounded-2xl bg-white/10 border border-white/15 text-center shrink-0">
            <span className="text-3xl font-black text-amber-300 block leading-none">
              {daysRemaining}
            </span>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-300 mt-1 block">
              Days to Exam
            </span>
          </div>
        </div>
      </section>

      {/* Planner Controls */}
      <section className="rounded-3xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1.5">
              Target Exam / Goal
            </label>
            <input
              type="text"
              value={targetExam}
              onChange={(e) => setTargetExam(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-xs sm:text-sm font-bold text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1.5">
              Exam Date
            </label>
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-xs sm:text-sm font-bold text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1.5">
              Daily Study Hours: {dailyHours} hrs
            </label>
            <input
              type="range"
              min={1}
              max={10}
              value={dailyHours}
              onChange={(e) => setDailyHours(Number(e.target.value))}
              className="w-full accent-indigo-600 mt-2"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1.5">
            Priority Topic / Weak Area (Auto-detected from your scores)
          </label>
          <input
            type="text"
            value={weakFocus}
            onChange={(e) => setWeakFocus(e.target.value)}
            placeholder="e.g., Organic Mechanisms, Thermodynamics, Integration..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-xs sm:text-sm text-slate-900 dark:text-white"
          />
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-xs font-bold text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          disabled={generating}
          onClick={handleBuildRoadmap}
          className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-extrabold shadow-lg disabled:opacity-50"
        >
          {generating ? "Generating Personalized Disha Plan..." : "✦ Generate My 7-Day Roadmap →"}
        </motion.button>
      </section>

      {/* Interactive Milestone Checklist */}
      {plan && (
        <section className="space-y-4">
          <div className="rounded-3xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-5 space-y-3 shadow-sm">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {plan.strategyHeadline}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {plan.dailySplitSummary}
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveOffline}
                className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-extrabold"
              >
                {offlineSaved ? "✓ Saved Offline" : "Save Offline"}
              </button>
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between text-xs font-extrabold">
                <span className="text-slate-500">Sprint Completion</span>
                <span className="text-indigo-600 dark:text-indigo-400">{completionPct}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                <div
                  style={{ width: `${completionPct}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-emerald-400 transition-all duration-500"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {plan.milestones.map((m) => {
              const done = completedIds.includes(m.id);
              return (
                <div
                  key={m.id}
                  className={`rounded-2xl border p-4 sm:p-5 transition-all ${
                    done
                      ? "bg-emerald-50/50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/25 opacity-80"
                      : "bg-white dark:bg-[#151926] border-slate-200/90 dark:border-white/10 shadow-xs"
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <button
                      type="button"
                      onClick={() => toggleMilestone(m.id)}
                      className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                        done
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : "border-slate-300 dark:border-white/25"
                      }`}
                    >
                      {done && "✓"}
                    </button>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400">
                          {m.dayLabel}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-[10px] font-bold">
                          {m.subject} • {m.durationMins} mins
                        </span>
                      </div>
                      <h3
                        className={`text-sm font-extrabold ${
                          done
                            ? "line-through text-slate-500"
                            : "text-slate-900 dark:text-white"
                        }`}
                      >
                        {m.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() =>
                          window.dispatchEvent(
                            new CustomEvent("open-guru-ai", { detail: { prompt: m.aiPrompt } })
                          )
                        }
                        className="text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        ✦ Study this milestone with GuruAI →
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
