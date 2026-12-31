"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";

type BuddyMode =
  | "CONCEPT"
  | "EXAM_TRICK"
  | "FACULTY"
  | "TEACHER_COPILOT"
  | "TEACHER_DOUBT_DRAFT"
  | "TEACHER_CLASS_PULSE";

interface EnrolledCohort {
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
}

interface ChatMessage {
  id: string;
  sender: "ai" | "user";
  text: string;
  time: string;
  mode?: BuddyMode;
  badge?: string;
  escalated?: boolean;
  sourceQuestion?: string;
  streaming?: boolean;
}

const STUDENT_CONCEPT_CHIPS = [
  "Analyze my weak spots & build today's study plan",
  "Explain the Nernst equation with a quick example",
  "Summarize my pending assignments & upcoming classes",
];

const STUDENT_SHORTCUT_CHIPS = [
  "Nernst equation 298K fast exam shortcut",
  "Mitosis vs Meiosis 10-second mnemonic",
  "Differentiation chain rule rapid cheat card",
];

const TEACHER_COPILOT_CHIPS = [
  "Give me a live pulse of my classes, open doubts & pending grading",
  "Draft crisp answers for my open student doubts",
  "Create a 5-question MCQ quiz with answer key for my subject",
];

const TEACHER_DOUBT_CHIPS = [
  "Draft a clear reply to my latest open student doubt",
  "Suggest a 1-on-1 breakdown plan for struggling students",
  "Give a simple real-world analogy for a tough chapter",
];

const TEACHER_PULSE_CHIPS = [
  "Which of my students need extra support based on quiz scores?",
  "List all ungraded assignment submissions waiting for me",
  "Prepare a 45-minute agenda for my next live class",
];

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-extrabold text-slate-950 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-200 font-mono text-[12px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedMessage({ text, streaming }: { text: string; streaming?: boolean }) {
  const lines = text.split("\n");
  return (
    <div className="space-y-1.5">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        const isLast = idx === lines.length - 1;

        if (!line) return <div key={idx} className="h-1" />;

        if (/^#{1,3}\s+/.test(line)) {
          const heading = line.replace(/^#{1,3}\s+/, "");
          return (
            <p key={idx} className="font-extrabold text-slate-950 dark:text-white pt-1">
              {renderInlineMarkdown(heading)}
            </p>
          );
        }

        if (/^[-*•]\s+/.test(line)) {
          const content = line.replace(/^[-*•]\s+/, "");
          return (
            <div key={idx} className="flex items-start gap-2 pl-0.5">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
              <span className="flex-1">
                {renderInlineMarkdown(content)}
                {isLast && streaming && (
                  <span className="inline-block w-1.5 h-3.5 ml-1 align-middle bg-indigo-500 animate-pulse rounded-xs" />
                )}
              </span>
            </div>
          );
        }

        const numMatch = line.match(/^(\d+\.)\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-0.5">
              <span className="font-extrabold text-indigo-600 dark:text-indigo-400 shrink-0">
                {numMatch[1]}
              </span>
              <span className="flex-1">
                {renderInlineMarkdown(numMatch[2])}
                {isLast && streaming && (
                  <span className="inline-block w-1.5 h-3.5 ml-1 align-middle bg-indigo-500 animate-pulse rounded-xs" />
                )}
              </span>
            </div>
          );
        }

        return (
          <p key={idx}>
            {renderInlineMarkdown(line)}
            {isLast && streaming && (
              <span className="inline-block w-1.5 h-3.5 ml-1 align-middle bg-indigo-500 animate-pulse rounded-xs" />
            )}
          </p>
        );
      })}
    </div>
  );
}

