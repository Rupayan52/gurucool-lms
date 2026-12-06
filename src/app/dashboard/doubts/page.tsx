"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";

interface EnrolledCohort {
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
}

export default function StudentDoubtClearingHub() {
  const [cohorts, setCohorts] = useState<EnrolledCohort[]>([]);
  const [doubts, setDoubts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedCohortKey, setSelectedCohortKey] = useState<string>("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"ALL" | "OPEN" | "RESOLVED">("ALL");
  const [followUpMap, setFollowUpMap] = useState<Record<string, string>>({});
  const [mobileComposeOpen, setMobileComposeOpen] = useState(false);

  useEffect(() => {
    fetchDoubtsData();
  }, []);

  const fetchDoubtsData = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/doubts?role=student");
      if (res.ok) {
        const data = await res.json();
        const cohortList: EnrolledCohort[] = data.enrolledCohorts || [];
        setCohorts(cohortList);
        setDoubts(data.doubts || []);
        if (cohortList.length > 0 && !selectedCohortKey) {
          setSelectedCohortKey(`${cohortList[0].subjectId}:::${cohortList[0].teacherId}`);
        }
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

  const activeCohortObj =
    cohorts.find((c) => `${c.subjectId}:::${c.teacherId}` === selectedCohortKey) || null;

  const handleSubmitDoubt = async () => {
    if (!activeCohortObj || !title.trim() || !description.trim()) return;
    setSubmitting(true);

    let studentFileUrl = null;
    let studentFileName = null;
    let studentFileType = null;
    if (attachment) {
      studentFileUrl = await fileToBase64(attachment);
      studentFileName = attachment.name;
      studentFileType = attachment.type;
    }

    const res = await fetch("/api/doubts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "CREATE_DOUBT",
        subjectId: activeCohortObj.subjectId,
        teacherId: activeCohortObj.teacherId,
        title,
        description,
        studentFileUrl,
        studentFileName,
        studentFileType,
      }),
    });

    if (res.ok) {
      setTitle("");
      setDescription("");
      setAttachment(null);
      setMobileComposeOpen(false);
      await fetchDoubtsData();
    }
    setSubmitting(false);
  };

  const handleReopenDoubt = async (doubtId: string) => {
    const followUpText = followUpMap[doubtId] || "";
    const res = await fetch("/api/doubts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "REOPEN_DOUBT", doubtId, followUpText }),
    });
    if (res.ok) {
      setFollowUpMap((prev) => ({ ...prev, [doubtId]: "" }));
      await fetchDoubtsData();
    }
  };

  const openCount = doubts.filter((d) => d.status === "OPEN").length;
  const resolvedCount = doubts.filter((d) => d.status === "RESOLVED").length;
  const filteredDoubts = doubts.filter((d) =>
    statusFilter === "ALL" ? true : d.status === statusFilter
  );

  if (loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-10 max-w-6xl mx-auto space-y-4">
        <div className="h-10 w-56 rounded-2xl gc-skeleton" />
        <div className="h-24 w-full rounded-3xl gc-skeleton" />
        <div className="h-52 w-full rounded-3xl gc-skeleton" />
      </div>
    );
  }

  const composeFormContent = (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            Ask Your Faculty
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Routed straight to your assigned subject mentor
          </p>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold">
          Direct Sync
        </span>
      </div>

      {cohorts.length === 0 ? (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs space-y-3">
          <p className="font-bold">Enroll in a subject first to message your faculty.</p>
          <Link
            href="/dashboard/catalog"
            className="inline-block px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold text-xs"
          >
            Explore Subjects →
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block mb-1.5">
                Subject
              </label>
              <select
                value={selectedCohortKey}
                onChange={(e) => setSelectedCohortKey(e.target.value)}
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2.5 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              >
                {cohorts.map((c, idx) => (
                  <option key={idx} value={`${c.subjectId}:::${c.teacherId}`}>
                    {c.subjectName} (Prof. {c.teacherName})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block mb-1.5">
                Assigned Mentor
              </label>
              <div className="w-full rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/20 px-3 py-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                <span className="truncate">
                  {activeCohortObj ? `Prof. ${activeCohortObj.teacherName}` : "Select subject"}
                </span>
              </div>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block mb-1.5">
              Topic or Question Summary
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Doubt in Nernst equation log base conversion"
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block mb-1.5">
              Where are you stuck?
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              placeholder="Explain the step or question you want clarified..."
              className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 resize-none"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block mb-1.5">
              Attach Photo / PDF (Optional)
            </label>
            <input
              type="file"
              onChange={(e) => setAttachment(e.target.files?.[0] || null)}
              className="w-full text-xs text-slate-500 dark:text-slate-400 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-indigo-50 dark:file:bg-indigo-500/20 file:text-indigo-700 dark:file:text-indigo-300"
            />
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={handleSubmitDoubt}
            disabled={submitting || !title.trim() || !description.trim()}
            className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white font-extrabold text-xs sm:text-sm shadow-md shadow-indigo-600/20 transition-colors"
          >
            {submitting ? "Sending to Faculty..." : "Send Doubt to Faculty →"}
          </motion.button>
        </>
      )}
    </div>
  );

  return (
    <div className="relative min-h-full">
      {/* Soft Atmospheric Wash */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 h-52 bg-gradient-to-b from-emerald-100/50 via-indigo-50/35 to-transparent dark:from-emerald-950/30 dark:via-indigo-950/20 dark:to-transparent" />

      <div className="relative z-10 p-4 sm:p-6 lg:p-10 max-w-6xl mx-auto pb-28 space-y-5">
        {/* HEADER */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              AI + Faculty Resolution
            </span>
            <h1 className="text-xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-0.5">
              Doubt Clearing Desk
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-extrabold">
              {openCount} Open
            </span>
            <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold">
              {resolvedCount} Solved
            </span>
          </div>
        </div>

        {/* INSTANT AI BRIDGE BANNER + MOBILE COMPOSE TRIGGER */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={() => window.dispatchEvent(new CustomEvent("open-guru-ai"))}
            className="text-left p-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/20 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3z" />
                </svg>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold leading-tight">Want an instant answer?</p>
                <p className="text-[11px] text-indigo-100 truncate mt-0.5">
                  Chat with GuruAI Mentor in seconds
                </p>
              </div>
            </div>
            <span className="text-xs font-extrabold bg-white/15 px-3 py-1.5 rounded-xl shrink-0">
              Open →
            </span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={() => setMobileComposeOpen((v) => !v)}
            className="lg:hidden text-left p-4 rounded-2xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 shadow-xs flex items-center justify-between gap-3"
          >
            <div>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white leading-tight">
                Ask Your Subject Teacher
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Upload a photo or question for personal review
              </p>
            </div>
            <span className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-extrabold shrink-0">
              {mobileComposeOpen ? "Close" : "+ Ask"}
            </span>
          </motion.button>
        </div>

        {/* MOBILE COLLAPSIBLE COMPOSE CARD */}
        <AnimatePresence>
          {mobileComposeOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="lg:hidden overflow-hidden"
            >
              <div className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 shadow-md">
                {composeFormContent}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* MAIN GRID: DESKTOP COMPOSE (5 COLS) + DOUBT TICKET FEED (7 COLS) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="hidden lg:block lg:col-span-5 rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-6 shadow-[0_6px_24px_rgba(15,23,42,0.04)] sticky top-6">
            {composeFormContent}
          </div>

          <div className="lg:col-span-7 space-y-4">
            {/* Clean Filter Bar */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                My Faculty Doubts ({filteredDoubts.length})
              </h2>

              <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-white/10">
                {(["ALL", "OPEN", "RESOLVED"] as const).map((st) => {
                  const active = statusFilter === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all ${
                        active
                          ? "bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-xs"
                          : "text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {st === "ALL" ? "All" : st === "OPEN" ? "Open" : "Solved"}
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredDoubts.length === 0 ? (
              <div className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-10 text-center space-y-2">
                <p className="text-sm font-extrabold text-slate-800 dark:text-white">
                  No doubts in this filter
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tap <strong>+ Ask</strong> above to send a question to your teacher or chat with GuruAI.
                </p>
              </div>
            ) : (
              filteredDoubts.map((d) => (
                <div
                  key={d.id}
                  className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 shadow-[0_6px_24px_rgba(15,23,42,0.04)] space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-3 flex-wrap pb-3 border-b border-slate-100 dark:border-white/10">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-[10px] font-extrabold uppercase">
                          {d.subjectName}
                        </span>
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Prof. {d.teacherName}
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                        {d.title}
                      </h3>
                    </div>

                    {d.status === "RESOLVED" ? (
                      <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold shrink-0">
                        ✓ Solved
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-extrabold shrink-0">
                        Pending Reply
                      </span>
                    )}
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                    {d.description}
                  </p>

                  {d.studentFileUrl && (
                    <div>
                      {d.studentFileType?.startsWith("image/") ? (
                        <img
                          src={d.studentFileUrl}
                          alt="Your attachment"
                          className="max-h-56 rounded-2xl border border-slate-200 dark:border-white/10"
                        />
                      ) : (
                        <a
                          href={d.studentFileUrl}
                          download={d.studentFileName || "attachment"}
                          className="inline-flex items-center gap-2 text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/15 px-3.5 py-2 rounded-xl"
                        >
                          Your Attachment: {d.studentFileName || "Download"} ↗
                        </a>
                      )}
                    </div>
                  )}

                  {d.status === "RESOLVED" && d.teacherAnswer && (
                    <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/20 space-y-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                          Faculty Answer • Prof. {d.teacherName}
                        </span>
                        {d.resolvedAt && (
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">
                            {new Date(d.resolvedAt).toLocaleString()}
                          </span>
                        )}
                      </div>

                      <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
                        {d.teacherAnswer}
                      </p>

                      {d.teacherFileUrl && (
                        <div>
                          {d.teacherFileType?.startsWith("image/") ? (
                            <img
                              src={d.teacherFileUrl}
                              alt="Faculty solution"
                              className="max-h-56 rounded-2xl border border-emerald-200 dark:border-emerald-500/20"
                            />
                          ) : (
                            <a
                              href={d.teacherFileUrl}
                              download={d.teacherFileName || "solution"}
                              className="inline-flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/20 px-4 py-2 rounded-xl"
                            >
                              Download Solution ({d.teacherFileName || "File"}) ↗
                            </a>
                          )}
                        </div>
                      )}

                      {d.meetingLink && (
                        <a
                          href={d.meetingLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-sm"
                        >
                          Join 1-on-1 Video Breakdown →
                        </a>
                      )}

                      <div className="pt-3 border-t border-emerald-200/70 dark:border-white/10 flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={followUpMap[d.id] || ""}
                          onChange={(e) =>
                            setFollowUpMap((prev) => ({ ...prev, [d.id]: e.target.value }))
                          }
                          placeholder="Still unsure? Add a follow-up to reopen..."
                          className="flex-1 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                        />
                        <button
                          type="button"
                          onClick={() => handleReopenDoubt(d.id)}
                          className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-bold shrink-0"
                        >
                          Reopen Doubt
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
