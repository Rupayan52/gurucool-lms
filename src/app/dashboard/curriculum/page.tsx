"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";

function safeParseOptions(raw: any): string[] {
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function StudentCurriculumPortal() {
  const [cohorts, setCohorts] = useState<any[]>([]);
  const [activeCohort, setActiveCohort] = useState<any>(null);
  const [modules, setModules] = useState<any[]>([]);
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"MODULES" | "QUIZZES" | "ASSIGNMENTS" | "GRADEBOOK">("MODULES");

  // Topic Reader Modal (for long notes/media preview)
  const [previewTopic, setPreviewTopic] = useState<any | null>(null);

  // Guided Quiz Stepper State
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [quizStep, setQuizStep] = useState<number>(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [submitting, setSubmitting] = useState(false);

  // Assignment Submission State
  const [submissionInputs, setSubmissionInputs] = useState<Record<string, { text: string; file: File | null }>>({});
  const [expandedAssignmentId, setExpandedAssignmentId] = useState<string | null>(null);

  useEffect(() => {
    fetchCoursework();
  }, []);

  const fetchCoursework = async (subjectId?: string, teacherId?: string) => {
    setLoading(true);
    try {
      const query = subjectId && teacherId ? `?subjectId=${subjectId}&teacherId=${teacherId}` : "";
      const res = await fetch(`/api/student/curriculum${query}`);
      if (res.ok) {
        const data = await res.json();
        setCohorts(data.cohorts || []);
        setActiveCohort(data.activeCohort || null);
        setModules(data.modules || []);
        setQuizzes(data.quizzes || []);
        setAssignments(data.assignments || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
    });
  };

  const submitQuizAttempt = async (quiz: any) => {
    const answerArray = quiz.questions.map((_: any, idx: number) =>
      quizAnswers[idx] !== undefined ? quizAnswers[idx] : -1
    );
    if (answerArray.includes(-1)) {
      const firstUnanswered = answerArray.indexOf(-1);
      setQuizStep(firstUnanswered);
      alert(`Please answer Question ${firstUnanswered + 1} before submitting.`);
      return;
    }
    setSubmitting(true);
    const res = await fetch("/api/student/curriculum", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "SUBMIT_QUIZ", quizId: quiz.id, answers: answerArray }),
    });
    if (res.ok) {
      setActiveQuizId(null);
      setQuizStep(0);
      setQuizAnswers({});
      await fetchCoursework(activeCohort.subjectId, activeCohort.teacherId);
    }
    setSubmitting(false);
  };

  const submitAssignmentWork = async (assignmentId: string) => {
    const input = submissionInputs[assignmentId];
    if (!input || (!input.text?.trim() && !input.file)) {
      alert("Please write a response or attach your assignment file.");
      return;
    }
    setSubmitting(true);
    let fileUrl = null;
    let fileName = null;
    let fileType = null;
    if (input.file) {
      fileUrl = await fileToBase64(input.file);
      fileName = input.file.name;
      fileType = input.file.type;
    }

    const res = await fetch("/api/student/curriculum", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "SUBMIT_ASSIGNMENT",
        assignmentId,
        responseText: input.text,
        fileUrl,
        fileName,
        fileType,
      }),
    });
    if (res.ok) {
      setExpandedAssignmentId(null);
      await fetchCoursework(activeCohort.subjectId, activeCohort.teacherId);
    }
    setSubmitting(false);
  };

  const askGuruAiAboutTopic = (topicTitle: string) => {
    window.dispatchEvent(
      new CustomEvent("open-guru-ai", {
        detail: { prompt: `Explain "${topicTitle}" from ${activeCohort?.subjectName || "my course"} in simple steps.` },
      })
    );
  };

  if (loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-10 max-w-6xl mx-auto space-y-5">
        <div className="h-10 w-60 rounded-2xl gc-skeleton" />
        <div className="flex gap-2 overflow-hidden">
          <div className="h-9 w-36 rounded-full gc-skeleton shrink-0" />
          <div className="h-9 w-36 rounded-full gc-skeleton shrink-0" />
        </div>
        <div className="h-56 w-full rounded-3xl gc-skeleton" />
        <div className="h-56 w-full rounded-3xl gc-skeleton" />
      </div>
    );
  }

  // Real Gradebook Totals
  const completedAttempts = quizzes.flatMap((q) =>
    (q.attempts || []).map((a: any) => ({ ...a, quizTitle: q.title }))
  );
  const gradedSubmissions = assignments.flatMap((a) =>
    (a.submissions || [])
      .filter((s: any) => s.status === "GRADED")
      .map((s: any) => ({ ...s, assignmentTitle: a.title, maxMarks: a.maxMarks }))
  );

  const quizEarned = completedAttempts.reduce((acc, a) => acc + a.score, 0);
  const quizTotal = completedAttempts.reduce((acc, a) => acc + a.maxScore, 0);
  const overallQuizPct = quizTotal > 0 ? Math.round((quizEarned / quizTotal) * 100) : null;

  const assignEarned = gradedSubmissions.reduce((acc, s) => acc + (s.awardedMarks || 0), 0);
  const assignTotal = gradedSubmissions.reduce((acc, s) => acc + s.maxMarks, 0);
  const overallAssignPct = assignTotal > 0 ? Math.round((assignEarned / assignTotal) * 100) : null;

  return (
    <div className="relative min-h-full">
      {/* Soft Atmospheric Top Wash */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 h-52 bg-gradient-to-b from-amber-100/50 via-indigo-50/35 to-transparent dark:from-indigo-950/40 dark:via-slate-900/20 dark:to-transparent" />

      <div className="relative z-10 p-4 sm:p-6 lg:p-10 max-w-6xl mx-auto pb-28 space-y-5">
        {/* TOP HEADER */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              GuruCool Library &amp; Coursework
            </span>
            <h1 className="text-xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-0.5">
              Courses, Notes &amp; Tests
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/forum"
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-indigo-400 transition-colors"
            >
              Course Hubs
            </Link>
            <Link
              href="/dashboard/catalog"
              className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-bold shadow-xs"
            >
              + Add Subject
            </Link>
          </div>
        </div>

        {cohorts.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-10 text-center space-y-4 shadow-xs">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 flex items-center justify-center mx-auto">
              <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6.5A2.5 2.5 0 016.5 4H20v16H6.5A2.5 2.5 0 014 17.5v-11zM8 4v16" />
              </svg>
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                No Enrolled Courses Yet
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                Enroll in a subject from the catalog to unlock faculty notes, interactive quizzes, and graded assignments.
              </p>
            </div>
            <Link
              href="/dashboard/catalog"
              className="inline-flex px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md"
            >
              Explore Course Catalog →
            </Link>
          </div>
        ) : (
          <>
            {/* HORIZONTAL SNAP-SCROLL COHORT SWITCHER PILLS */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 hide-scrollbar">
              {cohorts.map((c, idx) => {
                const isSelected =
                  activeCohort?.subjectId === c.subjectId &&
                  activeCohort?.teacherId === c.teacherId;
                return (
                  <motion.button
                    key={`${c.subjectId}-${c.teacherId}-${idx}`}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      setActiveQuizId(null);
                      setQuizStep(0);
                      fetchCoursework(c.subjectId, c.teacherId);
                    }}
                    className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all shrink-0 flex items-center gap-2 ${
                      isSelected
                        ? "bg-slate-900 dark:bg-indigo-600 text-white shadow-sm"
                        : "bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    <span className="capitalize">{c.subjectName}</span>
                    <span className={`text-[10px] ${isSelected ? "text-slate-300 dark:text-indigo-200" : "text-slate-400"}`}>
                      • Prof. {c.teacherName}
                    </span>
                  </motion.button>
                );
              })}
            </div>

            {/* 4-COLUMN SPRING UNDERLINE TAB BAR (PW LIBRARY STYLE) */}
            <div className="rounded-2xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 shadow-[0_4px_18px_rgba(15,23,42,0.03)] grid grid-cols-4 px-1 sm:px-4">
              {(
                [
                  { id: "MODULES", label: "Notes", count: modules.length },
                  { id: "QUIZZES", label: "Quizzes", count: quizzes.length },
                  { id: "ASSIGNMENTS", label: "Tasks", count: assignments.length },
                  { id: "GRADEBOOK", label: "Grades", count: null },
                ] as const
              ).map((t) => {
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`relative py-3.5 text-[11.5px] sm:text-sm font-bold text-center transition-colors flex items-center justify-center gap-1 ${
                      active
                        ? "text-indigo-600 dark:text-indigo-400"
                        : "text-slate-500 hover:text-slate-900 dark:text-slate-400"
                    }`}
                  >
                    <span>{t.label}</span>
                    {t.count !== null && (
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                          active
                            ? "bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300"
                            : "bg-slate-100 dark:bg-white/10 text-slate-500"
                        }`}
                      >
                        {t.count}
                      </span>
                    )}
                    {active && (
                      <motion.span
                        layoutId="curriculumActiveTabBar"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute bottom-0 left-3 right-3 h-[2.5px] rounded-t-full bg-indigo-600 dark:bg-indigo-400"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* =================================================================
                TAB 1: NOTES & CHAPTER MODULES (HORIZONTAL SWIPE LIBRARY CARDS)
               ================================================================= */}
            {activeTab === "MODULES" && (
              <div className="space-y-6">
                {modules.length === 0 ? (
                  <div className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-10 text-center">
                    <p className="text-sm font-bold text-slate-500 dark:text-slate-400">
                      Prof. {activeCohort?.teacherName} hasn&apos;t published chapters for{" "}
                      <span className="capitalize">{activeCohort?.subjectName}</span> yet.
                    </p>
                  </div>
                ) : (
                  modules.map((mod, idx) => (
                    <section key={mod.id} className="space-y-3">
                      <div className="flex items-end justify-between gap-2 px-0.5">
                        <div>
                          <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                            Chapter {idx + 1}
                          </span>
                          <h2 className="text-base sm:text-xl font-extrabold text-slate-900 dark:text-white leading-tight">
                            {mod.title}
                          </h2>
                          {mod.description && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              {mod.description}
                            </p>
                          )}
                        </div>
                        <span className="text-[11px] font-bold text-slate-400 shrink-0">
                          {mod.topics?.length || 0} item{mod.topics?.length === 1 ? "" : "s"}
                        </span>
                      </div>

                      {!mod.topics?.length ? (
                        <div className="rounded-2xl bg-white dark:bg-[#161925] border border-slate-200/80 dark:border-white/10 p-5 text-xs text-slate-400 italic">
                          Materials for this chapter will appear here soon.
                        </div>
                      ) : (
                        <div className="flex gap-3.5 overflow-x-auto snap-x snap-mandatory pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 hide-scrollbar">
                          {mod.topics.map((t: any) => (
                            <motion.div
                              key={t.id}
                              whileTap={{ scale: 0.985 }}
                              className="w-[82%] sm:w-[320px] shrink-0 snap-start rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 shadow-[0_6px_24px_rgba(15,23,42,0.04)] flex flex-col justify-between gap-4"
                            >
                              <div className="space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-[10px] font-extrabold uppercase tracking-wider">
                                    {t.contentType || "Note"}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => askGuruAiAboutTopic(t.title)}
                                    className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                                  >
                                    Ask GuruAI ✦
                                  </button>
                                </div>

                                <h3 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug line-clamp-2">
                                  {t.title}
                                </h3>

                                {t.bodyText && (
                                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                                    {t.bodyText}
                                  </p>
                                )}

                                {t.fileUrl && t.fileType?.startsWith("image/") && (
                                  <img
                                    src={t.fileUrl}
                                    alt={t.title}
                                    onClick={() => setPreviewTopic(t)}
                                    className="w-full h-32 object-cover rounded-2xl border border-slate-200/80 dark:border-white/10 cursor-pointer"
                                  />
                                )}
                              </div>

                              <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-white/10">
                                <button
                                  type="button"
                                  onClick={() => setPreviewTopic(t)}
                                  className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-indigo-50 dark:hover:bg-indigo-500/20 text-slate-800 dark:text-white font-bold text-xs transition-colors"
                                >
                                  View Now
                                </button>
                                {t.fileUrl && (
                                  <a
                                    href={t.fileUrl}
                                    download={t.fileName || "lecture-material"}
                                    aria-label={`Download ${t.title}`}
                                    className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0 hover:bg-indigo-600 hover:text-white transition-colors"
                                  >
                                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2}>
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v12m0 0l-4-4m4 4l4-4M4 18h16" />
                                    </svg>
                                  </a>
                                )}
                              </div>
                            </motion.div>
                          ))}
                        </div>
                      )}
                    </section>
                  ))
                )}
              </div>
            )}

            {/* =================================================================
                TAB 2: GUIDED INTERACTIVE QUIZZES (QUESTION-BY-QUESTION STEPPER)
               ================================================================= */}
            {activeTab === "QUIZZES" && (
              <div className="space-y-4">
                {quizzes.length === 0 ? (
                  <div className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-10 text-center">
                    <p className="text-sm font-bold text-slate-500 dark:text-slate-400">
                      No quizzes published for this subject yet.
                    </p>
                  </div>
                ) : (
                  quizzes.map((q) => {
                    const existingAttempt = q.attempts?.[0];
                    const isRunning = activeQuizId === q.id;
                    const totalQ = q.questions?.length || 0;
                    const answeredCount = Object.keys(quizAnswers).length;
                    const currentQ = q.questions?.[quizStep];
                    const currentOpts = currentQ ? safeParseOptions(currentQ.options) : [];

                    return (
                      <div
                        key={q.id}
                        className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 shadow-[0_6px_24px_rgba(15,23,42,0.04)] space-y-4"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-[10px] font-extrabold uppercase">
                                {totalQ} Questions
                              </span>
                              {existingAttempt && (
                                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10.5px] font-extrabold">
                                  Best: {existingAttempt.score}/{existingAttempt.maxScore} (
                                  {Math.round((existingAttempt.score / existingAttempt.maxScore) * 100)}%)
                                </span>
                              )}
                            </div>
                            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white mt-1.5">
                              {q.title}
                            </h3>
                            {q.description && (
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {q.description}
                              </p>
                            )}
                          </div>

                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.96 }}
                            onClick={() => {
                              if (isRunning) {
                                setActiveQuizId(null);
                              } else {
                                setActiveQuizId(q.id);
                                setQuizStep(0);
                                setQuizAnswers({});
                              }
                            }}
                            className={`px-5 py-2.5 rounded-xl font-bold text-xs shrink-0 transition-colors ${
                              isRunning
                                ? "bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200"
                                : "bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm"
                            }`}
                          >
                            {isRunning ? "Exit Quiz" : existingAttempt ? "Retake Quiz" : "Start Quiz →"}
                          </motion.button>
                        </div>

                        {/* Guided Single-Question Runner */}
                        <AnimatePresence mode="wait">
                          {isRunning && currentQ && (
                            <motion.div
                              key={`${q.id}-step-${quizStep}`}
                              initial={{ opacity: 0, x: 14 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, x: -14 }}
                              transition={{ duration: 0.18 }}
                              className="pt-4 border-t border-slate-100 dark:border-white/10 space-y-4"
                            >
                              {/* Progress Bar & Question Step Dots */}
                              <div className="space-y-2">
                                <div className="flex items-center justify-between text-[11px] font-bold">
                                  <span className="text-indigo-600 dark:text-indigo-400">
                                    Question {quizStep + 1} of {totalQ}
                                  </span>
                                  <span className="text-slate-400">
                                    {answeredCount}/{totalQ} answered • {currentQ.points} pts
                                  </span>
                                </div>
                                <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                                  <div
                                    className="h-full bg-indigo-600 dark:bg-indigo-400 rounded-full transition-all duration-300"
                                    style={{ width: `${((quizStep + 1) / totalQ) * 100}%` }}
                                  />
                                </div>
                              </div>

                              <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                                {currentQ.questionText}
                              </h4>

                              {/* A / B / C / D Tactile Option Cards */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {currentOpts.map((optText, optIdx) => {
                                  const selected = quizAnswers[quizStep] === optIdx;
                                  const letter = String.fromCharCode(65 + optIdx);
                                  return (
                                    <motion.button
                                      key={optIdx}
                                      type="button"
                                      whileTap={{ scale: 0.98 }}
                                      onClick={() =>
                                        setQuizAnswers((prev) => ({ ...prev, [quizStep]: optIdx }))
                                      }
                                      className={`text-left p-3.5 rounded-2xl border flex items-center gap-3 transition-all ${
                                        selected
                                          ? "bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/20"
                                          : "bg-slate-50 dark:bg-black/25 text-slate-800 dark:text-slate-100 border-slate-200/90 dark:border-white/10 hover:border-indigo-400"
                                      }`}
                                    >
                                      <span
                                        className={`w-7 h-7 rounded-xl text-xs font-extrabold flex items-center justify-center shrink-0 ${
                                          selected
                                            ? "bg-white/20 text-white"
                                            : "bg-white dark:bg-white/10 text-indigo-600 dark:text-indigo-300"
                                        }`}
                                      >
                                        {letter}
                                      </span>
                                      <span className="text-xs sm:text-sm font-semibold leading-snug">
                                        {optText}
                                      </span>
                                    </motion.button>
                                  );
                                })}
                              </div>

                              {/* Stepper Footer Controls */}
                              <div className="flex items-center justify-between gap-2 pt-2">
                                <button
                                  type="button"
                                  disabled={quizStep === 0}
                                  onClick={() => setQuizStep((s) => Math.max(0, s - 1))}
                                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-white/10 disabled:opacity-35 text-xs font-bold text-slate-700 dark:text-slate-200"
                                >
                                  ← Prev
                                </button>

                                {quizStep < totalQ - 1 ? (
                                  <motion.button
                                    type="button"
                                    whileTap={{ scale: 0.96 }}
                                    onClick={() => setQuizStep((s) => Math.min(totalQ - 1, s + 1))}
                                    className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-extrabold text-xs"
                                  >
                                    Next Question →
                                  </motion.button>
                                ) : (
                                  <motion.button
                                    type="button"
                                    whileTap={{ scale: 0.96 }}
                                    onClick={() => submitQuizAttempt(q)}
                                    disabled={submitting}
                                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-md disabled:opacity-50"
                                  >
                                    {submitting ? "Grading..." : "Submit & See Score ✓"}
                                  </motion.button>
                                )}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* =================================================================
                TAB 3: ASSIGNMENTS & SUBMISSIONS
               ================================================================= */}
            {activeTab === "ASSIGNMENTS" && (
              <div className="space-y-4">
                {assignments.length === 0 ? (
                  <div className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-10 text-center">
                    <p className="text-sm font-bold text-slate-500 dark:text-slate-400">
                      No assignments posted for this subject yet.
                    </p>
                  </div>
                ) : (
                  assignments.map((a) => {
                    const sub = a.submissions?.[0];
                    const currentInput = submissionInputs[a.id] || {
                      text: sub?.responseText || "",
                      file: null,
                    };
                    const isOpen = expandedAssignmentId === a.id || !sub;

                    return (
                      <div
                        key={a.id}
                        className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 shadow-[0_6px_24px_rgba(15,23,42,0.04)] space-y-4"
                      >
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                          <div>
                            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                              {a.title}
                            </h3>
                            <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mt-0.5">
                              Max {a.maxMarks} marks
                              {a.dueDate ? ` • Due ${new Date(a.dueDate).toLocaleDateString()}` : ""}
                            </p>
                          </div>

                          {sub ? (
                            sub.status === "GRADED" ? (
                              <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-extrabold text-xs">
                                Graded: {sub.awardedMarks}/{a.maxMarks}
                              </span>
                            ) : (
                              <span className="px-3 py-1 rounded-full bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 font-extrabold text-xs">
                                Submitted • Pending Grade
                              </span>
                            )
                          ) : (
                            <span className="px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 font-extrabold text-xs">
                              To Do
                            </span>
                          )}
                        </div>

                        {a.instructions && (
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                            {a.instructions}
                          </p>
                        )}

                        {a.fileUrl && (
                          <a
                            href={a.fileUrl}
                            download={a.fileName || "assignment-prompt"}
                            className="inline-flex items-center gap-2 text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/15 px-4 py-2 rounded-xl"
                          >
                            Download Reference ({a.fileName || "File"}) ↗
                          </a>
                        )}

                        {sub?.status === "GRADED" && (
                          <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/20 space-y-1">
                            <p className="text-[10.5px] font-extrabold uppercase text-emerald-700 dark:text-emerald-300">
                              Faculty Feedback • {sub.awardedMarks}/{a.maxMarks}
                            </p>
                            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 italic">
                              “{sub.teacherFeedback || "Evaluated by faculty."}”
                            </p>
                          </div>
                        )}

                        {sub && !isOpen ? (
                          <button
                            type="button"
                            onClick={() => setExpandedAssignmentId(a.id)}
                            className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                          >
                            Update / Resubmit Work →
                          </button>
                        ) : (
                          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-black/25 border border-slate-200/80 dark:border-white/10 space-y-3">
                            <p className="text-xs font-extrabold text-slate-800 dark:text-white">
                              {sub ? "Update Your Submission" : "Submit Your Work"}
                            </p>
                            <textarea
                              value={currentInput.text}
                              onChange={(e) =>
                                setSubmissionInputs((prev) => ({
                                  ...prev,
                                  [a.id]: { ...currentInput, text: e.target.value },
                                }))
                              }
                              rows={3}
                              placeholder="Write your solution or explanation..."
                              className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-xs sm:text-sm text-slate-900 dark:text-white resize-none focus:outline-none focus:border-indigo-500"
                            />
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <input
                                type="file"
                                onChange={(e) =>
                                  setSubmissionInputs((prev) => ({
                                    ...prev,
                                    [a.id]: { ...currentInput, file: e.target.files?.[0] || null },
                                  }))
                                }
                                className="text-xs text-slate-500 dark:text-slate-400 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-indigo-50 dark:file:bg-indigo-500/20 file:text-indigo-700 dark:file:text-indigo-300"
                              />
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.96 }}
                                onClick={() => submitAssignmentWork(a.id)}
                                disabled={submitting}
                                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-sm disabled:opacity-50"
                              >
                                {submitting ? "Uploading..." : sub ? "Resubmit" : "Submit Work"}
                              </motion.button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* =================================================================
                TAB 4: GRADEBOOK
               ================================================================= */}
            {activeTab === "GRADEBOOK" && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-4 sm:p-6 text-center">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      Quiz Avg
                    </p>
                    <p className="text-2xl sm:text-3xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-1">
                      {overallQuizPct !== null ? `${overallQuizPct}%` : "—"}
                    </p>
                    <p className="text-[10.5px] text-slate-500 mt-0.5">
                      {completedAttempts.length}/{quizzes.length} done
                    </p>
                  </div>

                  <div className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-4 sm:p-6 text-center">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      Tasks Avg
                    </p>
                    <p className="text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
                      {overallAssignPct !== null ? `${overallAssignPct}%` : "—"}
                    </p>
                    <p className="text-[10.5px] text-slate-500 mt-0.5">
                      {gradedSubmissions.length}/{assignments.length} graded
                    </p>
                  </div>

                  <div className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-4 sm:p-6 text-center">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      Chapters
                    </p>
                    <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
                      {modules.length}
                    </p>
                    <p className="text-[10.5px] text-slate-500 mt-0.5 truncate">
                      Prof. {activeCohort?.teacherName}
                    </p>
                  </div>
                </div>

                <div className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 space-y-3">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                    Graded Feedback History
                  </h3>
                  {gradedSubmissions.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No graded assignments yet—your scores and teacher remarks will show here.
                    </p>
                  ) : (
                    gradedSubmissions.map((s: any) => (
                      <div
                        key={s.id}
                        className="p-4 rounded-2xl bg-slate-50 dark:bg-black/25 border border-slate-100 dark:border-white/5 flex items-center justify-between gap-3 flex-wrap"
                      >
                        <div>
                          <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                            {s.assignmentTitle}
                          </h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {s.teacherFeedback || "Evaluated by faculty."}
                          </p>
                        </div>
                        <span className="px-3.5 py-1.5 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-extrabold text-xs">
                          {s.awardedMarks}/{s.maxMarks}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* TOPIC READER MODAL (Full Note & Media Viewer) */}
      <AnimatePresence>
        {previewTopic && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewTopic(null)}
            style={{ zIndex: 9999 }}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 30 }}
              transition={{ type: "spring", stiffness: 360, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-2xl max-h-[88dvh] rounded-t-[28px] sm:rounded-[28px] bg-white dark:bg-[#161925] border border-slate-200 dark:border-white/10 shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    {previewTopic.contentType || "Study Material"}
                  </span>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                    {previewTopic.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewTopic(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 font-bold text-xs shrink-0"
                >
                  ✕
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {previewTopic.bodyText && (
                  <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {previewTopic.bodyText}
                  </p>
                )}

                {previewTopic.fileUrl && (
                  <div>
                    {previewTopic.fileType?.startsWith("video/") ? (
                      <video
                        src={previewTopic.fileUrl}
                        controls
                        className="w-full rounded-2xl border border-slate-200 dark:border-white/10"
                      />
                    ) : previewTopic.fileType?.startsWith("image/") ? (
                      <img
                        src={previewTopic.fileUrl}
                        alt={previewTopic.title}
                        className="w-full rounded-2xl border border-slate-200 dark:border-white/10"
                      />
                    ) : (
                      <a
                        href={previewTopic.fileUrl}
                        download={previewTopic.fileName || "lecture-material"}
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-indigo-600 text-white font-bold text-xs"
                      >
                        Download {previewTopic.fileName || "Material"} ↗
                      </a>
                    )}
                  </div>
                )}
              </div>

              <div className="px-5 py-3.5 border-t border-slate-100 dark:border-white/10 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-black/20">
                <button
                  type="button"
                  onClick={() => {
                    const title = previewTopic.title;
                    setPreviewTopic(null);
                    askGuruAiAboutTopic(title);
                  }}
                  className="px-4 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 font-bold text-xs"
                >
                  Ask GuruAI to Explain ✦
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTopic(null)}
                  className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-bold text-xs"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
