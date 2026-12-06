"use client";

import React, { useState } from "react";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";

const QUICK_PROMPTS = [
  "Explain the Nernst equation simply",
  "Summarize 1st & 2nd Laws of Thermodynamics",
  "Help me revise a tough assignment question",
];

export function FloatingAiBuddy() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState<{ aiAnswer: string; status: string; question: string } | null>(null);
  const [error, setError] = useState("");

  // Show only inside Student workspace, and hide on Course Hubs (/dashboard/forum) so it never covers chat input
  const isStudentPortal = pathname?.startsWith("/dashboard");
  const isChatRoute = pathname?.startsWith("/dashboard/forum");
  if (!isStudentPortal || isChatRoute) return null;

  const askBuddy = async (promptText: string) => {
    const cleanQ = promptText.trim();
    if (!cleanQ) return;
    setQuestion(cleanQ);
    setLoading(true);
    setError("");
    setReply(null);

    try {
      const res = await fetch("/api/ai/doubt-triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: cleanQ }),
      });
      const data = await res.json();
      if (res.ok) {
        setReply({
          question: cleanQ,
          aiAnswer: data.aiAnswer,
          status: data.status,
        });
        setQuestion("");
      } else {
        setError(data.error || "Could not process your doubt right now.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating Orb Button — positioned cleanly above the mobile bottom tab bar */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open GuruCool AI Study Buddy"
        className="fixed bottom-24 right-4 sm:bottom-6 sm:right-6 z-[75] group flex items-center gap-2 rounded-full bg-gradient-to-tr from-indigo-600 via-violet-600 to-indigo-500 text-white p-3.5 sm:px-4 sm:py-3 shadow-[0_12px_32px_rgba(79,70,229,0.42)] border border-white/25 hover:scale-105 active:scale-95 transition-all"
      >
        <span className="relative flex items-center justify-center w-6 h-6">
          <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z"
            />
          </svg>
        </span>
        <span className="hidden sm:inline text-xs font-extrabold tracking-tight pr-0.5">
          Ask GuruAI
        </span>
      </button>

      {/* Slide-Up AI Study Buddy Sheet */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[95] bg-slate-950/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 40, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 30, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 360, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg rounded-t-[28px] sm:rounded-[28px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            >
              {/* Header */}
              <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-indigo-50/60 dark:bg-indigo-950/30">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white leading-tight">
                      GuruAI Study Buddy
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Instant doubts • Auto-escalates to faculty when needed
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="w-8 h-8 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center justify-center text-sm font-bold"
                >
                  ✕
                </button>
              </div>

              {/* Body */}
              <div className="p-5 space-y-4 max-h-[65vh] overflow-y-auto">
                {!reply && !loading && (
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Quick Doubts to Try
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {QUICK_PROMPTS.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => askBuddy(chip)}
                          className="text-left text-xs font-semibold px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {loading && (
                  <div className="p-5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/50 flex items-center gap-3">
                    <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 animate-ping" />
                    <span className="text-xs sm:text-sm font-semibold text-indigo-700 dark:text-indigo-300">
                      Analyzing your concept and checking syllabus notes...
                    </span>
                  </div>
                )}

                {error && (
                  <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300">
                    {error}
                  </div>
                )}

                {reply && (
                  <div className="space-y-3">
                    <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      “{reply.question}”
                    </div>
                    <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/35 border border-indigo-200/80 dark:border-indigo-800/50 space-y-2">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-indigo-600 text-white">
                        {reply.status === "RESOLVED_BY_AI"
                          ? "Instant AI Resolution"
                          : "Escalated to Faculty Queue"}
                      </span>
                      <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                        {reply.aiAnswer}
                      </p>
                    </div>
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    askBuddy(question);
                  }}
                  className="flex items-center gap-2 pt-1"
                >
                  <input
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Ask any formula, concept, or doubt..."
                    className="flex-1 px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={loading || !question.trim()}
                    className="px-4 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white font-bold text-xs sm:text-sm transition-colors flex-shrink-0"
                  >
                    Ask
                  </button>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
