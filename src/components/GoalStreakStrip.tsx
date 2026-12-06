"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const STUDENT_GOALS = [
  { id: "Class 9-12 Boards", subtitle: "CBSE, ICSE & State Boards", color: "bg-amber-50 border-amber-200/80 text-amber-800" },
  { id: "IIT-JEE", subtitle: "JEE Main, Advanced & Dropper", color: "bg-sky-50 border-sky-200/80 text-sky-800" },
  { id: "NEET", subtitle: "Medical Entrance & Biology", color: "bg-emerald-50 border-emerald-200/80 text-emerald-800" },
  { id: "College / B.Tech", subtitle: "University & Core Engineering", color: "bg-indigo-50 border-indigo-200/80 text-indigo-800" },
  { id: "GATE & PG", subtitle: "Postgraduate & Research Prep", color: "bg-violet-50 border-violet-200/80 text-violet-800" },
  { id: "Govt. & UPSC", subtitle: "Civil Services, SSC & Banking", color: "bg-rose-50 border-rose-200/80 text-rose-800" },
];

interface GoalStreakStripProps {
  role?: "STUDENT" | "TEACHER";
  xp?: number;
  compact?: boolean;
}

export function GoalStreakStrip({ role = "STUDENT", xp = 0, compact = false }: GoalStreakStripProps) {
  const [goal, setGoal] = useState("Class 9-12 Boards");
  const [streak, setStreak] = useState(1);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedGoal = localStorage.getItem("gc_user_goal");
    if (savedGoal) setGoal(savedGoal);

    // Lightweight daily visit streak counter
    const today = new Date().toISOString().slice(0, 10);
    const lastVisit = localStorage.getItem("gc_last_study_day");
    const savedStreak = parseInt(localStorage.getItem("gc_study_streak") || "1", 10) || 1;

    if (!lastVisit) {
      localStorage.setItem("gc_last_study_day", today);
      localStorage.setItem("gc_study_streak", "1");
      setStreak(1);
    } else if (lastVisit === today) {
      setStreak(savedStreak);
    } else {
      const prev = new Date(lastVisit);
      const curr = new Date(today);
      const diffDays = Math.round((curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
      const nextStreak = diffDays === 1 ? savedStreak + 1 : 1;
      localStorage.setItem("gc_last_study_day", today);
      localStorage.setItem("gc_study_streak", String(nextStreak));
      setStreak(nextStreak);
    }
  }, []);

  const selectGoal = (nextGoal: string) => {
    setGoal(nextGoal);
    if (typeof window !== "undefined") {
      localStorage.setItem("gc_user_goal", nextGoal);
    }
    setPickerOpen(false);
  };

  if (role === "TEACHER") {
    return (
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs text-xs font-bold text-slate-800 dark:text-slate-100">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>Faculty Command Workspace</span>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className={`flex items-center justify-between gap-2 ${compact ? "" : "w-full"}`}>
        {/* Tappable Goal Selector Pill */}
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 hover:border-indigo-400 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all active:scale-[0.98] max-w-[205px]"
        >
          <span className="w-5 h-5 rounded-lg bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center flex-shrink-0">
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z" />
            </svg>
          </span>
          <span className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white truncate">
            {goal}
          </span>
          <svg
            className="w-3.5 h-3.5 text-slate-400 flex-shrink-0"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 3.5L10.5 8L6 12.5" />
          </svg>
        </button>

        {/* Right Habit Pills: Streak Flame + Mastery XP */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <div
            title="Daily study streak"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs"
          >
            <svg className="w-4 h-4 text-orange-500" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12.9 2.3c.4 2.7-1.1 4.4-2.4 5.8-1.4 1.5-2.5 2.7-2.5 5.1 0 2.5 1.8 4.6 4.2 4.8-1-.8-1.5-1.9-1.3-3.1.2-1.2 1-2.2 2-3 .2 1.5 1.3 2.5 2.2 3.5.7.8 1.2 1.7 1.1 2.9 1.6-1.1 2.8-3 2.8-5.3 0-4.3-3-7.9-6.1-10.7z" />
            </svg>
            <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">{streak}</span>
          </div>

          <div
            title="Mastery XP earned from quizzes, live classes & doubts"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs"
          >
            <span className="px-1.5 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-500/20 text-[9px] font-black text-indigo-700 dark:text-indigo-300">
              XP
            </span>
            <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">{xp}</span>
          </div>
        </div>
      </div>

      {/* Smooth Goal Switcher Modal */}
      <AnimatePresence>
        {pickerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPickerOpen(false)}
            className="fixed inset-0 z-[95] bg-slate-950/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 32 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ type: "spring", stiffness: 360, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Switch Study Goal
                  </h3>
                  <p className="text-xs text-slate-500">
                    Choose your current exam or academic focus
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-xs flex items-center justify-center"
                >
                  ✕
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {STUDENT_GOALS.map((g) => {
                  const selected = g.id === goal;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => selectGoal(g.id)}
                      className={`p-3.5 rounded-2xl border text-left transition-all ${
                        selected
                          ? "ring-2 ring-indigo-600 border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40"
                          : "bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:border-indigo-300"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                          {g.id}
                        </span>
                        {selected && (
                          <span className="w-4 h-4 rounded-full bg-indigo-600 text-white text-[10px] flex items-center justify-center font-bold">
                            ✓
                          </span>
                        )}
                      </div>
                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-1 leading-tight">
                        {g.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
