"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

interface DraftQuestion {
  questionText: string;
  options: string[];
  correctIndex: number;
  points: number;
}

export default function TeacherQuizBuilderPage() {
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const [modules, setModules] = useState<{ id: string; title: string; subjectId: string }[]>([]);
  const [recentQuizzes, setRecentQuizzes] = useState<any[]>([]);

  const [subjectId, setSubjectId] = useState("");
  const [moduleId, setModuleId] = useState("");
  const [topic, setTopic] = useState("");
  const [sourceNotes, setSourceNotes] = useState("");
  const [difficulty, setDifficulty] = useState<"Easy" | "Medium" | "Hard">("Medium");
  const [count, setCount] = useState(5);

  const [generating, setGenerating] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publishedBanner, setPublishedBanner] = useState<string | null>(null);

  const [draftTitle, setDraftTitle] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [questions, setQuestions] = useState<DraftQuestion[]>([]);

  const loadMeta = () => {
    fetch("/api/teacher/ai-quiz-builder")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setSubjects(d.subjects || []);
        setModules(d.modules || []);
        setRecentQuizzes(d.recentQuizzes || []);
        if (!subjectId && d.subjects?.[0]?.id) {
          setSubjectId(d.subjects[0].id);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadMeta();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedSubjectName =
    subjects.find((s) => s.id === subjectId)?.name || "Subject";
  const filteredModules = modules.filter((m) => m.subjectId === subjectId);

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    setPublishedBanner(null);
    try {
      const res = await fetch("/api/teacher/ai-quiz-builder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "GENERATE",
          subjectId,
          moduleId: moduleId || undefined,
          subjectName: selectedSubjectName,
          topic: topic.trim() || "Key Chapter Concepts",
          sourceNotes,
          difficulty,
          count,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not generate quiz.");
      } else {
        setDraftTitle(data.draft.title);
        setDraftDescription(data.draft.description);
        setQuestions(data.draft.questions);
      }
    } catch {
      setError("Network error while generating quiz.");
    } finally {
      setGenerating(false);
    }
  };

  const handlePublish = async () => {
    if (!subjectId || !draftTitle.trim() || questions.length === 0) return;
    setPublishing(true);
    setError(null);
    try {
      const res = await fetch("/api/teacher/ai-quiz-builder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "PUBLISH",
          subjectId,
          moduleId: moduleId || null,
          title: draftTitle,
          description: draftDescription,
          questions,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Publish failed.");
      } else {
        setPublishedBanner(
          `Published "${draftTitle}" (${data.questionCount} questions) live to ${selectedSubjectName}!`
        );
        setQuestions([]);
        setDraftTitle("");
        setTopic("");
        loadMeta();
      }
    } catch {
      setError("Network error while publishing.");
    } finally {
      setPublishing(false);
    }
  };

  const updateQuestion = (idx: number, patch: Partial<DraftQuestion>) => {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };

  return (
    <div className="min-h-full p-4 sm:p-6 lg:p-10 max-w-4xl mx-auto pb-28 space-y-6">
      <section className="rounded-3xl bg-gradient-to-br from-slate-950 via-rose-950/80 to-indigo-950 text-white p-6 sm:p-7 border border-rose-400/25 shadow-xl space-y-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-400/30 text-rose-200 text-[10.5px] font-extrabold uppercase tracking-wider">
          Faculty AI Super-Tool • Neon Live Publish
        </span>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
          1-Click AI Quiz &amp; Paper Builder
        </h1>
        <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
          Enter any chapter or paste lecture notes—GuruAI drafts verified MCQs you can tweak and
          publish straight to your students&apos; Mock Lab &amp; Curriculum.
        </p>
      </section>

      {publishedBanner && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-between gap-3 flex-wrap">
          <p className="text-xs sm:text-sm font-extrabold text-emerald-800 dark:text-emerald-200">
            ✓ {publishedBanner}
          </p>
          <Link
            href="/teacher/curriculum"
            className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300 underline"
          >
            View in Syllabus →
          </Link>
        </div>
      )}

      {/* Generator Form */}
      <section className="rounded-3xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1.5">
              Target Subject Batch
            </label>
            <select
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setModuleId("");
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-sm font-bold text-slate-900 dark:text-white"
            >
              {subjects.length === 0 && <option value="">No registered subjects</option>}
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1.5">
              Attach to Module (Optional)
            </label>
            <select
              value={moduleId}
              onChange={(e) => setModuleId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-sm font-bold text-slate-900 dark:text-white"
            >
              <option value="">Standalone Subject Quiz</option>
              {filteredModules.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-1">
            <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1.5">
              Chapter / Topic
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Chemical Kinetics"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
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

        <div>
          <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1.5">
            Optional Lecture Notes / Source Paragraph
          </label>
          <textarea
            rows={3}
            value={sourceNotes}
            onChange={(e) => setSourceNotes(e.target.value)}
            placeholder="Paste lecture points or textbook text if you want questions strictly from your class..."
            className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-xs sm:text-sm text-slate-900 dark:text-white"
          />
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-xs font-bold text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={generating || !subjectId}
          onClick={handleGenerate}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-rose-600 via-fuchsia-600 to-indigo-600 text-white text-xs sm:text-sm font-extrabold shadow-lg disabled:opacity-50"
        >
          {generating ? "Drafting MCQs with Faculty AI..." : `✦ Generate ${count} Verified MCQs →`}
        </button>
      </section>

      {/* Editable Draft Preview + 1-Click Publish */}
      {questions.length > 0 && (
        <section className="rounded-3xl bg-white dark:bg-[#151926] border border-indigo-300/70 dark:border-indigo-500/30 p-5 sm:p-6 space-y-5 shadow-md">
          <div className="flex items-center justify-between gap-3 flex-wrap border-b border-slate-100 dark:border-white/10 pb-4">
            <div className="flex-1 min-w-[220px] space-y-2">
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="w-full text-lg font-black bg-transparent text-slate-900 dark:text-white focus:outline-none border-b border-dashed border-slate-300 pb-1"
              />
              <input
                type="text"
                value={draftDescription}
                onChange={(e) => setDraftDescription(e.target.value)}
                className="w-full text-xs text-slate-500 bg-transparent focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={publishing}
              onClick={handlePublish}
              className="px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-md shrink-0 disabled:opacity-50"
            >
              {publishing ? "Publishing to Neon..." : `Publish Live to ${selectedSubjectName} ✓`}
            </button>
          </div>

          <div className="space-y-4">
            {questions.map((q, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-slate-50 dark:bg-black/25 border border-slate-200/80 dark:border-white/10 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">
                    Question {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-[11px] font-bold text-rose-500 hover:underline"
                  >
                    Remove
                  </button>
                </div>

                <textarea
                  rows={2}
                  value={q.questionText}
                  onChange={(e) => updateQuestion(idx, { questionText: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-white dark:bg-[#151926] border border-slate-200 dark:border-white/10 text-xs sm:text-sm font-bold text-slate-900 dark:text-white"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt, optIdx) => (
                    <div
                      key={optIdx}
                      className={`flex items-center gap-2 p-2 rounded-xl border ${
                        q.correctIndex === optIdx
                          ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400"
                          : "bg-white dark:bg-[#151926] border-slate-200 dark:border-white/10"
                      }`}
                    >
                      <input
                        type="radio"
                        name={`correct-${idx}`}
                        checked={q.correctIndex === optIdx}
                        onChange={() => updateQuestion(idx, { correctIndex: optIdx })}
                        className="accent-emerald-600"
                      />
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          const nextOpts = [...q.options];
                          nextOpts[optIdx] = e.target.value;
                          updateQuestion(idx, { options: nextOpts });
                        }}
                        className="flex-1 bg-transparent text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recently Published Quizzes */}
      {recentQuizzes.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
            Recently Published Quizzes
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {recentQuizzes.map((q) => (
              <div
                key={q.id}
                className="rounded-2xl bg-white dark:bg-[#151926] border border-slate-200/80 dark:border-white/10 p-4 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <span className="text-[10px] font-extrabold uppercase text-indigo-600 dark:text-indigo-400">
                    {q.subjectName}
                  </span>
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                    {q.title}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {q.questionCount} Qs • {q.attemptCount} student attempts
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
