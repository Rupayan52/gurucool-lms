"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";

type BuddyMode = "CONCEPT" | "EXAM_TRICK" | "FACULTY";

interface ChatMessage {
  id: string;
  sender: "ai" | "user";
  text: string;
  time: string;
  badge?: string;
  escalated?: boolean;
  streaming?: boolean;
}

const STARTER_CHIPS = [
  "Explain the Nernst equation in plain English",
  "Summarize 1st & 2nd Laws of Thermodynamics",
  "Give me a quick 15-minute revision plan for today",
];

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function FloatingAiBuddy() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<BuddyMode>("CONCEPT");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isStudentPortal = pathname?.startsWith("/dashboard");
  const isHiddenRoute =
    pathname?.startsWith("/dashboard/forum") || pathname?.startsWith("/dashboard/profile");

  useEffect(() => {
    const onOpenBuddy = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      setOpen(true);
      if (detail?.prompt && typeof detail.prompt === "string") {
        setTimeout(() => {
          sendDoubt(detail.prompt, "CONCEPT");
        }, 180);
      }
    };
    window.addEventListener("open-guru-ai", onOpenBuddy);
    return () => window.removeEventListener("open-guru-ai", onOpenBuddy);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (open && messages.length === 0) {
      const t = nowTime();
      setMessages([
        {
          id: "welcome-1",
          sender: "ai",
          text: "Hey there! Welcome to GuruAI.",
          time: t,
        },
        {
          id: "welcome-2",
          sender: "ai",
          text: "Ask me any formula, concept, or tough homework question. If it needs your teacher's personal attention, I'll route it straight to your Faculty Resolution queue.",
          time: t,
        },
      ]);
    }
  }, [open, messages.length]);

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
  }, [messages, loading, open]);

  if (!isStudentPortal) return null;

  const sendDoubt = async (rawText: string, overrideMode?: BuddyMode) => {
    const cleanQ = rawText.trim();
    if (!cleanQ || loading) return;

    const activeMode = overrideMode || mode;
    const timestamp = nowTime();
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: "user",
      text: cleanQ,
      time: timestamp,
    };

    const recentHistory = messages
      .filter((m) => !m.id.startsWith("welcome-") && !m.streaming && m.text.trim())
      .slice(-4)
      .map((m) => ({ sender: m.sender, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    const shouldStream = activeMode !== "FACULTY";

    try {
      const res = await fetch("/api/ai/doubt-triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: cleanQ,
          mode: activeMode,
          history: recentHistory,
          stream: shouldStream,
        }),
      });

      const contentType = res.headers.get("content-type") || "";

      // STREAMING NDJSON PATH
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
              if (evt.type === "chunk" && evt.delta) {
                if (!createdBubble) {
                  createdBubble = true;
                  setMessages((prev) => [
                    ...prev,
                    {
                      id: aiMsgId,
                      sender: "ai",
                      text: evt.delta,
                      time: nowTime(),
                      badge: "Instant AI Resolution",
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
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === aiMsgId ? { ...m, streaming: false, time: nowTime() } : m
                  )
                );
              }
            } catch {
              // Ignore malformed partial line
            }
          }
        }

        if (!createdBubble) {
          setMessages((prev) => [
            ...prev,
            {
              id: aiMsgId,
              sender: "ai",
              text: "I'm ready! Could you share a bit more detail on the question?",
              time: nowTime(),
              badge: "Instant AI Resolution",
            },
          ]);
        } else {
          setMessages((prev) =>
            prev.map((m) => (m.id === aiMsgId ? { ...m, streaming: false } : m))
          );
        }
        return;
      }

      // STANDARD JSON PATH (Faculty Escalation or Error)
      const data = await res.json();
      if (res.ok) {
        const isEscalated = data.status === "ESCALATED_TO_FACULTY";
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            sender: "ai",
            text: data.aiAnswer,
            time: nowTime(),
            badge: isEscalated ? "Escalated to Faculty" : "Instant AI Resolution",
            escalated: isEscalated,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            sender: "ai",
            text: data.error || "I couldn't reach the study engine right now. Please try again in a moment.",
            time: nowTime(),
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          sender: "ai",
          text: "Looks like your connection blipped. Check your network and tap send again.",
          time: nowTime(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const hasActiveStream = messages.some((m) => m.streaming);

  return (
    <>
      {!isHiddenRoute && !open && (
        <motion.button
          type="button"
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.92 }}
          onClick={() => setOpen(true)}
          aria-label="Open GuruAI Study Mentor"
          style={{ zIndex: 85 }}
          className="fixed bottom-[86px] right-4 sm:bottom-6 sm:right-6 flex items-center gap-2 rounded-full bg-gradient-to-tr from-indigo-600 via-violet-600 to-indigo-500 text-white p-3.5 sm:px-4 sm:py-3 shadow-[0_12px_32px_rgba(79,70,229,0.45)] border-2 border-white/80 dark:border-indigo-300/40"
        >
          <span className="relative flex items-center justify-center w-6 h-6">
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-indigo-600" />
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z"
              />
            </svg>
          </span>
          <span className="hidden sm:inline text-xs font-extrabold tracking-tight pr-0.5">
            GuruAI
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
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 text-white flex items-center justify-center shadow-sm shrink-0">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                      GuruAI Mentor
                    </h2>
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    24/7 Doubts • Auto-escalates to faculty
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setInput("");
                }}
                className="px-3 py-1.5 rounded-full bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-[11px] font-bold text-slate-600 dark:text-slate-300 transition-colors shrink-0"
              >
                New Chat
              </button>
            </header>

            <div
              ref={scrollRef}
              className="relative z-10 flex-1 overflow-y-auto px-4 py-5 space-y-3.5 max-w-2xl w-full mx-auto"
            >
              {messages.map((msg, idx) => {
                const isUser = msg.sender === "user";
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.2, delay: idx < 2 ? idx * 0.08 : 0 }}
                    className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`max-w-[86%] rounded-2xl px-4 py-3 text-[13.5px] leading-relaxed shadow-xs ${
                        isUser
                          ? "bg-indigo-600 text-white rounded-br-md"
                          : "bg-white dark:bg-[#171B2A] text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-white/10 rounded-bl-md"
                      }`}
                    >
                      {msg.badge && (
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider mb-2 ${
                            msg.escalated
                              ? "bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300"
                              : "bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300"
                          }`}
                        >
                          {msg.badge}
                        </span>
                      )}
                      <p className="whitespace-pre-wrap">
                        {msg.text}
                        {msg.streaming && (
                          <span className="inline-block w-1.5 h-3.5 ml-1 align-middle bg-indigo-500 animate-pulse rounded-xs" />
                        )}
                      </p>

                      {msg.escalated && (
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            router.push("/dashboard/doubts");
                          }}
                          className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                          <span>Open Faculty Doubt Queue →</span>
                        </button>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1 px-1">{msg.time}</span>
                  </motion.div>
                );
              })}

              {messages.length <= 2 && !loading && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.18 }}
                  className="pt-2 space-y-2"
                >
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
                    Try asking right now
                  </p>
                  {STARTER_CHIPS.map((chip) => (
                    <motion.button
                      key={chip}
                      type="button"
                      whileTap={{ scale: 0.98 }}
                      onClick={() => sendDoubt(chip)}
                      className="w-full text-left px-4 py-3 rounded-2xl bg-white dark:bg-[#171B2A] hover:border-indigo-400 border border-slate-200/90 dark:border-white/10 shadow-xs flex items-center justify-between gap-3 transition-colors"
                    >
                      <span className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
                        <span className="w-5 h-5 rounded-full bg-indigo-50 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 flex items-center justify-center text-[11px] font-extrabold shrink-0">
                          ✓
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

            <div className="relative z-10 shrink-0 bg-white/95 dark:bg-[#131622]/95 backdrop-blur-xl border-t border-slate-200/80 dark:border-white/10 px-3 sm:px-4 pt-2.5 pb-[max(14px,env(safe-area-inset-bottom))]">
              <div className="max-w-2xl mx-auto space-y-2.5">
                <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar">
                  {(
                    [
                      { id: "CONCEPT", label: "Academic Concept" },
                      { id: "EXAM_TRICK", label: "Exam Shortcut" },
                      { id: "FACULTY", label: "Escalate to Teacher" },
                    ] as const
                  ).map((m) => {
                    const active = mode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMode(m.id)}
                        className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-all ${
                          active
                            ? "bg-indigo-600 text-white shadow-xs"
                            : "bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>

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
                    placeholder='Try "Explain Nernst equation" or "I need notes"...'
                    className="flex-1 px-4 py-3 rounded-2xl bg-slate-100 dark:bg-[#0B0D14] border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
                  />
                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.92 }}
                    disabled={loading || !input.trim()}
                    className="w-11 h-11 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white flex items-center justify-center shadow-md shadow-indigo-600/25 shrink-0"
                    aria-label="Send doubt"
                  >
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M13 5l7 7-7 7" />
                    </svg>
                  </motion.button>
                </form>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
