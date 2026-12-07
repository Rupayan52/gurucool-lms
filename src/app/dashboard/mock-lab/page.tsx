"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { getStudyGoalConfig } from "@/lib/study-goals";
import {
  addMistakeItems,
  getMistakeItems,
  MistakeItem,
  removeMistakeItem,
} from "@/lib/offline-vault";

interface McqQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  shortcut?: string;
  topicTag?: string;
}

type LabTab = "GENERATOR" | "FACULTY_TESTS" | "MISTAKES";
type TestPhase = "SETUP" | "ACTIVE" | "RESULTS";

export default function MockTestLabPage() {
  const [tab, setTab] = useState<LabTab>("GENERATOR");
  const [phase, setPhase] = useState<TestPhase>("SETUP");

  // Setup state
  const [enrolledSubjects, setEnrolledSubjects] = useState<{ id: string; name: string }[]>([]);
  const [facultyQuizzes, setFacultyQuizzes] = useState<any[]>([]);
  const [subject, setSubject] = useState("Chemistry");
  const [topic, setTopic] = useState("");
  const [examLevel, setExamLevel] = useState("Boards / JEE / NEET");
  const [difficulty, setDifficulty] = useState<"Easy" | "Medium" | "Hard">("Medium");
  const [count, setCount] = useState(5);
  const [negativeMarking, setNegativeMarking] = useState(false);

  // Active exam state
  const [generating, setGenerating] = useState(false);
  const [genSeconds, setGenSeconds] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [testTitle, setTestTitle] = useState("");
  const [questions, setQuestions] = useState<McqQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);

  // Mistake Notebook
  const [mistakes, setMistakes] = useState<MistakeItem[]>([]);

  useEffect(() => {
    setMistakes(getMistakeItems());
    fetch("/api/ai/mock-test")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        const localGoal = typeof window !== "undefined" ? localStorage.getItem("gc_user_goal") : null;
        const gCfg = getStudyGoalConfig(d.targetExam || localGoal);
        setExamLevel(gCfg.examLevel);
        setNegativeMarking(gCfg.negativeMarking);
        if (Array.isArray(d.subjects) && d.subjects.length > 0) {
          setEnrolledSubjects(d.subjects);
          setSubject(d.subjects[0].name);
        }
        if (Array.isArray(d.facultyQuizzes)) {
          setFacultyQuizzes(d.facultyQuizzes);
        }
      })
      .catch(() => {});
  }, []);

  // Live countdown timer during active exam
  useEffect(() => {
    if (phase !== "ACTIVE" || secondsLeft <= 0) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          finishExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, secondsLeft]);

  const startTestSession = (title: string, qList: McqQuestion[], subjLabel: string) => {
    setTestTitle(title);
    setSubject(subjLabel);
    setQuestions(qList);
    setAnswers({});
    setCurrentIndex(0);
    setSecondsLeft(qList.length * 75);
    setPhase("ACTIVE");
  };

  const cancelGeneration = () => {
    try {
      abortRef.current?.abort();
    } catch {}
    abortRef.current = null;
    setGenerating(false);
    setGenSeconds(0);
  };

  const handleGenerate = async () => {
    if (generating) return;
    setGenerating(true);
    setGenSeconds(0);
    setError(null);

    const controller = new AbortController();
    abortRef.current = controller;
    const hardTimeout = setTimeout(() => controller.abort(), 25000);
    const ticker = setInterval(() => setGenSeconds((s) => s + 1), 1000);

    try {
      const res = await fetch("/api/ai/mock-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          subject: subject.trim() || "Science",
          topic: topic.trim() || "High-Yield Exam Concepts",
          examLevel,
          difficulty,
          count,
        }),
      });
      const rawText = await res.text();
      let data: any = null;
      try {
        data = rawText ? JSON.parse(rawText) : null;
      } catch {
        data = null;
      }

      if (!res.ok) {
        setError(
          data?.error ||
            `Server returned HTTP ${res.status}. Please tap Launch again.`
        );
      } else if (!data?.questions?.length) {
        setError("No questions were returned. Please tap Launch again.");
      } else {
        startTestSession(data.title, data.questions, data.subject);
      }
    } catch (err: any) {
      if (err?.name === "AbortError") {
        setError("Exam generation timed out after 25s. Please tap Launch again (or try 5 Qs).");
      } else {
        setError("Network error while generating test. Please check connection and retry.");
      }
    } finally {
      clearTimeout(hardTimeout);
      clearInterval(ticker);
      abortRef.current = null;
      setGenerating(false);
      setGenSeconds(0);
    }
  };

  const finishExam = () => {
    const missed: Omit<MistakeItem, "id" | "savedAt">[] = [];
    questions.forEach((q, idx) => {
      const picked = answers[idx];
      if (picked !== undefined && picked !== q.correctIndex) {
        missed.push({
          subject,
          topic: q.topicTag || testTitle,
          question: q.question,
          options: q.options,
          correctIndex: q.correctIndex,
          selectedIndex: picked,
          explanation: q.explanation,
          shortcut: q.shortcut,
        });
      }
    });
    if (missed.length > 0) {
      setMistakes(addMistakeItems(missed));
    }
    setPhase("RESULTS");
  };

  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  // Compute scorecard
  let correctCount = 0;
  let wrongCount = 0;
  let skippedCount = 0;
  questions.forEach((q, idx) => {
    if (answers[idx] === undefined) skippedCount++;
    else if (answers[idx] === q.correctIndex) correctCount++;
    else wrongCount++;
  });
  const totalMarks = negativeMarking ? questions.length * 4 : questions.length;
  const obtainedMarks = negativeMarking
    ? correctCount * 4 - wrongCount
    : correctCount;
  const accuracyPct =
    correctCount + wrongCount > 0
      ? Math.round((correctCount / (correctCount + wrongCount)) * 100)
      : 0;

  return (
    <div className="min-h-full p-4 sm:p-6 lg:p-10 max-w-4xl mx-auto pb-28 space-y-6">
      {/* Header */}
      <section className="rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950 text-white p-5 sm:p-7 border border-indigo-400/20 shadow-[0_18px_46px_rgba(15,23,42,0.28)]">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[10.5px] font-extrabold uppercase tracking-wider">
              AI Test Series &amp; Exam Simulator
            </span>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              AI Mock Test Lab
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
              Generate timed practice tests on any chapter in 3 seconds, attempt faculty quizzes,
              and auto-build your personal Mistake Notebook.
            </p>
          </div>
          <div className="px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-200">
              Mistake Notebook
            </p>
            <p className="text-xl font-black">{mistakes.length} saved</p>
          </div>
        </div>

        {phase === "SETUP" && (
          <div className="mt-5 grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-white/10">
            {(
              [
                { id: "GENERATOR", label: "AI Test Builder" },
                { id: "FACULTY_TESTS", label: `Batch Tests (${facultyQuizzes.length})` },
                { id: "MISTAKES", label: `Mistakes (${mistakes.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`py-2.5 rounded-xl text-xs font-extrabold transition-all ${
                  tab === t.id
                    ? "bg-white text-slate-950 shadow-sm"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* PHASE 1: SETUP / FACULTY TESTS / MISTAKE NOTEBOOK */}
      {phase === "SETUP" && tab === "GENERATOR" && (
        <section className="rounded-3xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 space-y-5 shadow-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1.5">
                Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Chemistry, Physics, Calculus..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
              {enrolledSubjects.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap mt-2">
                  {enrolledSubjects.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSubject(s.name)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                        subject === s.name
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 border-transparent"
                      }`}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1.5">
                Chapter / Topic Focus
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Chemical Kinetics, Differentiation, Genetics..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1.5">
                Target Exam
              </label>
              <input
                type="text"
                value={examLevel}
                onChange={(e) => setExamLevel(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1.5">
                Difficulty
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-black/30">
                {(["Easy", "Medium", "Hard"] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDifficulty(d)}
                    className={`py-1.5 rounded-lg text-xs font-bold ${
                      difficulty === d
                        ? "bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-xs"
                        : "text-slate-500"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1.5">
                Questions
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-black/30">
                {[5, 8, 10].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setCount(n)}
                    className={`py-1.5 rounded-lg text-xs font-bold ${
                      count === n
                        ? "bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-xs"
                        : "text-slate-500"
                    }`}
                  >
                    {n} Qs
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 dark:bg-black/25 border border-slate-200/70 dark:border-white/10">
            <div>
              <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                JEE / NEET Marking (+4 / -1)
              </p>
              <p className="text-[11px] text-slate-500">
                Enable real negative marking pressure for competitive exam prep
              </p>
            </div>
            <button
              type="button"
              onClick={() => setNegativeMarking((v) => !v)}
              className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                negativeMarking ? "bg-indigo-600" : "bg-slate-300 dark:bg-white/20"
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                  negativeMarking ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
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
            onClick={handleGenerate}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-sky-600 text-white text-sm font-extrabold shadow-lg disabled:opacity-55"
          >
            {generating ? `Building Your Timed Exam... (${genSeconds}s)` : `✦ Launch ${count}-Question Mock Test →`}
          </motion.button>
          {generating && (
            <button
              type="button"
              onClick={cancelGeneration}
              className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 text-xs font-bold"
            >
              Cancel
            </button>
          )}
        </section>
      )}

      {phase === "SETUP" && tab === "FACULTY_TESTS" && (
        <section className="space-y-3">
          {facultyQuizzes.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-[#151926] border border-slate-200 dark:border-white/10 p-8 text-center space-y-2">
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                No faculty-published tests yet
              </p>
              <p className="text-xs text-slate-500">
                Switch to AI Test Builder to practice any chapter instantly.
              </p>
            </div>
          ) : (
            facultyQuizzes.map((q) => (
              <div
                key={q.id}
                className="rounded-2xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-5 flex items-center justify-between gap-4 flex-wrap shadow-xs"
              >
                <div>
                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-[10px] font-extrabold uppercase">
                    {q.subjectName}
                  </span>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-1">
                    {q.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {q.questionCount} questions
                    {q.lastScore
                      ? ` • Last score: ${q.lastScore.score}/${q.lastScore.maxScore}`
                      : " • Not attempted yet"}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!q.questions?.length}
                  onClick={() => startTestSession(q.title, q.questions, q.subjectName)}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-extrabold"
                >
                  Practice Now →
                </button>
              </div>
            ))
          )}
        </section>
      )}

      {phase === "SETUP" && tab === "MISTAKES" && (
        <section className="space-y-4">
          {mistakes.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-[#151926] border border-slate-200 dark:border-white/10 p-8 text-center space-y-2">
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                Your Mistake Notebook is spotless
              </p>
              <p className="text-xs text-slate-500">
                Any question you miss in a mock test is automatically collected here for rapid revision.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-bold text-slate-500">
                  {mistakes.length} saved mistake{mistakes.length === 1 ? "" : "s"} ready for re-testing
                </p>
                <button
                  type="button"
                  onClick={() =>
                    startTestSession(
                      "Mistake Notebook Re-Test",
                      mistakes.slice(0, 10).map((m) => ({
                        question: m.question,
                        options: m.options,
                        correctIndex: m.correctIndex,
                        explanation: m.explanation,
                        shortcut: m.shortcut,
                        topicTag: m.topic,
                      })),
                      mistakes[0]?.subject || "Revision"
                    )
                  }
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-extrabold shadow-sm"
                >
                  Re-Test Mistakes →
                </button>
              </div>

              {mistakes.map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-[10px] font-extrabold uppercase">
                      {m.subject} • {m.topic}
                    </span>
                    <button
                      type="button"
                      onClick={() => setMistakes(removeMistakeItem(m.id))}
                      className="text-[11px] font-bold text-emerald-600 hover:underline"
                    >
                      ✓ Mark Mastered
                    </button>
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{m.question}</p>
                  <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    Correct Answer: {m.options[m.correctIndex]}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {m.explanation}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      window.dispatchEvent(
                        new CustomEvent("open-guru-ai", {
                          detail: {
                            prompt: `I missed this ${m.subject} question: "${m.question}". Explain clearly why "${m.options[m.correctIndex]}" is right.`,
                          },
                        })
                      )
                    }
                    className="text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    ✦ Explain Deeper with GuruAI →
                  </button>
                </div>
              ))}
            </>
          )}
        </section>
      )}

      {/* PHASE 2: ACTIVE TIMED EXAM ROOM */}
      {phase === "ACTIVE" && questions[currentIndex] && (
        <section className="rounded-3xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 space-y-5 shadow-md">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-white/10 pb-4">
            <div>
              <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                {testTitle}
              </p>
              <p className="text-xs font-bold text-slate-500">
                Question {currentIndex + 1} of {questions.length}
              </p>
            </div>
            <div
              className={`px-3.5 py-1.5 rounded-xl font-mono text-sm font-black ${
                secondsLeft < 60
                  ? "bg-rose-100 text-rose-700 animate-pulse"
                  : "bg-slate-900 text-white dark:bg-indigo-600"
              }`}
            >
              ⏱ {formatClock(secondsLeft)}
            </div>
          </div>

          {/* Question Palette */}
          <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-1">
            {questions.map((_, idx) => {
              const isCurrent = idx === currentIndex;
              const answered = answers[idx] !== undefined;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`w-8 h-8 rounded-xl text-xs font-extrabold shrink-0 transition-all ${
                    isCurrent
                      ? "bg-indigo-600 text-white ring-2 ring-indigo-300"
                      : answered
                      ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                      : "bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="space-y-3">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-snug">
              {questions[currentIndex].question}
            </h2>

            <div className="space-y-2.5 pt-1">
              {questions[currentIndex].options.map((opt, optIdx) => {
                const picked = answers[currentIndex] === optIdx;
                return (
                  <button
                    key={optIdx}
                    type="button"
                    onClick={() =>
                      setAnswers((prev) => ({ ...prev, [currentIndex]: optIdx }))
                    }
                    className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-center gap-3 ${
                      picked
                        ? "bg-indigo-50 dark:bg-indigo-500/20 border-indigo-500 text-slate-950 dark:text-white shadow-xs"
                        : "bg-slate-50/70 dark:bg-white/[0.04] border-slate-200/80 dark:border-white/10 text-slate-800 dark:text-slate-200 hover:border-indigo-300"
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-xl text-xs font-extrabold flex items-center justify-center shrink-0 ${
                        picked
                          ? "bg-indigo-600 text-white"
                          : "bg-white dark:bg-white/10 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {String.fromCharCode(65 + optIdx)}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold">{opt}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-white/10">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-bold disabled:opacity-40"
            >
              ← Prev
            </button>

            {currentIndex < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-extrabold"
              >
                Next Question →
              </button>
            ) : (
              <button
                type="button"
                onClick={finishExam}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-md"
              >
                Submit &amp; Grade Test ✓
              </button>
            )}
          </div>
        </section>
      )}

      {/* PHASE 3: INSTANT SCORECARD & EXPLANATIONS */}
      {phase === "RESULTS" && (
        <section className="space-y-5">
          <div className="rounded-3xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-6 shadow-md space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-600">
                  Test Complete
                </span>
                <h2 className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">
                  Score: {obtainedMarks} / {totalMarks}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {wrongCount > 0
                    ? `${wrongCount} missed question${wrongCount === 1 ? "" : "s"} automatically added to your Mistake Notebook.`
                    : "Flawless accuracy! Zero mistakes logged."}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPhase("SETUP")}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-extrabold"
                >
                  New Mock Test
                </button>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2.5 text-center">
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15">
                <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">Correct</p>
                <p className="text-lg font-black text-emerald-800 dark:text-emerald-200">{correctCount}</p>
              </div>
              <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-500/15">
                <p className="text-[10px] font-bold text-rose-700 dark:text-rose-300">Wrong</p>
                <p className="text-lg font-black text-rose-800 dark:text-rose-200">{wrongCount}</p>
              </div>
              <div className="p-3 rounded-2xl bg-slate-100 dark:bg-white/10">
                <p className="text-[10px] font-bold text-slate-500">Skipped</p>
                <p className="text-lg font-black text-slate-800 dark:text-white">{skippedCount}</p>
              </div>
              <div className="p-3 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15">
                <p className="text-[10px] font-bold text-indigo-700 dark:text-indigo-300">Accuracy</p>
                <p className="text-lg font-black text-indigo-800 dark:text-indigo-200">{accuracyPct}%</p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {questions.map((q, idx) => {
              const picked = answers[idx];
              const isRight = picked === q.correctIndex;
              return (
                <div
                  key={idx}
                  className="rounded-2xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-400">Q{idx + 1}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                        picked === undefined
                          ? "bg-slate-100 text-slate-600"
                          : isRight
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      {picked === undefined ? "Skipped" : isRight ? "Correct" : "Needs Review"}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{q.question}</p>
                  <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    ✓ Correct: {q.options[q.correctIndex]}
                  </p>
                  {picked !== undefined && !isRight && (
                    <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                      ✕ Your Pick: {q.options[picked]}
                    </p>
                  )}
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {q.explanation}
                  </p>
                  {q.shortcut && (
                    <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                      ⚡ Shortcut: {q.shortcut}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
