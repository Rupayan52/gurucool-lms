"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";

export default function StudentLearningPlayerCenter() {
  const [cohorts, setCohorts] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [queueModules, setQueueModules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("ALL");
  const [activeSession, setActiveSession] = useState<any | null>(null);
  const [activeTopic, setActiveTopic] = useState<any | null>(null);
  const [queueTab, setQueueTab] = useState<"SESSIONS" | "MATERIALS">("SESSIONS");

  useEffect(() => {
    fetchPlayerState();
    const interval = setInterval(fetchPlayerState, 6000);
    return () => clearInterval(interval);
  }, []);

  const fetchPlayerState = async () => {
    try {
      const res = await fetch("/api/live-classes?role=student");
      if (res.ok) {
        const data = await res.json();
        const sessionList = data.sessions || [];
        setCohorts(data.enrolledCohorts || []);
        setSessions(sessionList);
        setQueueModules(data.learningQueueModules || []);

        const teacherPinnedLive = sessionList.find(
          (s: any) => s.isPinned && s.status === "LIVE"
        );
        const anyLive = sessionList.find((s: any) => s.status === "LIVE");
        const teacherPinnedAny = sessionList.find((s: any) => s.isPinned);
        const nextScheduled = sessionList.find((s: any) => s.status === "SCHEDULED");

        const intendedDefault =
          teacherPinnedLive ||
          anyLive ||
          teacherPinnedAny ||
          nextScheduled ||
          sessionList[0] ||
          null;

        setActiveSession((prev: any) => {
          if (!prev) return intendedDefault;
          const updated = sessionList.find((s: any) => s.id === prev.id);
          return updated || intendedDefault;
        });
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleJoinBroadcast = async (sessionToJoin?: any) => {
    const target =
      sessionToJoin ||
      activeSession ||
      sessions.find((s) => s.status === "LIVE") ||
      sessions.find((s) => s.status === "SCHEDULED");

    if (!target) {
      alert("No active or scheduled class selected.");
      return;
    }

    if (target.isRoomLocked) {
      alert(
        `Prof. ${target.teacherName} has locked the room doors until class begins. Please wait for faculty to unlock.`
      );
      return;
    }

    const launchUrl =
      target.status === "COMPLETED" && target.vodUrl ? target.vodUrl : target.streamUrl;

    if (launchUrl) {
      window.open(launchUrl, "_blank", "noopener,noreferrer");
    }

    await fetch("/api/live-classes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "JOIN_SESSION", sessionId: target.id }),
    });
    await fetchPlayerState();
  };

  if (loading) {
    return (
      <div className="p-4 sm:p-6 lg:p-10 max-w-6xl mx-auto space-y-4">
        <div className="h-10 w-56 rounded-2xl gc-skeleton" />
        <div className="h-72 sm:h-96 w-full rounded-[28px] gc-skeleton" />
        <div className="flex gap-3 overflow-hidden">
          <div className="h-28 w-64 shrink-0 rounded-2xl gc-skeleton" />
          <div className="h-28 w-64 shrink-0 rounded-2xl gc-skeleton" />
        </div>
      </div>
    );
  }

  const filteredSessions = sessions.filter((s) =>
    selectedSubjectId === "ALL" ? true : s.subjectId === selectedSubjectId
  );
  const filteredModules = queueModules.filter((m) =>
    selectedSubjectId === "ALL" ? true : m.subjectId === selectedSubjectId
  );
  const uniqueSubjects = Array.from(
    new Map(cohorts.map((c) => [c.subjectId, c])).values()
  );

  const liveCount = sessions.filter((s) => s.status === "LIVE").length;
  const activeTimeLabel = activeSession?.scheduledAt
    ? new Date(activeSession.scheduledAt).toLocaleString([], {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <div className="relative min-h-full">
      {/* Subtle Top Cinema Wash */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 h-52 bg-gradient-to-b from-slate-900/10 via-indigo-500/5 to-transparent dark:from-indigo-950/50 dark:via-slate-950/20 dark:to-transparent" />

      <div className="relative z-10 p-4 sm:p-6 lg:p-10 max-w-6xl mx-auto pb-28 space-y-5">
        {/* TOP HEADER */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider bg-rose-500/15 text-rose-600 dark:text-rose-400">
                <span className={`w-1.5 h-1.5 rounded-full bg-rose-500 ${liveCount > 0 ? "animate-ping" : ""}`} />
                {liveCount > 0 ? `${liveCount} Live Now` : "Live Classroom"}
              </span>
              <span className="text-[11px] font-semibold text-slate-400">
                {sessions.length} session{sessions.length === 1 ? "" : "s"}
              </span>
            </div>
            <h1 className="text-xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-1">
              Live Classes &amp; Player
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/curriculum"
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-indigo-400 transition-colors"
            >
              Notes &amp; Tests
            </Link>
            {activeSession && !activeSession.isRoomLocked && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => handleJoinBroadcast(activeSession)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs shadow-md shadow-indigo-600/25"
              >
                {activeSession.status === "COMPLETED" && activeSession.vodUrl
                  ? "Watch Replay ↗"
                  : "Join Live ↗"}
              </motion.button>
            )}
          </div>
        </div>

        {/* HORIZONTAL SNAP-SCROLL SUBJECT FILTER PILLS */}
        {uniqueSubjects.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 hide-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedSubjectId("ALL")}
              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all shrink-0 ${
                selectedSubjectId === "ALL"
                  ? "bg-slate-900 dark:bg-white text-white dark:text-slate-950 shadow-sm"
                  : "bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 text-slate-600 dark:text-slate-300"
              }`}
            >
              All Subjects ({sessions.length})
            </button>
            {uniqueSubjects.map((sub: any) => {
              const active = selectedSubjectId === sub.subjectId;
              return (
                <button
                  key={sub.subjectId}
                  type="button"
                  onClick={() => {
                    setSelectedSubjectId(sub.subjectId);
                    const subSession = sessions.find((s) => s.subjectId === sub.subjectId);
                    if (subSession) {
                      setActiveTopic(null);
                      setActiveSession(subSession);
                    }
                  }}
                  className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all shrink-0 ${
                    active
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {sub.subjectName}
                </button>
              );
            })}
          </div>
        )}

        {/* MAIN STAGE + QUEUE GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* OLED THEATER STAGE (8 COLS) */}
          <div className="lg:col-span-8 space-y-4">
            <div className="rounded-[28px] sm:rounded-[32px] bg-[#080A12] text-white border border-white/10 p-6 sm:p-9 min-h-[340px] sm:min-h-[430px] flex flex-col justify-between relative overflow-hidden shadow-[0_24px_60px_rgba(8,10,18,0.35)]">
              {/* Ambient Theater Glows */}
              <div className="pointer-events-none absolute -top-24 -right-20 w-72 h-72 rounded-full bg-indigo-600/25 blur-[90px]" />
              <div className="pointer-events-none absolute -bottom-24 -left-20 w-72 h-72 rounded-full bg-rose-600/15 blur-[90px]" />

              <AnimatePresence mode="wait">
                {activeTopic ? (
                  <motion.div
                    key={`topic-${activeTopic.id || activeTopic.title}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="relative z-10 flex-1 flex flex-col justify-between gap-5"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-[10.5px] font-extrabold uppercase tracking-wider">
                        {activeTopic.subjectName || "Study Material"} • {activeTopic.contentType || "Note"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTopic(null)}
                        className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-bold text-slate-200"
                      >
                        ← Back to Live Stage
                      </button>
                    </div>

                    <div className="space-y-4">
                      <h2 className="text-xl sm:text-3xl font-extrabold tracking-tight">
                        {activeTopic.title}
                      </h2>
                      {activeTopic.bodyText && (
                        <div className="text-xs sm:text-sm text-slate-200 whitespace-pre-wrap bg-white/[0.05] p-4 sm:p-5 rounded-2xl border border-white/10 max-h-56 overflow-y-auto leading-relaxed">
                          {activeTopic.bodyText}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-3 flex-wrap">
                      {activeTopic.fileUrl && (
                        <a
                          href={activeTopic.fileUrl}
                          download={activeTopic.fileName || "resource"}
                          target="_blank"
                          rel="noreferrer"
                          className="px-5 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs shadow-lg shadow-indigo-600/30"
                        >
                          Open / Download {activeTopic.fileName || "Material"} ↗
                        </a>
                      )}
                    </div>
                  </motion.div>
                ) : activeSession ? (
                  <motion.div
                    key={`session-${activeSession.id}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="relative z-10 flex-1 flex flex-col justify-between gap-6"
                  >
                    {/* Top Status Strip */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider ${
                            activeSession.status === "LIVE"
                              ? "bg-rose-500 text-white shadow-md shadow-rose-500/30"
                              : activeSession.status === "COMPLETED"
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                              : "bg-indigo-500/20 text-indigo-300 border border-indigo-400/30"
                          }`}
                        >
                          {activeSession.status === "LIVE" && (
                            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                          )}
                          {activeSession.status === "LIVE"
                            ? "ON AIR NOW"
                            : activeSession.status === "COMPLETED"
                            ? "RECORDED CLASS"
                            : "UPCOMING"}
                        </span>
                        {activeSession.isPinned && (
                          <span className="px-2.5 py-1 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-extrabold uppercase">
                            Featured
                          </span>
                        )}
                      </div>

                      {activeSession.isRoomLocked && (
                        <span className="px-2.5 py-1 rounded-full bg-white/10 text-amber-300 text-[10.5px] font-bold">
                          Room Locked by Faculty
                        </span>
                      )}
                    </div>

                    {/* Center Stage Title & Play Trigger */}
                    <div className="my-auto py-4 text-center sm:text-left space-y-3">
                      <p className="text-xs font-bold uppercase tracking-widest text-indigo-300">
                        {activeSession.subjectName} • Prof. {activeSession.teacherName}
                      </p>
                      <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                        {activeSession.title || `${activeSession.subjectName} Live Session`}
                      </h2>
                      {activeSession.description && (
                        <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
                          {activeSession.description}
                        </p>
                      )}
                      {activeTimeLabel && (
                        <p className="text-xs font-semibold text-slate-400">
                          Schedule: {activeTimeLabel}
                        </p>
                      )}
                    </div>

                    {/* Bottom Action Bar */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-white/10">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => handleJoinBroadcast(activeSession)}
                        disabled={activeSession.isRoomLocked}
                        className={`px-6 py-3.5 rounded-2xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all ${
                          activeSession.isRoomLocked
                            ? "bg-white/10 text-slate-400 cursor-not-allowed"
                            : activeSession.status === "LIVE"
                            ? "bg-gradient-to-r from-rose-500 to-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                            : "bg-white text-slate-950 hover:bg-indigo-50"
                        }`}
                      >
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M8 5.14v14l11-7-11-7z" />
                        </svg>
                        <span>
                          {activeSession.isRoomLocked
                            ? "Waiting for Faculty to Unlock"
                            : activeSession.status === "COMPLETED" && activeSession.vodUrl
                            ? "Watch Recorded Lecture"
                            : "Enter Live Classroom"}
                        </span>
                      </motion.button>

                      <Link
                        href="/dashboard/forum"
                        className="px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/15 text-center text-xs font-bold text-slate-200 transition-colors"
                      >
                        Open Class Hub Chat
                      </Link>
                    </div>
                  </motion.div>
                ) : (
                  <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center py-10 space-y-4">
                    <div className="w-16 h-16 rounded-3xl bg-white/10 border border-white/15 flex items-center justify-center">
                      <svg className="w-7 h-7 text-indigo-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
                        <rect x="2.5" y="5.5" width="13.5" height="13" rx="3" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16 10l5.2-3.1A.8.8 0 0122.4 7.6v8.8a.8.8 0 01-1.2.7L16 14v-4z" />
                      </svg>
                    </div>
                    <div className="max-w-sm space-y-1.5">
                      <h2 className="text-xl font-extrabold">No Live Classes Scheduled Yet</h2>
                      <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                        As soon as your teacher starts or schedules a broadcast, it will appear right here automatically.
                      </p>
                    </div>
                    <Link
                      href="/dashboard/curriculum"
                      className="px-5 py-2.5 rounded-2xl bg-indigo-600 text-white font-bold text-xs"
                    >
                      Revise Saved Modules →
                    </Link>
                  </div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* RIGHT 4 COLS: SPRING-TABBED SESSIONS & STUDY QUEUE */}
          <div className="lg:col-span-4 rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 shadow-[0_6px_28px_rgba(15,23,42,0.04)] overflow-hidden">
            <div className="grid grid-cols-2 border-b border-slate-100 dark:border-white/10 px-2">
              {(
                [
                  { id: "SESSIONS", label: `Classes (${filteredSessions.length})` },
                  { id: "MATERIALS", label: `Study Queue (${filteredModules.length})` },
                ] as const
              ).map((t) => {
                const active = queueTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setQueueTab(t.id)}
                    className={`relative py-3.5 text-xs font-extrabold transition-colors ${
                      active
                        ? "text-indigo-600 dark:text-indigo-400"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {t.label}
                    {active && (
                      <motion.span
                        layoutId="playerQueueTabUnderline"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute bottom-0 left-4 right-4 h-[2.5px] rounded-t-full bg-indigo-600 dark:bg-indigo-400"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="p-4 space-y-2.5 max-h-[420px] overflow-y-auto">
              {queueTab === "SESSIONS" ? (
                filteredSessions.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-8">
                    No sessions in this subject yet.
                  </p>
                ) : (
                  filteredSessions.map((s: any) => {
                    const selected = activeSession?.id === s.id && !activeTopic;
                    return (
                      <motion.button
                        key={s.id}
                        type="button"
                        whileTap={{ scale: 0.98 }}
                        onClick={() => {
                          setActiveTopic(null);
                          setActiveSession(s);
                        }}
                        className={`w-full text-left p-3.5 rounded-2xl border transition-all space-y-1.5 ${
                          selected
                            ? "bg-indigo-50/80 dark:bg-indigo-500/15 border-indigo-400"
                            : "bg-slate-50 dark:bg-black/25 border-slate-100 dark:border-white/5 hover:border-indigo-300"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-extrabold uppercase text-indigo-600 dark:text-indigo-400 truncate">
                            {s.subjectName}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase ${
                              s.status === "LIVE"
                                ? "bg-rose-500 text-white"
                                : s.status === "COMPLETED"
                                ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                                : "bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300"
                            }`}
                          >
                            {s.status}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white line-clamp-2">
                          {s.title || `${s.subjectName} Session`}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Prof. {s.teacherName}
                        </p>
                      </motion.button>
                    );
                  })
                )
              ) : filteredModules.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-8">
                  No companion modules attached yet.
                </p>
              ) : (
                filteredModules.map((mod: any) => {
                  const topicList = mod.topics || mod.contents || [];
                  return (
                    <div
                      key={mod.id}
                      className="p-3.5 rounded-2xl bg-slate-50 dark:bg-black/25 border border-slate-100 dark:border-white/5 space-y-2"
                    >
                      <div>
                        <span className="text-[10px] font-extrabold uppercase text-indigo-600 dark:text-indigo-400">
                          {mod.subjectName || "Module"}
                        </span>
                        <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                          {mod.title}
                        </h3>
                      </div>
                      {topicList.length > 0 && (
                        <div className="space-y-1.5">
                          {topicList.map((topic: any) => (
                            <button
                              key={topic.id}
                              type="button"
                              onClick={() =>
                                setActiveTopic({
                                  ...topic,
                                  subjectName: topic.subjectName || mod.subjectName,
                                })
                              }
                              className="w-full text-left px-3 py-2 rounded-xl bg-white dark:bg-white/5 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 border border-slate-100 dark:border-white/5 flex items-center justify-between gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors"
                            >
                              <span className="truncate">{topic.title}</span>
                              <span className="text-[10px] text-indigo-600 dark:text-indigo-400 shrink-0">
                                View →
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
