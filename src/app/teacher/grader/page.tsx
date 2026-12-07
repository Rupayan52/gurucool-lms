"use client";

import React, { useEffect, useState } from "react";

interface SubmissionItem {
  id: string;
  assignmentTitle: string;
  instructions: string;
  maxMarks: number;
  subjectName: string;
  studentName: string;
  studentEmail: string;
  responseText: string;
  fileUrl?: string | null;
  fileName?: string | null;
  awardedMarks?: number | null;
  teacherFeedback: string;
  status: string;
  submittedAt: string;
}

export default function TeacherAiGraderPage() {
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"PENDING" | "GRADED" | "ALL">("PENDING");
  const [activeId, setActiveId] = useState<string | null>(null);

  const [marksInput, setMarksInput] = useState<number>(0);
  const [feedbackInput, setFeedbackInput] = useState("");
  const [aiInsights, setAiInsights] = useState<{
    strengths: string[];
    improvements: string[];
  } | null>(null);
  const [gradingAi, setGradingAi] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const fetchQueue = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/teacher/ai-grader");
      if (res.ok) {
        const d = await res.json();
        const list: SubmissionItem[] = d.submissions || [];
        setSubmissions(list);
        if (!activeId && list.length > 0) {
          selectSubmission(list[0]);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQueue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectSubmission = (sub: SubmissionItem) => {
    setActiveId(sub.id);
    setMarksInput(sub.awardedMarks ?? Math.round(sub.maxMarks * 0.8));
    setFeedbackInput(sub.teacherFeedback || "");
    setAiInsights(null);
    setStatusMsg(null);
  };

  const filtered = submissions.filter((s) => {
    if (filter === "PENDING") return s.status !== "GRADED";
    if (filter === "GRADED") return s.status === "GRADED";
    return true;
  });

  const activeSub = submissions.find((s) => s.id === activeId) || filtered[0] || null;

  const runAiPreGrade = async () => {
    if (!activeSub) return;
    setGradingAi(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/teacher/ai-grader", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "AI_PREGRADE", submissionId: activeSub.id }),
      });
      const data = await res.json();
      if (res.ok && data.evaluation) {
        setMarksInput(data.evaluation.suggestedMarks);
        setFeedbackInput(data.evaluation.feedbackDraft);
        setAiInsights({
          strengths: data.evaluation.strengths || [],
          improvements: data.evaluation.improvements || [],
        });
      }
    } finally {
      setGradingAi(false);
    }
  };

  const handleSaveGrade = async () => {
    if (!activeSub) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/teacher/ai-grader", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SAVE_GRADE",
          submissionId: activeSub.id,
          awardedMarks: marksInput,
          teacherFeedback: feedbackInput,
        }),
      });
      if (res.ok) {
        setStatusMsg(`Saved ${marksInput}/${activeSub.maxMarks} for ${activeSub.studentName}!`);
        await fetchQueue();
      }
    } finally {
      setSaving(false);
    }
  };

  const pendingCount = submissions.filter((s) => s.status !== "GRADED").length;

  return (
    <div className="min-h-full p-4 sm:p-6 lg:p-10 max-w-5xl mx-auto pb-28 space-y-6">
      <section className="rounded-3xl bg-slate-950 text-white p-6 sm:p-7 border border-indigo-400/20 shadow-xl flex items-start justify-between gap-4 flex-wrap">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[10.5px] font-extrabold uppercase tracking-wider">
            AI Assignment Grader
          </span>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Grade Coursework in Half the Time
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
            Let Faculty AI pre-evaluate submissions against your rubric, draft personalized
            feedback, and publish final marks with one click.
          </p>
        </div>
        <div className="px-4 py-2.5 rounded-2xl bg-white/10 text-right">
          <p className="text-[10px] font-bold uppercase text-amber-300">Pending Review</p>
          <p className="text-2xl font-black">{pendingCount}</p>
        </div>
      </section>

      <div className="flex items-center gap-2">
        {(
          [
            { id: "PENDING", label: `Pending (${pendingCount})` },
            { id: "GRADED", label: `Graded (${submissions.length - pendingCount})` },
            { id: "ALL", label: `All (${submissions.length})` },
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
            {filter === "PENDING" ? "All caught up—zero pending submissions!" : "No submissions here yet."}
          </h2>
          <p className="text-xs text-slate-500">
            Student uploads from your assignments will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Queue List */}
          <div className="lg:col-span-5 space-y-2.5">
            {filtered.map((sub) => {
              const selected = activeSub?.id === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => selectSubmission(sub)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all ${
                    selected
                      ? "bg-indigo-50 dark:bg-indigo-500/15 border-indigo-500 shadow-xs"
                      : "bg-white dark:bg-[#151926] border-slate-200/90 dark:border-white/10"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase text-indigo-600 dark:text-indigo-400">
                      {sub.subjectName}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                        sub.status === "GRADED"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {sub.status === "GRADED"
                        ? `${sub.awardedMarks}/${sub.maxMarks}`
                        : "Pending"}
                    </span>
                  </div>
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white mt-1 truncate">
                    {sub.studentName}
                  </p>
                  <p className="text-xs text-slate-500 truncate">{sub.assignmentTitle}</p>
                </button>
              );
            })}
          </div>

          {/* Grader Workspace */}
          {activeSub && (
            <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 space-y-5 shadow-sm">
              <div className="flex items-start justify-between gap-3 flex-wrap border-b border-slate-100 dark:border-white/10 pb-4">
                <div>
                  <span className="text-[10.5px] font-extrabold uppercase text-indigo-600 dark:text-indigo-400">
                    {activeSub.subjectName} • {activeSub.assignmentTitle}
                  </span>
                  <h2 className="text-lg font-black text-slate-900 dark:text-white">
                    {activeSub.studentName}
                  </h2>
                  <p className="text-xs text-slate-500">{activeSub.studentEmail}</p>
                </div>
                <button
                  type="button"
                  disabled={gradingAi}
                  onClick={runAiPreGrade}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-extrabold shadow-md disabled:opacity-50"
                >
                  {gradingAi ? "Evaluating..." : "✦ AI Pre-Grade"}
                </button>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-extrabold uppercase text-slate-400">
                  Assignment Prompt
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-black/25 p-3 rounded-xl">
                  {activeSub.instructions}
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-extrabold uppercase text-slate-400">
                  Student Response
                </p>
                <div className="text-xs sm:text-sm text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-black/30 p-4 rounded-2xl whitespace-pre-wrap leading-relaxed">
                  {activeSub.responseText || "No written text provided."}
                </div>
                {activeSub.fileUrl && (
                  <a
                    href={activeSub.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-600 hover:underline"
                  >
                    📎 Open Attached File ({activeSub.fileName || "Submission"})
                  </a>
                )}
              </div>

              {aiInsights && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25">
                    <p className="text-[10px] font-extrabold uppercase text-emerald-700 dark:text-emerald-300">
                      AI Detected Strengths
                    </p>
                    <ul className="mt-1 space-y-1 text-xs text-emerald-950 dark:text-emerald-100">
                      {aiInsights.strengths.map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/25">
                    <p className="text-[10px] font-extrabold uppercase text-amber-700 dark:text-amber-300">
                      Suggested Improvements
                    </p>
                    <ul className="mt-1 space-y-1 text-xs text-amber-950 dark:text-amber-100">
                      {aiInsights.improvements.map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-white/10">
                <div>
                  <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1">
                    Marks (/{activeSub.maxMarks})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={activeSub.maxMarks}
                    value={marksInput}
                    onChange={(e) => setMarksInput(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-base font-black text-slate-900 dark:text-white"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1">
                    Professor Feedback
                  </label>
                  <textarea
                    rows={3}
                    value={feedbackInput}
                    onChange={(e) => setFeedbackInput(e.target.value)}
                    placeholder="Write encouraging, actionable feedback..."
                    className="w-full p-3 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-xs sm:text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {statusMsg && (
                <p className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                  ✓ {statusMsg}
                </p>
              )}

              <button
                type="button"
                disabled={saving}
                onClick={handleSaveGrade}
                className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-extrabold shadow-md disabled:opacity-50"
              >
                {saving ? "Saving Grade..." : "Approve & Publish Grade ✓"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
