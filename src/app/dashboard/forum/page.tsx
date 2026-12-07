"use client";

import React, { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface ActiveRoom {
  type: "HUB" | "THREAD";
  id: string;
  name: string;
  teacherId: string;
  teacherName: string;
  threadData?: any;
}

export default function StudentCourseHubs() {
  const [courses, setCourses] = useState<any[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [studentProfile, setStudentProfile] = useState<{
    id?: string;
    name?: string;
    avatarUrl?: string | null;
  } | null>(null);

  const [roomFilter, setRoomFilter] = useState<"HUBS" | "MENTORS">("HUBS");
  const [activeView, setActiveView] = useState<ActiveRoom | null>(null);
  const [showGuide, setShowGuide] = useState(true);

  const [messages, setMessages] = useState<any[]>([]);
  const [messageText, setMessageText] = useState("");
  const [sending, setSending] = useState(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 1-on-1 Meet Request Modal
  const [showMeetModal, setShowMeetModal] = useState(false);
  const [meetReason, setMeetReason] = useState("");
  const [submittingMeet, setSubmittingMeet] = useState(false);

  // Session Close Modal
  const [showEndModal, setShowEndModal] = useState(false);
  const [endReason, setEndReason] = useState("");
  const [ending, setEnding] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && localStorage.getItem("gc_hubs_guide_seen") === "1") {
      setShowGuide(false);
    }
    fetchCourses();
    fetch("/api/student/profile", {
      cache: "no-store",
      headers: { "x-portal-role": "STUDENT" },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const u = d?.user || d;
        if (u && (u.id || u.name)) setStudentProfile(u);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const canLoadChat =
    activeView?.type === "HUB" ||
    (activeView?.type === "THREAD" &&
      activeView.threadData &&
      !activeView.threadData.isLocked &&
      !activeView.threadData.isClosed);

  useEffect(() => {
    if (!canLoadChat) {
      setMessages([]);
      return;
    }
    fetchMessages();
    const timer = setInterval(fetchMessages, 6000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeView?.type, activeView?.id, activeView?.threadData?.id, canLoadChat]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const fetchCourses = async () => {
    setLoadingCourses(true);
    try {
      const res = await fetch("/api/student/courses", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCourses(data);
        if (data.length > 0) {
          setActiveView((prev) => {
            if (!prev) {
              return {
                type: "HUB",
                id: data[0].id,
                name: data[0].name,
                teacherId: data[0].teacherId,
                teacherName: data[0].teacherName,
              };
            }
            if (prev.type === "THREAD") {
              const refreshed = data.find((c: any) => c.teacherId === prev.teacherId);
              return refreshed ? { ...prev, threadData: refreshed.threadData } : prev;
            }
            return prev;
          });
        }
      }
    } finally {
      setLoadingCourses(false);
    }
  };

  const fetchMessages = async () => {
    if (!activeView) return;
    const query =
      activeView.type === "HUB"
        ? `?subjectId=${activeView.id}&hubTeacherId=${activeView.teacherId}`
        : `?threadId=${activeView.threadData?.id}`;
    const res = await fetch(`/api/chat${query}`, { cache: "no-store" });
    if (res.ok) setMessages(await res.json());
  };

  const sendMessage = async () => {
    if ((!messageText.trim() && !selectedFile) || !activeView || sending) return;
    setSending(true);
    try {
      let fileUrl: string | null = null;
      let fileType: string | null = null;
      let fileName: string | null = null;

      if (selectedFile) {
        const reader = new FileReader();
        fileUrl = await new Promise<string>((resolve) => {
          reader.onloadend = () => resolve(String(reader.result || ""));
          reader.readAsDataURL(selectedFile);
        });
        fileType = selectedFile.type;
        fileName = selectedFile.name;
      }

      const payload = {
        content: messageText.trim(),
        fileUrl,
        fileName,
        fileType,
        ...(activeView.type === "HUB"
          ? { subjectId: activeView.id, requestedTeacherId: activeView.teacherId }
          : { threadId: activeView.threadData.id }),
      };

      setMessageText("");
      setSelectedFile(null);

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-portal-role": "STUDENT" },
        body: JSON.stringify({
          ...payload,
          senderRole: "STUDENT",
          expectedStudentId: studentProfile?.id,
        }),
      });
      if (res.ok) {
        const newMsg = await res.json();
        setMessages((prev) => [...prev, newMsg]);
      }
    } finally {
      setSending(false);
    }
  };

  const requestMeet = async () => {
    if (!activeView || !meetReason.trim()) return;
    setSubmittingMeet(true);
    try {
      await fetch("/api/threads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "REQUEST_MEET",
          teacherId: activeView.teacherId,
          reason: meetReason.trim(),
        }),
      });
      setShowMeetModal(false);
      setMeetReason("");
      await fetchCourses();
    } finally {
      setSubmittingMeet(false);
    }
  };

  const joinMeet = () => {
    if (activeView?.type === "THREAD" && activeView.threadData?.id) {
      window.open(
        `https://meet.ffmuc.net/GuruCool_1on1_${activeView.threadData.id}#config.prejoinPageEnabled=false&config.startWithAudioMuted=true&config.startWithVideoMuted=true`,
        "_blank"
      );
    }
  };

  const terminateWorkspace = async () => {
    if (!endReason.trim() || !activeView || activeView.type !== "THREAD") return;
    setEnding(true);
    try {
      await fetch("/api/threads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "TERMINATE_MEET",
          threadId: activeView.threadData.id,
          reason: endReason.trim(),
        }),
      });
      setShowEndModal(false);
      setEndReason("");
      await fetchCourses();
    } finally {
      setEnding(false);
    }
  };

  // Deduplicate mentors for the 1-on-1 list
  const uniqueMentors = Array.from(
    new Map(courses.map((c) => [c.teacherId, c])).values()
  );

  const dismissGuide = () => {
    setShowGuide(false);
    try {
      localStorage.setItem("gc_hubs_guide_seen", "1");
    } catch {}
  };

  const getThreadStatusBadge = (threadData: any) => {
    if (!threadData) {
      return { text: "Request 1-on-1", dot: "bg-slate-300", pill: "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300" };
    }
    if (threadData.isClosed) {
      return { text: "Closed", dot: "bg-rose-500", pill: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300" };
    }
    if (threadData.isLocked) {
      return { text: "Pending", dot: "bg-amber-500 animate-pulse", pill: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300" };
    }
    return { text: "Live Open", dot: "bg-emerald-500", pill: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300" };
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto pb-28 lg:pb-8 flex flex-col gap-4 min-h-[calc(100dvh-132px)]">
      {/* Header + Guide Toggle */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
            Course Hubs &amp; Mentors
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Batch discussion channels and private 1-on-1 professor rooms
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#161A28] border border-slate-200 dark:border-white/10 text-xs font-extrabold text-indigo-600 dark:text-indigo-400 shadow-xs"
        >
          {showGuide ? "Hide Guide" : "? How Hubs Work"}
        </button>
      </div>

      {/* Clear Interactive "How Hubs Work" Explainer */}
      <AnimatePresence>
        {showGuide && (
          <motion.section
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950 text-white p-4 sm:p-5 border border-indigo-400/25 shadow-lg space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-indigo-300">
                  How GuruCool Hubs Work
                </span>
                <button
                  type="button"
                  onClick={dismissGuide}
                  className="text-[11px] font-bold text-slate-300 hover:text-white"
                >
                  Got it ✕
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl bg-white/[0.07] border border-white/10 p-3.5 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-indigo-500 text-white text-xs font-black flex items-center justify-center">
                      #
                    </span>
                    <h3 className="text-xs font-extrabold">Group Hubs (Class Channels)</h3>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Open subject chat shared with your batchmates and professor—ideal for class
                    updates, shared notes, and general Q&amp;A.
                  </p>
                </div>
                <div className="rounded-2xl bg-white/[0.07] border border-white/10 p-3.5 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-emerald-500 text-white text-[10px] font-black flex items-center justify-center">
                      1:1
                    </span>
                    <h3 className="text-xs font-extrabold">Faculty 1-on-1 (Private Room)</h3>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Request a private mentorship room with your professor. Once approved, you get
                    private chat + a 1-tap Live Video session.
                  </p>
                </div>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Main Split Workspace */}
      <div className="flex flex-col lg:flex-row gap-4 flex-1 min-h-0">
        {/* Channel Selector Panel */}
        <div className="w-full lg:w-[290px] shrink-0 flex flex-col gap-3">
          {/* Segmented Switcher for Mobile/Desktop Clarity */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-200/75 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10">
            <button
              type="button"
              onClick={() => setRoomFilter("HUBS")}
              className={`py-2 rounded-xl text-xs font-extrabold transition-all ${
                roomFilter === "HUBS"
                  ? "bg-white dark:bg-indigo-600 text-slate-950 dark:text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              # Group Hubs ({courses.length})
            </button>
            <button
              type="button"
              onClick={() => setRoomFilter("MENTORS")}
              className={`py-2 rounded-xl text-xs font-extrabold transition-all ${
                roomFilter === "MENTORS"
                  ? "bg-white dark:bg-indigo-600 text-slate-950 dark:text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Faculty 1-on-1 ({uniqueMentors.length})
            </button>
          </div>

          {/* Room Cards / Pills */}
          <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-y-auto pb-1 hide-scrollbar">
            {loadingCourses ? (
              <div className="h-14 w-full rounded-2xl gc-skeleton" />
            ) : roomFilter === "HUBS" ? (
              courses.length === 0 ? (
                <div className="p-4 rounded-2xl bg-white dark:bg-[#151926] border border-slate-200 dark:border-white/10 text-xs text-slate-500">
                  Enroll in a subject from All Batches to unlock its Group Hub.
                </div>
              ) : (
                courses.map((c, idx) => {
                  const selected = activeView?.type === "HUB" && activeView.id === c.id;
                  return (
                    <button
                      key={`hub-${c.id}-${idx}`}
                      type="button"
                      onClick={() =>
                        setActiveView({
                          type: "HUB",
                          id: c.id,
                          name: c.name,
                          teacherId: c.teacherId,
                          teacherName: c.teacherName,
                        })
                      }
                      className={`shrink-0 min-w-[205px] lg:min-w-0 lg:w-full flex items-center justify-between gap-3 p-3 rounded-2xl border text-left transition-all ${
                        selected
                          ? "bg-indigo-600 text-white border-indigo-600 shadow-md"
                          : "bg-white dark:bg-[#151926] border-slate-200/90 dark:border-white/10 text-slate-800 dark:text-slate-100 hover:border-indigo-400"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl flex items-center justify-center text-sm font-black shrink-0 ${
                            selected
                              ? "bg-white/20 text-white"
                              : "bg-indigo-50 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300"
                          }`}
                        >
                          #
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-extrabold truncate">{c.name}</p>
                          <p
                            className={`text-[10.5px] truncate ${
                              selected ? "text-indigo-100" : "text-slate-500 dark:text-slate-400"
                            }`}
                          >
                            Prof. {c.teacherName}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })
              )
            ) : uniqueMentors.length === 0 ? (
              <div className="p-4 rounded-2xl bg-white dark:bg-[#151926] border border-slate-200 dark:border-white/10 text-xs text-slate-500">
                No faculty mentors assigned yet.
              </div>
            ) : (
              uniqueMentors.map((c, idx) => {
                const selected =
                  activeView?.type === "THREAD" && activeView.teacherId === c.teacherId;
                const st = getThreadStatusBadge(c.threadData);
                return (
                  <button
                    key={`fac-${c.teacherId}-${idx}`}
                    type="button"
                    onClick={() =>
                      setActiveView({
                        type: "THREAD",
                        id: c.teacherId,
                        name: c.teacherName,
                        teacherId: c.teacherId,
                        teacherName: c.teacherName,
                        threadData: c.threadData,
                      })
                    }
                    className={`shrink-0 min-w-[230px] lg:min-w-0 lg:w-full flex items-center justify-between gap-2.5 p-3 rounded-2xl border text-left transition-all ${
                      selected
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-md"
                        : "bg-white dark:bg-[#151926] border-slate-200/90 dark:border-white/10 text-slate-800 dark:text-slate-100 hover:border-indigo-400"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative w-9 h-9 shrink-0">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-black ${
                            selected
                              ? "bg-white/20 text-white"
                              : "bg-gradient-to-br from-rose-500 to-indigo-600 text-white"
                          }`}
                        >
                          {c.teacherName.charAt(0).toUpperCase()}
                        </div>
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 ${
                            selected ? "border-indigo-600" : "border-white dark:border-[#151926]"
                          } ${st.dot}`}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-extrabold truncate">
                          Prof. {c.teacherName}
                        </p>
                        <p
                          className={`text-[10.5px] truncate ${
                            selected ? "text-indigo-100" : "text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          {c.name} • {st.text}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Modern Chat Room Stage */}
        <div className="flex-1 rounded-3xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 shadow-[0_12px_38px_rgba(15,23,42,0.06)] flex flex-col overflow-hidden min-h-[480px] max-h-[72dvh] lg:max-h-[calc(100vh-210px)]">
          {!activeView ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 flex items-center justify-center text-2xl font-black">
                #
              </div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white">
                Select a Hub or Mentor
              </h2>
              <p className="text-xs text-slate-500 max-w-sm">
                Pick any subject channel for batch discussions, or switch to Faculty 1-on-1 for
                private mentorship.
              </p>
            </div>
          ) : activeView.type === "THREAD" &&
            (!activeView.threadData || activeView.threadData.isLocked) ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 text-center space-y-4">
              <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center font-black text-3xl shadow-lg">
                {activeView.teacherName.charAt(0).toUpperCase()}
              </div>
              <div className="space-y-1.5 max-w-md">
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Private 1-on-1 Mentorship
                </span>
                <h2 className="text-xl font-black text-slate-900 dark:text-white">
                  Prof. {activeView.teacherName}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  {activeView.threadData?.isLocked
                    ? "Your 1-on-1 request has been sent. As soon as your professor approves and picks a time, private chat & live video unlock automatically."
                    : "Send a short academic reason to open a private mentorship room with direct chat and 1-on-1 video."}
                </p>
              </div>
              {activeView.threadData?.isLocked ? (
                <div className="px-5 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-extrabold">
                  ⏳ Pending Faculty Approval
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowMeetModal(true)}
                  className="px-7 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs sm:text-sm shadow-lg transition-colors"
                >
                  Request 1-on-1 Session →
                </button>
              )}
            </div>
          ) : activeView.type === "THREAD" && activeView.threadData?.isClosed ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center text-2xl font-black">
                ✓
              </div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white">
                Previous 1-on-1 Completed
              </h2>
              <div className="w-full max-w-md p-4 rounded-2xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-left">
                <p className="text-[10px] font-extrabold uppercase text-slate-400">Closing Note</p>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 mt-1 italic">
                  &ldquo;{activeView.threadData.terminationReason}&rdquo;
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMeetModal(true)}
                className="px-6 py-3 rounded-2xl bg-indigo-600 text-white font-extrabold text-xs sm:text-sm shadow-md"
              >
                Request New 1-on-1 Session →
              </button>
            </div>
          ) : (
            <>
              {/* Crisp Chat Room Top Bar */}
              <div className="px-4 sm:px-6 py-3.5 border-b border-slate-100 dark:border-white/10 flex items-center justify-between gap-2 bg-white dark:bg-[#151926] shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-base shrink-0 ${
                      activeView.type === "HUB"
                        ? "bg-indigo-100 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300"
                        : "bg-gradient-to-br from-rose-500 to-indigo-600 text-white rounded-full"
                    }`}
                  >
                    {activeView.type === "HUB" ? "#" : activeView.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                        {activeView.type === "HUB" ? activeView.name : `Prof. ${activeView.name}`}
                      </h2>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[9.5px] font-extrabold shrink-0">
                        {activeView.type === "HUB" ? "Batch Hub" : "Private 1-on-1"}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {activeView.type === "HUB"
                        ? `Guided by Prof. ${activeView.teacherName} • Shared with your batch`
                        : activeView.threadData?.approvedDate
                        ? `Scheduled: ${new Date(activeView.threadData.approvedDate).toLocaleString()}`
                        : "Private mentorship channel"}
                    </p>
                  </div>
                </div>

                {activeView.type === "THREAD" ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={joinMeet}
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold shadow-xs"
                    >
                      Join Video
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowEndModal(true)}
                      className="px-2.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 text-[11px] font-extrabold"
                    >
                      End
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      window.dispatchEvent(
                        new CustomEvent("open-guru-ai", {
                          detail: {
                            prompt: `Help me prepare a clear, smart question about ${activeView.name} to ask Prof. ${activeView.teacherName} in our Group Hub.`,
                          },
                        })
                      )
                    }
                    className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-[11px] font-extrabold shrink-0"
                  >
                    ✦ Ask AI
                  </button>
                )}
              </div>

              {/* Modern Chat Stream (Right-aligned Self vs Left-aligned Others) */}
              <div className="flex-1 overflow-y-auto bg-slate-50/90 dark:bg-[#0E111B] px-4 sm:px-6 py-5 space-y-3.5">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-10 space-y-2">
                    <p className="text-sm font-extrabold text-slate-700 dark:text-slate-200">
                      Start the conversation
                    </p>
                    <p className="text-xs text-slate-500 max-w-xs">
                      Ask a chapter doubt, share a notebook photo, or say hello to Prof.{" "}
                      {activeView.teacherName}.
                    </p>
                  </div>
                ) : (
                  messages.map((msg, idx) => {
                    const senderId = msg.sender?.id || msg.senderId;
                    const isMine =
                      (studentProfile?.id && senderId === studentProfile.id) ||
                      (!studentProfile?.id &&
                        studentProfile?.name &&
                        msg.sender?.name === studentProfile.name);
                    const isFaculty =
                      msg.sender?.role === "TEACHER" ||
                      msg.sender?.role === "FACULTY" ||
                      msg.sender?.id === activeView.teacherId;
                    const timeStr = msg.createdAt
                      ? new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "";

                    return (
                      <div
                        key={msg.id || idx}
                        className={`flex items-end gap-2.5 ${
                          isMine ? "justify-end" : "justify-start"
                        }`}
                      >
                        {!isMine && (
                          <div className="w-8 h-8 rounded-full flex items-center justify-center font-black text-xs overflow-hidden shadow-xs shrink-0 bg-gradient-to-br from-rose-500 to-indigo-600 text-white">
                            {msg.sender?.avatarUrl ? (
                              <img
                                src={msg.sender.avatarUrl}
                                alt={msg.sender.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              (msg.sender?.name || "?").charAt(0).toUpperCase()
                            )}
                          </div>
                        )}

                        <div
                          className={`flex flex-col max-w-[82%] sm:max-w-[70%] ${
                            isMine ? "items-end" : "items-start"
                          }`}
                        >
                          <div className="flex items-center gap-1.5 mb-1 px-1">
                            <span className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300">
                              {isMine ? "You" : msg.sender?.name || "Member"}
                            </span>
                            {isFaculty && !isMine && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-[9px] font-black uppercase">
                                Faculty
                              </span>
                            )}
                            {timeStr && (
                              <span className="text-[10px] text-slate-400 font-medium">
                                {timeStr}
                              </span>
                            )}
                          </div>

                          <div
                            className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-wrap shadow-xs ${
                              isMine
                                ? "bg-gradient-to-br from-indigo-600 to-violet-600 text-white rounded-br-md"
                                : "bg-white dark:bg-[#191E2E] border border-slate-200/80 dark:border-white/10 text-slate-800 dark:text-slate-100 rounded-bl-md"
                            }`}
                          >
                            {msg.content}
                            {msg.fileUrl && (
                              <div
                                className={`mt-2 pt-2 border-t ${
                                  isMine ? "border-white/20" : "border-slate-100 dark:border-white/10"
                                }`}
                              >
                                {msg.fileType?.startsWith("image/") ? (
                                  <img
                                    src={msg.fileUrl}
                                    alt={msg.fileName || "Attachment"}
                                    className="max-w-[220px] rounded-xl border border-black/10"
                                  />
                                ) : (
                                  <a
                                    href={msg.fileUrl}
                                    download={msg.fileName}
                                    className={`font-bold text-xs underline ${
                                      isMine ? "text-white" : "text-indigo-600 dark:text-indigo-400"
                                    }`}
                                  >
                                    📎 {msg.fileName || "Download attachment"}
                                  </a>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Clean Message Composer (WebView-safe <label> upload) */}
              <div className="p-3 sm:p-4 bg-white dark:bg-[#151926] border-t border-slate-100 dark:border-white/10 shrink-0">
                {selectedFile && (
                  <div className="mb-2.5 flex items-center justify-between bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/70 dark:border-indigo-500/30 px-3.5 py-2 rounded-xl">
                    <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 truncate">
                      📎 {selectedFile.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedFile(null)}
                      className="text-xs font-black text-indigo-500 ml-2"
                    >
                      ✕
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2 p-1.5 pl-2.5 rounded-2xl bg-slate-100/90 dark:bg-black/30 border border-slate-200/80 dark:border-white/10 focus-within:border-indigo-500 transition-colors">
                  <div className="relative overflow-hidden w-9 h-9 rounded-xl hover:bg-white dark:hover:bg-white/10 flex items-center justify-center text-slate-500 dark:text-slate-300 shrink-0">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
                      />
                    </svg>
                    <input
                      type="file"
                      onChange={(e) => {
                        if (e.target.files?.[0]) setSelectedFile(e.target.files[0]);
                        e.target.value = "";
                      }}
                      onClick={(e) => { e.currentTarget.value = ""; }}
                      className="absolute inset-0 z-10 w-full h-full opacity-0 cursor-pointer"
                    />
                  </div>

                  <input
                    type="text"
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                    placeholder={
                      activeView.type === "HUB"
                        ? `Message #${activeView.name}...`
                        : `Message Prof. ${activeView.name}...`
                    }
                    className="flex-1 bg-transparent text-xs sm:text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none py-2"
                  />

                  <button
                    type="button"
                    disabled={sending || (!messageText.trim() && !selectedFile)}
                    onClick={sendMessage}
                    className="px-4 h-9 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-extrabold shrink-0 transition-colors"
                  >
                    {sending ? "..." : "Send"}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* REQUEST 1-ON-1 MODAL */}
      {showMeetModal && (
        <div className="fixed inset-0 z-[9850] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#141824] border border-slate-200 dark:border-white/10 rounded-3xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                Request 1-on-1 with Prof. {activeView?.teacherName}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Briefly describe the topic or doubt you&apos;d like to discuss privately.
              </p>
            </div>
            <textarea
              value={meetReason}
              onChange={(e) => setMeetReason(e.target.value)}
              rows={4}
              placeholder="e.g., Need help understanding reaction order graphs before mid-terms..."
              className="w-full bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 rounded-2xl p-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 resize-none"
            />
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowMeetModal(false)}
                className="flex-1 py-3 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={requestMeet}
                disabled={submittingMeet || !meetReason.trim()}
                className="flex-1 py-3 rounded-xl bg-indigo-600 text-white font-extrabold text-xs shadow-md disabled:opacity-50"
              >
                {submittingMeet ? "Sending..." : "Send Request"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* END SESSION MODAL */}
      {showEndModal && (
        <div className="fixed inset-0 z-[9850] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#141824] border border-slate-200 dark:border-white/10 rounded-3xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div>
              <h3 className="text-lg font-black text-rose-600">Close 1-on-1 Session</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Leave a short closing note for your professor. You can request a fresh session
                anytime later.
              </p>
            </div>
            <textarea
              value={endReason}
              onChange={(e) => setEndReason(e.target.value)}
              rows={3}
              placeholder="e.g., All doubts resolved, thank you!"
              className="w-full bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 rounded-2xl p-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-rose-500 resize-none"
            />
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowEndModal(false)}
                className="flex-1 py-3 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={terminateWorkspace}
                disabled={ending || !endReason.trim()}
                className="flex-1 py-3 rounded-xl bg-rose-600 text-white font-extrabold text-xs shadow-md disabled:opacity-50"
              >
                {ending ? "Closing..." : "Confirm Close"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
