"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { STUDY_GOALS, getStudyGoalConfig } from "@/lib/study-goals";

interface GoalStreakStripProps {
  role?: "STUDENT" | "TEACHER";
  xp?: number;
  compact?: boolean;
  onGoalChange?: (goalId: string) => void;
}

function triggerHaptic(intensity: "LIGHT" | "MEDIUM" = "LIGHT") {
  if (typeof window === "undefined") return;
  try {
    if (navigator.vibrate) navigator.vibrate(intensity === "MEDIUM" ? 10 : 5);
  } catch {}
  try {
    (window as any).ReactNativeWebView?.postMessage(
      JSON.stringify({ type: "HAPTIC", intensity })
    );
  } catch {}
}

export function GoalStreakStrip({
  role = "STUDENT",
  xp = 0,
  compact = false,
  onGoalChange,
}: GoalStreakStripProps) {
  const [goal, setGoal] = useState("Class 9-12 Boards");
  const [streak, setStreak] = useState(1);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [firstTimePrompt, setFirstTimePrompt] = useState(false);
  const [savingGoal, setSavingGoal] = useState(false);
  const [goalToast, setGoalToast] = useState<string | null>(null);
  const [portalReady, setPortalReady] = useState(false);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const savedGoal = localStorage.getItem("gc_user_goal");
    if (savedGoal) {
      const cfg = getStudyGoalConfig(savedGoal);
      setGoal(cfg.id);
      onGoalChange?.(cfg.id);
    }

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

    if (role !== "STUDENT") return;

    let cancelled = false;
    fetch("/api/student/profile", { headers: { "x-portal-role": "STUDENT" } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || !d) return;
        const dbGoal = d?.extended?.targetExam;
        if (dbGoal) {
          const cfg = getStudyGoalConfig(dbGoal);
          setGoal(cfg.id);
          localStorage.setItem("gc_user_goal", cfg.id);
          onGoalChange?.(cfg.id);
          window.dispatchEvent(new CustomEvent("gc-goal-changed", { detail: { goal: cfg.id } }));
        } else if (!localStorage.getItem("gc_goal_onboarded_v1")) {
          setFirstTimePrompt(true);
          setPickerOpen(true);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);

  // Lock background scroll & glide floating dock away while bottom sheet is open
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (pickerOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      document.body.classList.add("gc-modal-open");
      return () => {
        document.body.style.overflow = prevOverflow;
        document.body.classList.remove("gc-modal-open");
      };
    }
  }, [pickerOpen]);

  const selectGoal = async (nextGoal: string) => {
    triggerHaptic("MEDIUM");
    const cfg = getStudyGoalConfig(nextGoal);
    setGoal(cfg.id);
    setSavingGoal(true);
    setFirstTimePrompt(false);

    if (typeof window !== "undefined") {
      localStorage.setItem("gc_user_goal", cfg.id);
      localStorage.setItem("gc_goal_onboarded_v1", "1");
      window.dispatchEvent(new CustomEvent("gc-goal-changed", { detail: { goal: cfg.id } }));
    }
    onGoalChange?.(cfg.id);

    try {
      await fetch("/api/student/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-portal-role": "STUDENT" },
        body: JSON.stringify({
          targetExam: cfg.id,
          academicLevel: cfg.id,
          dailyStudyGoalHrs: cfg.defaultDailyHours,
        }),
      });
    } catch {}

    setSavingGoal(false);
    setPickerOpen(false);
    setGoalToast(`Synced GuruAI & mocks for ${cfg.title}`);
    setTimeout(() => setGoalToast(null), 2600);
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

  const activeCfg = getStudyGoalConfig(goal);

  const overlays = (
    <>
      <AnimatePresence>
        {goalToast && (
          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.96 }}
            className="fixed top-[72px] left-1/2 -translate-x-1/2 z-[9920] px-4 py-2.5 rounded-full bg-slate-950/95 text-white text-xs font-extrabold shadow-[0_14px_34px_rgba(15,23,42,0.4)] border border-indigo-400/35 backdrop-blur-md flex items-center gap-2 whitespace-nowrap"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{goalToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {pickerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              if (!firstTimePrompt) {
                triggerHaptic("LIGHT");
                setPickerOpen(false);
              }
            }}
            className="fixed inset-0 z-[9850] bg-slate-950/65 backdrop-blur-[4px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 48 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 40 }}
              transition={{ type: "spring", stiffness: 380, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md max-h-[86dvh] flex flex-col rounded-t-[32px] sm:rounded-[30px] bg-white dark:bg-[#111626] border-t sm:border border-slate-200/90 dark:border-white/10 shadow-[0_-18px_60px_rgba(0,0,0,0.45)] overflow-hidden"
            >
              <div className="px-5 pt-3 pb-4 border-b border-slate-100 dark:border-white/[0.08] shrink-0">
                <div className="w-11 h-1.5 rounded-full bg-slate-200 dark:bg-white/15 mx-auto mb-3.5 sm:hidden" />
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-indigo-600 dark:text-indigo-400">
                      {firstTimePrompt ? "Welcome to GuruCool" : "App & AI Personalization"}
                    </span>
                    <h3 className="text-lg font-black text-slate-900 dark:text-white leading-tight mt-0.5">
                      {firstTimePrompt ? "Choose Your Study Goal" : "Switch Study Goal"}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      Personalizes GuruAI, mock test rules, roadmaps &amp; study prompts across the app
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("LIGHT");
                      localStorage.setItem("gc_goal_onboarded_v1", "1");
                      setFirstTimePrompt(false);
                      setPickerOpen(false);
                    }}
                    aria-label="Close goal selector"
                    className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 font-bold text-xs flex items-center justify-center shrink-0"
                  >
                    ✕
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain px-5 pt-4 pb-[calc(28px+env(safe-area-inset-bottom,0px))] space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  {STUDY_GOALS.map((g) => {
                    const selected = g.id === goal;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        disabled={savingGoal}
                        onClick={() => selectGoal(g.id)}
                        className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between gap-2.5 active:scale-[0.97] ${
                          selected
                            ? "ring-2 ring-indigo-600 border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/50 shadow-md shadow-indigo-500/15"
                            : "bg-slate-50/90 dark:bg-white/[0.04] border-slate-200/90 dark:border-white/10 hover:border-indigo-400"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[9.5px] font-extrabold bg-gradient-to-r ${g.accentGradient} text-white shadow-xs`}
                          >
                            {g.badge}
                          </span>
                          {selected && (
                            <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] flex items-center justify-center font-black shrink-0 shadow-xs">
                              ✓
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="text-[13.5px] font-extrabold text-slate-900 dark:text-white block leading-snug">
                            {g.title}
                          </span>
                          <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-1 leading-tight">
                            {g.subtitle}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-500/10 border border-indigo-200/70 dark:border-indigo-400/20 text-[11.5px] text-slate-700 dark:text-slate-300 leading-relaxed">
                  <strong className="text-indigo-700 dark:text-indigo-300">Live Sync:</strong>{" "}
                  Switching your goal immediately updates GuruAI&apos;s teaching style, Mock Test
                  marking rules, Disha daily study hours, and Formula Vault focus.
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );

  return (
    <>
      {portalReady ? createPortal(overlays, document.body) : null}

      <div className={`flex items-center justify-between gap-2 ${compact ? "" : "w-full"}`}>
        <button
          type="button"
          onClick={() => {
            triggerHaptic("LIGHT");
            setPickerOpen(true);
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white dark:bg-[#131A2C] border border-slate-200/90 dark:border-white/10 hover:border-indigo-400 shadow-[0_4px_14px_rgba(15,23,42,0.06)] transition-all active:scale-[0.97] max-w-[215px]"
        >
          <span
            className={`w-6 h-6 rounded-lg bg-gradient-to-br ${activeCfg.accentGradient} text-white flex items-center justify-center flex-shrink-0 shadow-xs`}
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z" />
            </svg>
          </span>
          <span className="text-[12.5px] font-extrabold text-slate-900 dark:text-white truncate">
            {activeCfg.title}
          </span>
          <svg
            className="w-3.5 h-3.5 text-slate-400 flex-shrink-0"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 3.5L10.5 8L6 12.5" />
          </svg>
        </button>

        <div className="flex items-center gap-2 flex-shrink-0">
          <div
            title="Daily study streak"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-500/15 dark:to-orange-500/15 border border-amber-300/70 dark:border-amber-500/30 shadow-xs"
          >
            <svg className="w-4 h-4 text-orange-500" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12.9 2.3c.4 2.7-1.1 4.4-2.4 5.8-1.4 1.5-2.5 2.7-2.5 5.1 0 2.5 1.8 4.6 4.2 4.8-1-.8-1.5-1.9-1.3-3.1.2-1.2 1-2.2 2-3 .2 1.5 1.3 2.5 2.2 3.5.7.8 1.2 1.7 1.1 2.9 1.6-1.1 2.8-3 2.8-5.3 0-4.3-3-7.9-6.1-10.7z" />
            </svg>
            <span className="text-xs font-black text-orange-800 dark:text-amber-200 tabular-nums">
              {streak}
            </span>
          </div>

          <div
            title="Mastery XP earned from quizzes, live classes & doubts"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-indigo-50 to-violet-50 dark:from-indigo-500/20 dark:to-violet-500/20 border border-indigo-200/80 dark:border-indigo-400/30 shadow-xs"
          >
            <span className="px-1.5 py-0.5 rounded-md bg-gradient-to-r from-indigo-600 to-violet-600 text-[9px] font-black text-white">
              XP
            </span>
            <span className="text-xs font-black text-indigo-950 dark:text-indigo-100 tabular-nums">
              {xp}
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
