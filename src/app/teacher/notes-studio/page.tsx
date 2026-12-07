"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

export default function TeacherNotesStudioPage() {
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const [modules, setModules] = useState<
    { id: string; subjectId: string; title: string; topicCount: number }[]
  >([]);

  const [subjectId, setSubjectId] = useState("");
  const [moduleId, setModuleId] = useState("");
  const [chapterTitle, setChapterTitle] = useState("");
  const [targetLevel, setTargetLevel] = useState("Class 11–12 / B.Tech / Competitive");
  const [keyPoints, setKeyPoints] = useState("");

  const [generating, setGenerating] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [draftModuleTitle, setDraftModuleTitle] = useState("");
  const [draftTopicTitle, setDraftTopicTitle] = useState("");
  const [draftBody, setDraftBody] = useState("");

  const loadMeta = () => {
    fetch("/api/teacher/ai-notes-studio")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setSubjects(d.subjects || []);
        setModules(d.modules || []);
        if (!subjectId && d.subjects?.[0]?.id) setSubjectId(d.subjects[0].id);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadMeta();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedSubjectName = subjects.find((s) => s.id === subjectId)?.name || "Subject";
  const subjectModules = modules.filter((m) => m.subjectId === subjectId);

  const handleGenerate = async () => {
    if (!chapterTitle.trim()) {
      setError("Enter a chapter or lecture title first.");
      return;
    }
    setGenerating(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/teacher/ai-notes-studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "GENERATE",
          subjectId,
          subjectName: selectedSubjectName,
          chapterTitle,
          targetLevel,
          keyPoints,
        }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Could not draft notes.");
      else {
        setDraftModuleTitle(data.draft.moduleTitle);
        setDraftTopicTitle(data.draft.topicTitle);
        setDraftBody(data.draft.bodyText);
      }
    } catch {
      setError("Network error while drafting notes.");
    } finally {
      setGenerating(false);
    }
  };

  const handlePublish = async () => {
    if (!subjectId || !draftTopicTitle.trim() || !draftBody.trim()) return;
    setPublishing(true);
    setError(null);
    try {
      const res = await fetch("/api/teacher/ai-notes-studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "PUBLISH",
          subjectId,
          moduleId: moduleId || undefined,
          newModuleTitle: draftModuleTitle || chapterTitle,
          topicTitle: draftTopicTitle,
          bodyText: draftBody,
        }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Publish failed.");
      else {
        setSuccessMsg(
          `Published "${draftTopicTitle}" straight into ${selectedSubjectName} syllabus!`
        );
        loadMeta();
      }
    } catch {
      setError("Network error while publishing notes.");
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="min-h-full p-4 sm:p-6 lg:p-10 max-w-4xl mx-auto pb-28 space-y-6">
      <section className="rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950 text-white p-6 sm:p-7 border border-indigo-400/25 shadow-xl space-y-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/20 border border-sky-400/30 text-sky-200 text-[10.5px] font-extrabold uppercase tracking-wider">
          AI Lecture Notes Studio
        </span>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
          Author &amp; Publish Syllabus Notes in 10 Seconds
        </h1>
        <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
          Generate crisp chapter notes complete with formulas, worked examples, and exam traps—then
          publish directly into your students&apos; Curriculum &amp; Formula Vault.
        </p>
      </section>

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-between gap-2 flex-wrap">
          <p className="text-xs sm:text-sm font-extrabold text-emerald-800 dark:text-emerald-200">
            ✓ {successMsg}
          </p>
          <Link href="/teacher/curriculum" className="text-xs font-extrabold underline text-emerald-700 dark:text-emerald-300">
            Open Syllabus →
          </Link>
        </div>
      )}

      <section className="rounded-3xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1.5">
              Subject
            </label>
            <select
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setModuleId("");
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-sm font-bold text-slate-900 dark:text-white"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1.5">
              Target Module
            </label>
            <select
              value={moduleId}
              onChange={(e) => setModuleId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-sm font-bold text-slate-900 dark:text-white"
            >
              <option value="">+ Auto-Create New Curriculum Module</option>
              {subjectModules.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} ({m.topicCount} topics)
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1.5">
              Chapter / Lecture Topic
            </label>
            <input
              type="text"
              value={chapterTitle}
              onChange={(e) => setChapterTitle(e.target.value)}
              placeholder="e.g., First-Order Reaction Kinetics & Half-Life"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1.5">
              Class / Level
            </label>
            <input
              type="text"
              value={targetLevel}
              onChange={(e) => setTargetLevel(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1.5">
            Specific Sub-Topics or Emphasis (Optional)
          </label>
          <input
            type="text"
            value={keyPoints}
            onChange={(e) => setKeyPoints(e.target.value)}
            placeholder="e.g., Include Arrhenius equation graph & 1 numerical example"
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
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
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-sky-600 text-white text-xs sm:text-sm font-extrabold shadow-lg disabled:opacity-50"
        >
          {generating ? "Writing Structured Lecture Notes..." : "✦ Draft Complete Lecture Notes →"}
        </button>
      </section>

      {draftBody && (
        <section className="rounded-3xl bg-white dark:bg-[#151926] border border-indigo-300/70 dark:border-indigo-500/30 p-5 sm:p-6 space-y-4 shadow-md">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex-1 min-w-[220px] space-y-2">
              <input
                type="text"
                value={draftTopicTitle}
                onChange={(e) => setDraftTopicTitle(e.target.value)}
                className="w-full text-lg font-black bg-transparent text-slate-900 dark:text-white border-b border-dashed border-slate-300 pb-1 focus:outline-none"
              />
              {!moduleId && (
                <input
                  type="text"
                  value={draftModuleTitle}
                  onChange={(e) => setDraftModuleTitle(e.target.value)}
                  placeholder="New module name"
                  className="w-full text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-transparent focus:outline-none"
                />
              )}
            </div>
            <button
              type="button"
              disabled={publishing}
              onClick={handlePublish}
              className="px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-md shrink-0 disabled:opacity-50"
            >
              {publishing ? "Publishing..." : "Publish to Syllabus ✓"}
            </button>
          </div>

          <textarea
            rows={16}
            value={draftBody}
            onChange={(e) => setDraftBody(e.target.value)}
            className="w-full p-4 rounded-2xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 font-mono text-xs sm:text-sm text-slate-800 dark:text-slate-100 leading-relaxed"
          />
        </section>
      )}
    </div>
  );
}
