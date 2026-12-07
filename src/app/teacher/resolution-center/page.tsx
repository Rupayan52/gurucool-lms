"use client";

import React, { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface ActiveRoom {
  type: "HUB" | "THREAD";
  id: string;
  name: string;
  threadData?: any;
}

export default function FacultyResolutionCenterPage() {
  const [profile, setProfile] = useState<any>(null);
  const [hubs, setHubs] = useState<any[]>([]);
  const [threads, setThreads] = useState<any[]>([]);

  const [roomFilter, setRoomFilter] = useState<"HUBS" | "REQUESTS">("HUBS");
  const [activeView, setActiveView] = useState<ActiveRoom | null>(null);
  const [showGuide, setShowGuide] = useState(true);

  const [messages, setMessages] = useState<any[]>([]);
  const [messageText, setMessageText] = useState("");
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [approvalDate, setApprovalDate] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [showEndModal, setShowEndModal] = useState(false);
  const [endReason, setEndReason] = useState("");
  const [ending, setEnding] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && localStorage.getItem("gc_faculty_hubs_guide") === "1") {
      setShowGuide(false);
    }
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const canLoadChat =
    activeView?.type === "HUB" ||
    (activeView?.type === "THREAD" &&
      activeView.threadData &&
      !activeView.threadData.isLocked &&
      !activeView.threadData.isClosed);

  useEffect(() => {
    if (!canLoadChat || !profile) {
      setMessages([]);
      return;
    }
    fetchMessages();
    const timer = setInterval(fetchMessages, 6000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeView?.type, activeView?.id, profile?.id, canLoadChat]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const fetchData = async () => {
    const [profRes, res] = await Promise.all([
      fetch("/api/teacher/profile", { cache: "no-store" }),
      fetch("/api/teacher/resolution-center", { cache: "no-store" }),
    ]);

    if (profRes.ok) setProfile((await profRes.json()).teacher);
    if (res.ok) {
      const data = await res.json();
      setHubs(data.hubs || []);
      setThreads(data.threads || []);

      setActiveView((prev) => {
        if (!prev && data.hubs?.length > 0) {
          return { type: "HUB", id: data.hubs[0].id, name: data.hubs[0].name };
        }
        if (prev?.type === "THREAD") {
          const updatedThread = (data.threads || []).find((t: any) => t.id === prev.id);
          return updatedThread ? { ...prev, threadData: updatedThread } : null;
        }
        return prev;
      });
    }
  };

  const fetchMessages = async () => {
    if (!activeView || !profile) return;
    const query =
      activeView.type === "HUB"
        ? `?subjectId=${activeView.id}&hubTeacherId=${profile.id}`
        : `?threadId=${activeView.id}`;
    const res = await fetch(`/api/chat${query}`, { cache: "no-store" });
    if (res.ok) setMessages(await res.json());
  };

  const sendMessage = async () => {
    if ((!messageText.trim() && !selectedFile) || !activeView || !profile || sending) return;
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
          ? { subjectId: activeView.id, hubTeacherId: profile.id }
          : { threadId: activeView.id }),
      };

      setMessageText("");
      setSelectedFile(null);

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const newMsg = await res.json();
        setMessages((prev) => [...prev, newMsg]);
      }
    } finally {
      setSending(false);
    }
  };

  const processRequest = async (action: "APPROVE_MEET" | "REJECT_MEET") => {
    if (!activeView) return;
    if (action === "APPROVE_MEET" && !approvalDate) {
      alert("Please pick a meeting date and time first.");
      return;
    }
    await fetch("/api/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, threadId: activeView.id, date: approvalDate }),
    });
    setApprovalDate("");
    fetchData();
  };

  const joinMeet = () => {
    if (activeView?.type === "THREAD") {
      window.open(
        `https://meet.ffmuc.net/GuruCool_1on1_${activeView.id}#config.prejoinPageEnabled=false&config.startWithAudioMuted=true&config.startWithVideoMuted=true`,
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
          threadId: activeView.id,
          reason: endReason.trim(),
        }),
      });
      setShowEndModal(false);
      setEndReason("");
      await fetchData();
    } finally {
      setEnding(false);
    }
  };

  const pendingRequestsCount = threads.filter((t) => t.isLocked && !t.isClosed).length;

  if (!profile) {
    return (
      <div className="p-6 max-w-5xl mx-auto space-y-4">
        <div className="h-12 rounded-2xl gc-skeleton" />
        <div className="h-64 rounded-3xl gc-skeleton" />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto pb-28 lg:pb-8 flex flex-col gap-4 min-h-[calc(100dvh-132px)]">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
            Faculty Resolution Hubs
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Broadcast to subject batches and manage private 1-on-1 student mentorship
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#161A28] border border-slate-200 dark:border-white/10 text-xs font-extrabold text-indigo-600 dark:text-indigo-400 shadow-xs"
        >
          {showGuide ? "Hide Guide" : "? How Faculty Hubs Work"}
        </button>
      </div>

      <AnimatePresence>
        {showGuide && (
          <motion.section
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="rounded-3xl bg-gradient-to-br from-slate-950 via-rose-950/75 to-indigo-950 text-white p-4 sm:p-5 border border-rose-400/25 shadow-lg space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-rose-200">
                  How Faculty Hubs Protect Your Time
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowGuide(false);
                    try {
                      localStorage.setItem("gc_faculty_hubs_guide", "1");
                    } catch {}
                  }}
                  className="text-[11px] font-bold text-slate-300 hover:text-white"
                >
                  Got it ✕
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl bg-white/[0.07] border border-white/10 p-3.5 space-y-1">
                  <p className="text-xs font-extrabold"># Group Hubs (Subject Broadcasts)</p>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Every enrolled student in that subject sees your notes, announcements, and class
                    replies in one clean room—no WhatsApp clutter.
                  </p>
                </div>
                <div className="rounded-2xl bg-white/[0.07] border border-white/10 p-3.5 space-y-1">
                  <p className="text-xs font-extrabold">1-on-1 Requests (Approval Gated)</p>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Students cannot DM you uninvited. Review their reason, approve with a scheduled
                    slot to unlock private chat &amp; video, and close once resolved.
                  </p>
                </div>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <div className="flex flex-col lg:flex-row gap-4 flex-1 min-h-0">
        {/* Sidebar / Switcher */}
        <div className="w-full lg:w-[295px] shrink-0 flex flex-col gap-3">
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
              # Group Hubs ({hubs.length})
            </button>
            <button
              type="button"
              onClick={() => setRoomFilter("REQUESTS")}
              className={`py-2 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 ${
                roomFilter === "REQUESTS"
                  ? "bg-white dark:bg-indigo-600 text-slate-950 dark:text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <span>1-on-1 ({threads.length})</span>
              {pendingRequestsCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[9px] font-black">
                  {pendingRequestsCount}
                </span>
              )}
            </button>
          </div>

          <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-y-auto pb-1 hide-scrollbar">
            {roomFilter === "HUBS" ? (
              hubs.map((hub) => {
                const selected = activeView?.type === "HUB" && activeView.id === hub.id;
                return (
                  <button
                    key={hub.id}
                    type="button"
                    onClick={() => setActiveView({ type: "HUB", id: hub.id, name: hub.name })}
                    className={`shrink-0 min-w-[200px] lg:min-w-0 lg:w-full flex items-center gap-3 p-3 rounded-2xl border text-left transition-all ${
                      selected
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-md"
                        : "bg-white dark:bg-[#151926] border-slate-200/90 dark:border-white/10 text-slate-800 dark:text-slate-100 hover:border-indigo-400"
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm shrink-0 ${
                        selected
                          ? "bg-white/20 text-white"
                          : "bg-indigo-50 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300"
                      }`}
                    >
                      #
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-extrabold truncate">{hub.name}</p>
                      <p className={`text-[10.5px] ${selected ? "text-indigo-100" : "text-slate-500"}`}>
                        Subject batch channel
                      </p>
                    </div>
                  </button>
                );
              })
            ) : threads.length === 0 ? (
              <div className="p-4 rounded-2xl bg-white dark:bg-[#151926] border border-slate-200 dark:border-white/10 text-xs text-slate-500">
                No student 1-on-1 requests yet.
              </div>
            ) : (
              threads.map((thread) => {
                const selected = activeView?.type === "THREAD" && activeView.id === thread.id;
                const dot = thread.isClosed
                  ? "bg-rose-500"
                  : thread.isLocked
                  ? "bg-amber-500 animate-pulse"
                  : "bg-emerald-500";
                const statusLabel = thread.isClosed
                  ? "Closed"
                  : thread.isLocked
                  ? "Needs Approval"
                  : "Active Room";
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() =>
                      setActiveView({
                        type: "THREAD",
                        id: thread.id,
                        name: thread.student.name,
                        threadData: thread,
                      })
                    }
                    className={`shrink-0 min-w-[225px] lg:min-w-0 lg:w-full flex items-center justify-between gap-2.5 p-3 rounded-2xl border text-left transition-all ${
                      selected
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-md"
                        : "bg-white dark:bg-[#151926] border-slate-200/90 dark:border-white/10 text-slate-800 dark:text-slate-100 hover:border-indigo-400"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative w-9 h-9 shrink-0">
                        <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-white/15 flex items-center justify-center text-xs font-black overflow-hidden">
                          {thread.student.avatarUrl ? (
                            <img src={thread.student.avatarUrl} alt={thread.student.name} className="w-full h-full object-cover" />
                          ) : (
                            thread.student.name.charAt(0).toUpperCase()
                          )}
                        </div>
                        <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-[#151926] ${dot}`} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-extrabold truncate">
                          {thread.student.name}
                        </p>
                        <p className={`text-[10.5px] ${selected ? "text-indigo-100" : "text-slate-500"}`}>
                          {statusLabel}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active Room Canvas */}
        <div className="flex-1 rounded-3xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 shadow-[0_12px_38px_rgba(15,23,42,0.06)] flex flex-col overflow-hidden min-h-[480px] max-h-[72dvh] lg:max-h-[calc(100vh-210px)]">
          {!activeView ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <h2 className="text-lg font-black text-slate-900 dark:text-white">
                Select a Hub or Student Request
              </h2>
            </div>
          ) : activeView.type === "THREAD" && activeView.threadData?.isLocked ? (
            <div className="flex-1 overflow-y-auto flex flex-col items-center justify-center p-6 sm:p-10 text-center space-y-5">
              <div className="w-16 h-16 rounded-2xl bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center font-black text-2xl">
                {activeView.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-amber-600">
                  1-on-1 Approval Needed
                </span>
                <h2 className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
                  {activeView.name} requested a private session
                </h2>
              </div>
              <div className="w-full max-w-md p-4 rounded-2xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-left">
                <p className="text-[10px] font-extrabold uppercase text-slate-400">
                  Student&apos;s Reason
                </p>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 mt-1 border-l-4 border-amber-400 pl-3 italic">
                  {activeView.threadData.reason}
                </p>
              </div>
              <div className="w-full max-w-md text-left space-y-1.5">
                <label className="text-[10.5px] font-extrabold uppercase text-slate-500">
                  Pick Meeting Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  value={approvalDate}
                  onChange={(e) => setApprovalDate(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-xs sm:text-sm font-bold text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex gap-3 w-full max-w-md">
                <button
                  type="button"
                  onClick={() => processRequest("REJECT_MEET")}
                  className="flex-1 py-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 font-extrabold text-xs"
                >
                  Decline
                </button>
                <button
                  type="button"
                  onClick={() => processRequest("APPROVE_MEET")}
                  className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-md"
                >
                  Approve &amp; Unlock ✓
                </button>
              </div>
            </div>
          ) : activeView.type === "THREAD" && activeView.threadData?.isClosed ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 flex items-center justify-center text-2xl font-black">
                ✓
              </div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white">
                1-on-1 Session Closed
              </h2>
              <div className="w-full max-w-md p-4 rounded-2xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-left">
                <p className="text-[10px] font-extrabold uppercase text-slate-400">Closing Reason</p>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 mt-1 italic">
                  {activeView.threadData.terminationReason}
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="px-4 sm:px-6 py-3.5 border-b border-slate-100 dark:border-white/10 flex items-center justify-between gap-2 bg-white dark:bg-[#151926] shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-base shrink-0 ${
                      activeView.type === "HUB"
                        ? "bg-indigo-100 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300"
                        : "bg-gradient-to-br from-indigo-600 to-sky-500 text-white rounded-full"
                    }`}
                  >
                    {activeView.type === "HUB" ? "#" : activeView.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                      {activeView.name}
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {activeView.type === "HUB"
                        ? "Subject batch discussion room"
                        : activeView.threadData?.approvedDate
                        ? `Scheduled: ${new Date(activeView.threadData.approvedDate).toLocaleString()}`
                        : "Private 1-on-1 student room"}
                    </p>
                  </div>
                </div>

                {activeView.type === "THREAD" && (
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
                )}
              </div>

              <div className="flex-1 overflow-y-auto bg-slate-50/90 dark:bg-[#0E111B] px-4 sm:px-6 py-5 space-y-3.5">
                {messages.map((msg, idx) => {
                  const senderId = msg.sender?.id || msg.senderId;
                  const isMine = senderId === profile.id;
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
                        <div className="w-8 h-8 rounded-full flex items-center justify-center font-black text-xs overflow-hidden shadow-xs shrink-0 bg-indigo-100 dark:bg-indigo-500/25 text-indigo-700 dark:text-indigo-200">
                          {msg.sender?.avatarUrl ? (
                            <img src={msg.sender.avatarUrl} alt={msg.sender.name} className="w-full h-full object-cover" />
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
                            {isMine ? "You (Faculty)" : msg.sender?.name || "Student"}
                          </span>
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
                                  className="max-w-[220px] rounded-xl"
                                />
                              ) : msg.fileType?.startsWith("video/") ? (
                                <video src={msg.fileUrl} controls className="max-w-[240px] rounded-xl" />
                              ) : (
                                <a
                                  href={msg.fileUrl}
                                  download={msg.fileName}
                                  className={`font-bold text-xs underline ${
                                    isMine ? "text-white" : "text-indigo-600 dark:text-indigo-400"
                                  }`}
                                >
                                  📎 {msg.fileName || "Download file"}
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              <div className="p-3 sm:p-4 bg-white dark:bg-[#151926] border-t border-slate-100 dark:border-white/10 shrink-0">
                {selectedFile && (
                  <div className="mb-2.5 flex items-center justify-between bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/70 px-3.5 py-2 rounded-xl">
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

                <div className="flex items-center gap-2 p-1.5 pl-2.5 rounded-2xl bg-slate-100/90 dark:bg-black/30 border border-slate-200/80 dark:border-white/10 focus-within:border-indigo-500">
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
                        ? `Post announcement or reply to #${activeView.name}...`
                        : `Reply to ${activeView.name}...`
                    }
                    className="flex-1 bg-transparent text-xs sm:text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none py-2"
                  />

                  <button
                    type="button"
                    disabled={sending || (!messageText.trim() && !selectedFile)}
                    onClick={sendMessage}
                    className="px-4 h-9 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-extrabold shrink-0"
                  >
                    {sending ? "..." : "Send"}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {showEndModal && (
        <div className="fixed inset-0 z-[9850] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-[#141824] border border-slate-200 dark:border-white/10 rounded-3xl shadow-2xl w-full max-w-md p-6 space-y-4">
            <div>
              <h3 className="text-lg font-black text-rose-600">Close 1-on-1 Session</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Leave a closing summary visible to the student.
              </p>
            </div>
            <textarea
              value={endReason}
              onChange={(e) => setEndReason(e.target.value)}
              rows={3}
              placeholder="e.g., Session concluded, practice sheet shared..."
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