export function FloatingAiBuddy() {
  const pathname = usePathname();
  const router = useRouter();

  const isTeacherPortal = Boolean(pathname?.startsWith("/teacher"));
  const isStudentPortal = Boolean(pathname?.startsWith("/dashboard"));
  const portalRole: "TEACHER" | "STUDENT" = isTeacherPortal ? "TEACHER" : "STUDENT";

  const isHiddenRoute =
    pathname?.startsWith("/dashboard/forum") ||
    pathname?.startsWith("/dashboard/profile") ||
    pathname?.startsWith("/teacher/resolution-center") ||
    pathname?.startsWith("/teacher/profile");

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<BuddyMode>(
    isTeacherPortal ? "TEACHER_COPILOT" : "CONCEPT"
  );
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [contextTag, setContextTag] = useState<string>("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Student Faculty Escalation Drawer state
  const [escalateOpen, setEscalateOpen] = useState(false);
  const [cohorts, setCohorts] = useState<EnrolledCohort[]>([]);
  const [cohortsLoaded, setCohortsLoaded] = useState(false);
  const [selectedCohortKey, setSelectedCohortKey] = useState("");
  const [escalateTitle, setEscalateTitle] = useState("");
  const [escalateDesc, setEscalateDesc] = useState("");
  const [escalateContext, setEscalateContext] = useState("");
  const [escalating, setEscalating] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const prevRoleRef = useRef<"TEACHER" | "STUDENT">(portalRole);

  // Reset chat cleanly if switching between Student & Teacher portals
  useEffect(() => {
    if (prevRoleRef.current !== portalRole) {
      prevRoleRef.current = portalRole;
      abortRef.current?.abort();
      setMessages([]);
      setEscalateOpen(false);
      setContextTag("");
      setMode(portalRole === "TEACHER" ? "TEACHER_COPILOT" : "CONCEPT");
    }
  }, [portalRole]);

  useEffect(() => {
    const onOpenBuddy = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      setOpen(true);
      if (detail?.prompt && typeof detail.prompt === "string") {
        setTimeout(() => {
          sendDoubt(detail.prompt, portalRole === "TEACHER" ? "TEACHER_COPILOT" : "CONCEPT");
        }, 180);
      }
    };
    window.addEventListener("open-guru-ai", onOpenBuddy);
    return () => window.removeEventListener("open-guru-ai", onOpenBuddy);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portalRole]);

  useEffect(() => {
    if (open && messages.length === 0) {
      const t = nowTime();
      if (isTeacherPortal) {
        setMessages([
          {
            id: "welcome-1",
            sender: "ai",
            text: "Welcome back, Professor! **GuruAI Faculty Co-Pilot** is synced with your classes.",
            time: t,
          },
          {
            id: "welcome-2",
            sender: "ai",
            text: "I have live access to your **student rosters, quiz analytics, ungraded submissions, and open doubts**. Ask me to draft doubt replies, build MCQs, or spot students who need help.",
            time: t,
          },
        ]);
      } else {
        setMessages([
          {
            id: "welcome-1",
            sender: "ai",
            text: "Hey there! Welcome to **GuruAI**.",
            time: t,
          },
          {
            id: "welcome-2",
            sender: "ai",
            text: "I'm personalized to your **profile, subjects, quiz scores, and faculty notes**. Pick **Academic Concept**, **⚡ Exam Shortcut**, or **Escalate to Teacher** anytime.",
            time: t,
          },
        ]);
      }
    }
  }, [open, messages.length, isTeacherPortal]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    if (open) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [open]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, open, escalateOpen]);

  if (!isStudentPortal && !isTeacherPortal) return null;

  const loadCohorts = async () => {
    if (cohortsLoaded) return;
    try {
      const res = await fetch("/api/doubts?role=student");
      if (res.ok) {
        const data = await res.json();
        const list: EnrolledCohort[] = data.enrolledCohorts || [];
        setCohorts(list);
        if (list.length > 0) {
          setSelectedCohortKey(`${list[0].subjectId}:::${list[0].teacherId}`);
        }
      }
    } catch {
      // Non-fatal
    } finally {
      setCohortsLoaded(true);
    }
  };

  const openEscalateDrawer = (prefillQuestion?: string, prefillAiAnswer?: string) => {
    const lastUser = [...messages].reverse().find((m) => m.sender === "user");
    const lastAi = [...messages]
      .reverse()
      .find((m) => m.sender === "ai" && !m.id.startsWith("welcome-"));

    const q = (prefillQuestion || input.trim() || lastUser?.text || "").trim();
    setEscalateTitle(q ? q.slice(0, 95) : "");
    setEscalateDesc(q);
    setEscalateContext((prefillAiAnswer || lastAi?.text || "").slice(0, 450));
    setEscalateOpen(true);
    loadCohorts();
  };

  const handleStopStream = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setMessages((prev) => prev.map((m) => (m.streaming ? { ...m, streaming: false } : m)));
  };

  const handleCopyText = async (msgId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(msgId);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {}
  };

  const submitFacultyEscalation = async () => {
    if (!escalateDesc.trim() || escalating) return;
    setEscalating(true);

    const [subjectId, teacherId] = selectedCohortKey
      ? selectedCohortKey.split(":::")
      : [undefined, undefined];

    try {
      const res = await fetch("/api/ai/doubt-triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          portalRole: "STUDENT",
          mode: "FACULTY",
          title: escalateTitle.trim() || escalateDesc.trim().slice(0, 95),
          question: escalateDesc.trim(),
          subjectId,
          teacherId,
          aiContext: escalateContext,
        }),
      });
      const data = await res.json();
      setEscalateOpen(false);
      setInput("");

      setMessages((prev) => [
        ...prev,
        {
          id: `u-esc-${Date.now()}`,
          sender: "user",
          text: `Escalate to Teacher: ${escalateTitle.trim() || escalateDesc.trim()}`,
          time: nowTime(),
        },
        {
          id: `a-esc-${Date.now()}`,
          sender: "ai",
          text: res.ok
            ? data.aiAnswer
            : data.error || "Could not escalate right now. Please try from the Doubt Desk.",
          time: nowTime(),
          mode: "FACULTY",
          badge: "Escalated to Faculty",
          escalated: Boolean(res.ok),
        },
      ]);
      setMode("CONCEPT");
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-esc-${Date.now()}`,
          sender: "ai",
          text: "Network error while sending to faculty. Please try again.",
          time: nowTime(),
        },
      ]);
    } finally {
      setEscalating(false);
    }
  };

  const getBadgeLabel = (m: BuddyMode) => {
    switch (m) {
      case "EXAM_TRICK":
        return "⚡ Exam Shortcut";
      case "TEACHER_COPILOT":
        return "Lesson & Quiz Co-Pilot";
      case "TEACHER_DOUBT_DRAFT":
        return "Draft Doubt Reply";
      case "TEACHER_CLASS_PULSE":
        return "Class Pulse Analytics";
      default:
        return "Academic Concept";
    }
  };

  const sendDoubt = async (rawText: string, overrideMode?: BuddyMode) => {
    const cleanQ = rawText.trim();
    if (!cleanQ || loading) return;

    const activeMode = overrideMode || mode;
    if (!isTeacherPortal && activeMode === "FACULTY") {
      openEscalateDrawer(cleanQ);
      return;
    }

    setEscalateOpen(false);
    const timestamp = nowTime();
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: "user",
      text: cleanQ,
      time: timestamp,
    };

    const recentHistory = messages
      .filter((m) => !m.id.startsWith("welcome-") && !m.streaming && m.text.trim())
      .slice(-6)
      .map((m) => ({ sender: m.sender, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    const badgeLabel = getBadgeLabel(activeMode);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/ai/doubt-triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          portalRole,
          question: cleanQ,
          mode: activeMode,
          history: recentHistory,
          stream: true,
        }),
      });

      const contentType = res.headers.get("content-type") || "";

      if (res.ok && contentType.includes("application/x-ndjson") && res.body) {
        const aiMsgId = `a-${Date.now()}`;
        let createdBubble = false;

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            try {
              const evt = JSON.parse(trimmed);
              if (evt.type === "meta" && evt.contextTag) {
                setContextTag(evt.contextTag);
              } else if (evt.type === "chunk" && evt.delta) {
                if (!createdBubble) {
                  createdBubble = true;
                  setMessages((prev) => [
                    ...prev,
                    {
                      id: aiMsgId,
                      sender: "ai",
                      text: evt.delta,
                      time: nowTime(),
                      mode: activeMode,
                      badge: badgeLabel,
                      sourceQuestion: cleanQ,
                      streaming: true,
                    },
                  ]);
                } else {
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === aiMsgId ? { ...m, text: m.text + evt.delta } : m
                    )
                  );
                }
              } else if (evt.type === "error") {
                if (!createdBubble) {
                  createdBubble = true;
                  setMessages((prev) => [
                    ...prev,
                    {
                      id: aiMsgId,
                      sender: "ai",
                      text: evt.error || "Stream paused. Please try again.",
                      time: nowTime(),
                    },
                  ]);
                } else {
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === aiMsgId
                        ? { ...m, text: `${m.text}\n\n(${evt.error})`, streaming: false }
                        : m
                    )
                  );
                }
              } else if (evt.type === "done") {
                if (evt.contextTag) setContextTag(evt.contextTag);
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === aiMsgId ? { ...m, streaming: false, time: nowTime() } : m
                  )
                );
              }
            } catch {
              // Ignore partial line
            }
          }
        }

        if (!createdBubble) {
          setMessages((prev) => [
            ...prev,
            {
              id: aiMsgId,
              sender: "ai",
              text: "I'm ready! Share your exact question or topic.",
              time: nowTime(),
              mode: activeMode,
              badge: badgeLabel,
              sourceQuestion: cleanQ,
            },
          ]);
        } else {
          setMessages((prev) =>
            prev.map((m) => (m.id === aiMsgId ? { ...m, streaming: false } : m))
          );
        }
        return;
      }

      const data = await res.json();
      if (data.contextTag) setContextTag(data.contextTag);

      if (res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            sender: "ai",
            text: data.aiAnswer,
            time: nowTime(),
            mode: activeMode,
            badge: badgeLabel,
            sourceQuestion: cleanQ,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            sender: "ai",
            text: data.error || "Could not reach GuruAI right now. Please try again.",
            time: nowTime(),
          },
        ]);
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            sender: "ai",
            text: "Connection blipped. Check your network and tap send again.",
            time: nowTime(),
          },
        ]);
      }
    } finally {
      abortRef.current = null;
      setLoading(false);
    }
  };

  const hasActiveStream = messages.some((m) => m.streaming);
  const lastUserMsg = [...messages].reverse().find((m) => m.sender === "user");
  const lastAiMsg = [...messages]
    .reverse()
    .find((m) => m.sender === "ai" && !m.id.startsWith("welcome-"));

  const activeStarterChips = isTeacherPortal
    ? mode === "TEACHER_DOUBT_DRAFT"
      ? TEACHER_DOUBT_CHIPS
      : mode === "TEACHER_CLASS_PULSE"
      ? TEACHER_PULSE_CHIPS
      : TEACHER_COPILOT_CHIPS
    : mode === "EXAM_TRICK"
    ? STUDENT_SHORTCUT_CHIPS
    : STUDENT_CONCEPT_CHIPS;

  const inputPlaceholder = isTeacherPortal
    ? mode === "TEACHER_DOUBT_DRAFT"
      ? 'Ask to draft a reply (e.g., "Reply to my latest doubt")...'
      : mode === "TEACHER_CLASS_PULSE"
      ? 'Ask about students (e.g., "Who needs help in quizzes?")...'
      : 'Ask for lesson plans, MCQs, or class insights...'
    : mode === "EXAM_TRICK"
    ? 'Topic for Exam Shortcut (e.g., "Nernst 298K trick")...'
    : 'Ask any concept, study plan, or doubt...';

  const handleModeButtonClick = (targetMode: BuddyMode) => {
    if (!isTeacherPortal && targetMode === "FACULTY") {
      openEscalateDrawer();
      return;
    }
    setEscalateOpen(false);
    setMode(targetMode);
    setTimeout(() => inputRef.current?.focus(), 60);
  };

  const orbGradient = isTeacherPortal
    ? "from-rose-500 via-pink-600 to-indigo-600 shadow-[0_12px_32px_rgba(244,63,94,0.42)]"
    : "from-indigo-600 via-violet-600 to-indigo-500 shadow-[0_12px_32px_rgba(79,70,229,0.45)]";

  return (
    <>
      {!isHiddenRoute && !open && (
        <motion.button data-gc-legacy-fab="true"
          type="button"
          whileHover={{ scale: 1.04, y: -2 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => setOpen(true)}
          aria-label={isTeacherPortal ? "Open GuruAI Faculty Co-Pilot" : "Open GuruAI Study Mentor"}
          style={{ zIndex: 85 }}
          className="group fixed bottom-[84px] right-3.5 sm:bottom-6 sm:right-6 flex items-center gap-2.5 pl-2 pr-3.5 py-2 rounded-2xl bg-slate-950/95 dark:bg-[#131826]/95 backdrop-blur-xl text-white border border-white/15 shadow-[0_14px_34px_rgba(15,23,42,0.38)] hover:border-indigo-400/50 transition-all"
        >
          <span
            className={`relative w-9 h-9 rounded-xl bg-gradient-to-br ${
              isTeacherPortal
                ? "from-rose-500 via-fuchsia-600 to-indigo-600"
                : "from-indigo-500 via-violet-600 to-sky-500"
            } flex items-center justify-center shadow-inner shrink-0`}
          >
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-slate-950" />
            <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.4" strokeDasharray="3 3" />
              <path
                d="M12 4.2L13.95 9.85L19.6 11.8L13.95 13.75L12 19.4L10.05 13.75L4.4 11.8L10.05 9.85L12 4.2Z"
                fill="currentColor"
              />
              <circle cx="18.2" cy="5.8" r="1.3" fill="currentColor" fillOpacity="0.9" />
            </svg>
          </span>
          <span className="flex flex-col items-start leading-none pr-0.5">
            <span className="text-[11.5px] font-extrabold tracking-tight text-white">
              {isTeacherPortal ? "Faculty AI" : "GuruAI"}
            </span>
            <span className="text-[9.5px] font-semibold text-indigo-300 mt-0.5">
              {isTeacherPortal ? "Co-Pilot" : "Ask Doubt"}
            </span>
          </span>
        </motion.button>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: "100%" }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            style={{ zIndex: 10000 }}
            className="fixed inset-0 h-[100dvh] w-full flex flex-col bg-[#F5F6FA] dark:bg-[#0B0D14] text-slate-900 dark:text-slate-100"
          >
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.045] dark:opacity-[0.06]"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 12px 12px, currentColor 1.2px, transparent 0), radial-gradient(circle at 36px 36px, currentColor 1px, transparent 0)",
                backgroundSize: "48px 48px",
              }}
            />

            {/* Header */}
            <header className="relative z-10 shrink-0 h-16 px-4 bg-white/95 dark:bg-[#131622]/95 backdrop-blur-xl border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Back to workspace"
                  className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center transition-colors shrink-0"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <div
                  className={`w-9 h-9 rounded-2xl bg-gradient-to-tr ${
                    isTeacherPortal ? "from-rose-500 to-indigo-600" : "from-indigo-600 to-violet-500"
                  } text-white flex items-center justify-center shadow-sm shrink-0`}
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                      {isTeacherPortal ? "GuruAI Faculty Co-Pilot" : "GuruAI Mentor"}
                    </h2>
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {contextTag ||
                      (isTeacherPortal
                        ? "Synced with your rosters, doubts & quizzes"
                        : "Personalized to your profile, grades & syllabus")}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  handleStopStream();
                  setEscalateOpen(false);
                  setMessages([]);
                  setInput("");
                }}
                className="px-3 py-1.5 rounded-full bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-[11px] font-bold text-slate-600 dark:text-slate-300 transition-colors shrink-0"
              >
                New Chat
              </button>
            </header>

            {/* Chat Stream */}
            <div
              ref={scrollRef}
              className="relative z-10 flex-1 overflow-y-auto px-4 py-5 space-y-3.5 max-w-2xl w-full mx-auto"
            >
              {messages.map((msg, idx) => {
                const isUser = msg.sender === "user";
                const showAiActions =
                  !isUser &&
                  !msg.id.startsWith("welcome-") &&
                  !msg.streaming &&
                  !msg.escalated &&
                  Boolean(msg.sourceQuestion);

                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.18, delay: idx < 2 ? idx * 0.06 : 0 }}
                    className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed shadow-xs ${
                        isUser
                          ? isTeacherPortal
                            ? "bg-gradient-to-r from-rose-500 to-indigo-600 text-white rounded-br-md"
                            : "bg-indigo-600 text-white rounded-br-md"
                          : "bg-white dark:bg-[#171B2A] text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-white/10 rounded-bl-md"
                      }`}
                    >
                      {msg.badge && (
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider mb-2 ${
                            msg.escalated
                              ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                              : msg.mode === "EXAM_TRICK"
                              ? "bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300"
                              : isTeacherPortal
                              ? "bg-rose-50 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300"
                              : "bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300"
                          }`}
                        >
                          {msg.badge}
                        </span>
                      )}

                      {isUser ? (
                        <p className="whitespace-pre-wrap">{msg.text}</p>
                      ) : (
                        <FormattedMessage text={msg.text} streaming={msg.streaming} />
                      )}

                      {showAiActions && (
                        <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/10 flex items-center gap-2 flex-wrap">
                          {isTeacherPortal ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleCopyText(msg.id, msg.text)}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-[11px] font-bold transition-colors"
                              >
                                {copiedId === msg.id ? "✓ Copied" : "Copy Reply"}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpen(false);
                                  router.push("/teacher/doubts");
                                }}
                                className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[11px] font-bold transition-colors"
                              >
                                Open Doubt Desk →
                              </button>
                            </>
                          ) : (
                            <>
                              {msg.mode !== "EXAM_TRICK" ? (
                                <button
                                  type="button"
                                  disabled={loading}
                                  onClick={() => {
                                    setMode("EXAM_TRICK");
                                    sendDoubt(
                                      `Exam shortcut for: ${msg.sourceQuestion}`,
                                      "EXAM_TRICK"
                                    );
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-500/15 hover:bg-amber-100 text-amber-800 dark:text-amber-300 text-[11px] font-bold transition-colors"
                                >
                                  ⚡ Exam Shortcut
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={loading}
                                  onClick={() => {
                                    setMode("CONCEPT");
                                    sendDoubt(
                                      `Explain full concept for: ${msg.sourceQuestion}`,
                                      "CONCEPT"
                                    );
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold transition-colors"
                                >
                                  Full Concept
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => openEscalateDrawer(msg.sourceQuestion, msg.text)}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 text-[11px] font-bold transition-colors"
                              >
                                Send to Teacher →
                              </button>
                            </>
                          )}
                        </div>
                      )}

                      {msg.escalated && (
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            router.push("/dashboard/doubts");
                          }}
                          className="mt-3 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold shadow-xs"
                        >
                          <span>View in Doubt Desk →</span>
                        </button>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1 px-1">{msg.time}</span>
                  </motion.div>
                );
              })}

              {messages.length <= 2 && !loading && !escalateOpen && (
                <motion.div
                  key={`${portalRole}-${mode}`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="pt-2 space-y-2"
                >
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                    {isTeacherPortal
                      ? "Quick Faculty Prompts"
                      : mode === "EXAM_TRICK"
                      ? "⚡ Try an Exam Shortcut"
                      : "Personalized for you"}
                  </p>
                  {activeStarterChips.map((chip) => (
                    <motion.button
                      key={chip}
                      type="button"
                      whileTap={{ scale: 0.98 }}
                      onClick={() => sendDoubt(chip)}
                      className="w-full text-left px-4 py-3 rounded-2xl bg-white dark:bg-[#171B2A] hover:border-indigo-400 border border-slate-200/90 dark:border-white/10 shadow-xs flex items-center justify-between gap-3 transition-colors"
                    >
                      <span className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0 ${
                            mode === "EXAM_TRICK"
                              ? "bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300"
                              : isTeacherPortal
                              ? "bg-rose-50 dark:bg-rose-500/20 text-rose-600 dark:text-rose-300"
                              : "bg-indigo-50 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300"
                          }`}
                        >
                          {mode === "EXAM_TRICK" ? "⚡" : "✦"}
                        </span>
                        <span>{chip}</span>
                      </span>
                      <span className="text-slate-400 text-xs">→</span>
                    </motion.button>
                  ))}
                </motion.div>
              )}

              {loading && !hasActiveStream && (
                <div className="flex items-start">
                  <div className="px-4 py-3 rounded-2xl rounded-bl-md bg-white dark:bg-[#171B2A] border border-slate-200/80 dark:border-white/10 flex items-center gap-1.5 shadow-xs">
                    <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce [animation-delay:-0.2s]" />
                    <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce [animation-delay:-0.1s]" />
                    <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" />
                  </div>
                </div>
              )}
            </div>

            {/* STUDENT FACULTY ESCALATION DRAWER */}
            <AnimatePresence>
              {!isTeacherPortal && escalateOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 24 }}
                  className="relative z-20 shrink-0 bg-white dark:bg-[#161925] border-t-2 border-indigo-500/40 px-4 py-4 shadow-[0_-12px_36px_rgba(15,23,42,0.14)]"
                >
                  <div className="max-w-2xl mx-auto space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                          Direct Faculty Doubt Ticket
                        </span>
                        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                          Escalate to Your Teacher
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEscalateOpen(false)}
                        className="w-7 h-7 rounded-full bg-slate-100 dark:bg-white/10 text-xs font-bold text-slate-600 dark:text-slate-300"
                      >
                        ✕
                      </button>
                    </div>

                    {cohortsLoaded && cohorts.length === 0 ? (
                      <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2">
                        <span>Enroll in a subject first to assign a professor.</span>
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            router.push("/dashboard/catalog");
                          }}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold shrink-0"
                        >
                          Catalog →
                        </button>
                      </div>
                    ) : (
                      <div>
                        <label className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 block mb-1">
                          Send To (Subject &amp; Professor)
                        </label>
                        <select
                          value={selectedCohortKey}
                          onChange={(e) => setSelectedCohortKey(e.target.value)}
                          className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0D14] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                        >
                          {cohorts.map((c, i) => (
                            <option key={i} value={`${c.subjectId}:::${c.teacherId}`}>
                              {c.subjectName} — Prof. {c.teacherName}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <input
                      type="text"
                      value={escalateTitle}
                      onChange={(e) => setEscalateTitle(e.target.value)}
                      placeholder="Short doubt title..."
                      className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0D14] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                    />

                    <textarea
                      value={escalateDesc}
                      onChange={(e) => setEscalateDesc(e.target.value)}
                      rows={2}
                      placeholder="Describe what you want your teacher to explain..."
                      className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0D14] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs text-slate-900 dark:text-white resize-none focus:outline-none focus:border-indigo-500"
                    />

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEscalateOpen(false)}
                        className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-bold text-slate-600 dark:text-slate-300"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={
                          escalating ||
                          !escalateDesc.trim() ||
                          (cohortsLoaded && cohorts.length === 0)
                        }
                        onClick={submitFacultyEscalation}
                        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white text-xs font-extrabold shadow-sm"
                      >
                        {escalating ? "Creating Ticket..." : "Send to Faculty Desk →"}
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Bottom Mode Bar & Composer */}
            <div className="relative z-10 shrink-0 bg-white/95 dark:bg-[#131622]/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-white/10 px-3 sm:px-4 pt-2.5 pb-[max(14px,env(safe-area-inset-bottom))]">
              <div className="max-w-2xl mx-auto space-y-2">
                {!isTeacherPortal &&
                  !loading &&
                  !escalateOpen &&
                  lastUserMsg &&
                  lastAiMsg &&
                  lastAiMsg.mode !== mode &&
                  mode !== "FACULTY" && (
                    <button
                      type="button"
                      onClick={() =>
                        sendDoubt(
                          mode === "EXAM_TRICK"
                            ? `Give an exam shortcut for: ${lastUserMsg.text}`
                            : `Explain the full concept for: ${lastUserMsg.text}`,
                          mode
                        )
                      }
                      className="w-full text-left px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200/80 dark:border-amber-500/30 text-[11px] font-bold text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2"
                    >
                      <span className="truncate">
                        {mode === "EXAM_TRICK"
                          ? `⚡ Get Exam Shortcut for "${lastUserMsg.text}"`
                          : `Explain "${lastUserMsg.text}" as Academic Concept`}
                      </span>
                      <span className="shrink-0">Go →</span>
                    </button>
                  )}

                {/* Role-Specific Mode Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar">
                  {isTeacherPortal ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleModeButtonClick("TEACHER_COPILOT")}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-all ${
                          mode === "TEACHER_COPILOT"
                            ? "bg-rose-600 text-white shadow-xs"
                            : "bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        Lesson &amp; Quiz Studio
                      </button>
                      <button
                        type="button"
                        onClick={() => handleModeButtonClick("TEACHER_DOUBT_DRAFT")}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-all ${
                          mode === "TEACHER_DOUBT_DRAFT"
                            ? "bg-indigo-600 text-white shadow-xs"
                            : "bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        Draft Doubt Reply
                      </button>
                      <button
                        type="button"
                        onClick={() => handleModeButtonClick("TEACHER_CLASS_PULSE")}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-all ${
                          mode === "TEACHER_CLASS_PULSE"
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        Class Pulse
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleModeButtonClick("CONCEPT")}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-all ${
                          mode === "CONCEPT" && !escalateOpen
                            ? "bg-indigo-600 text-white shadow-xs"
                            : "bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        Academic Concept
                      </button>

                      <button
                        type="button"
                        onClick={() => handleModeButtonClick("EXAM_TRICK")}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-all ${
                          mode === "EXAM_TRICK" && !escalateOpen
                            ? "bg-amber-500 text-white shadow-xs"
                            : "bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        ⚡ Exam Shortcut
                      </button>

                      <button
                        type="button"
                        onClick={() => handleModeButtonClick("FACULTY")}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-all ${
                          escalateOpen
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        Escalate to Teacher
                      </button>
                    </>
                  )}
                </div>

                {/* Composer */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendDoubt(input);
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={inputPlaceholder}
                    className="flex-1 px-4 py-3 rounded-2xl bg-slate-100 dark:bg-[#0B0D14] border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
                  />

                  {loading ? (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      onClick={handleStopStream}
                      className="w-11 h-11 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shadow-md shrink-0"
                      aria-label="Stop generating"
                    >
                      <span className="w-3.5 h-3.5 rounded-xs bg-white" />
                    </motion.button>
                  ) : (
                    <motion.button
                      type="submit"
                      whileTap={{ scale: 0.92 }}
                      disabled={!input.trim()}
                      className={`w-11 h-11 rounded-2xl disabled:opacity-40 text-white flex items-center justify-center shadow-md shrink-0 ${
                        mode === "EXAM_TRICK"
                          ? "bg-amber-500 hover:bg-amber-600 shadow-amber-500/25"
                          : isTeacherPortal
                          ? "bg-rose-600 hover:bg-rose-500 shadow-rose-500/25"
                          : "bg-indigo-600 hover:bg-indigo-500 shadow-indigo-600/25"
                      }`}
                      aria-label="Send message"
                    >
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M13 5l7 7-7 7" />
                      </svg>
                    </motion.button>
                  )}
                </form>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
