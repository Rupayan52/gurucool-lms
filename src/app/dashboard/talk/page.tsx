"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";

type TalkMode = "TUTOR" | "VIVA";
type VoiceState = "IDLE" | "LISTENING" | "THINKING" | "SPEAKING";

interface ChatBubble {
  role: "user" | "assistant";
  text: string;
  score?: number | null;
  feedback?: string;
}

export default function GuruTalkPage() {
  const [mode, setMode] = useState<TalkMode>("TUTOR");
  const [voiceState, setVoiceState] = useState<VoiceState>("IDLE");
  const [subject, setSubject] = useState("Chemistry");
  const [vivaTopic, setVivaTopic] = useState("Chemical Kinetics & Reaction Rates");
  const [inputText, setInputText] = useState("");
  const [transcriptLive, setTranscriptLive] = useState("");
  const [messages, setMessages] = useState<ChatBubble[]>([]);
  const [vivaQuestionNum, setVivaQuestionNum] = useState(1);
  const [vivaScores, setVivaScores] = useState<number[]>([]);
  const [vivaCompleted, setVivaCompleted] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRec) {
      setSpeechSupported(true);
      const rec = new SpeechRec();
      rec.lang = "en-IN";
      rec.interimResults = true;
      rec.continuous = false;

      rec.onresult = (event: any) => {
        let combined = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          combined += event.results[i][0].transcript;
        }
        setTranscriptLive(combined);
        if (event.results[event.results.length - 1]?.isFinal) {
          setTranscriptLive("");
          sendTurn(combined.trim());
        }
      };

      rec.onerror = () => {
        setVoiceState("IDLE");
        setTranscriptLive("");
      };

      rec.onend = () => {
        setVoiceState((prev) => (prev === "LISTENING" ? "IDLE" : prev));
      };

      recognitionRef.current = rec;
    }

    return () => {
      try {
        window.speechSynthesis?.cancel();
        recognitionRef.current?.stop();
      } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const speakText = (text: string) => {
    if (typeof window === "undefined" || voiceMuted || !window.speechSynthesis) {
      setVoiceState("IDLE");
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "en-IN";
      utter.rate = 1.04;
      utter.onstart = () => setVoiceState("SPEAKING");
      utter.onend = () => setVoiceState("IDLE");
      utter.onerror = () => setVoiceState("IDLE");
      window.speechSynthesis.speak(utter);
    } catch {
      setVoiceState("IDLE");
    }
  };

  const toggleListening = () => {
    setError(null);
    if (!recognitionRef.current) {
      setError("Voice mic isn't supported in this browser—type your message below.");
      return;
    }
    if (voiceState === "LISTENING") {
      try {
        recognitionRef.current.stop();
      } catch {}
      setVoiceState("IDLE");
      return;
    }
    try {
      window.speechSynthesis?.cancel();
      setTranscriptLive("");
      setVoiceState("LISTENING");
      recognitionRef.current.start();
    } catch {
      setVoiceState("IDLE");
    }
  };

  const sendTurn = async (textToSend: string, forceStartViva = false) => {
    if (!forceStartViva && !textToSend.trim()) return;
    setError(null);
    setVoiceState("THINKING");

    const nextHistory: ChatBubble[] = forceStartViva
      ? []
      : [...messages, { role: "user", text: textToSend.trim() }];

    if (!forceStartViva) {
      setMessages(nextHistory);
      setInputText("");
    }

    try {
      const res = await fetch("/api/ai/talk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          subject,
          topic: vivaTopic,
          message: forceStartViva ? "" : textToSend.trim(),
          history: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          questionNumber: forceStartViva ? 1 : vivaQuestionNum,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "GuruTalk could not respond.");
        setVoiceState("IDLE");
        return;
      }

      if (data.mode === "VIVA" && data.turn) {
        const t = data.turn;
        if (typeof t.score === "number") {
          setVivaScores((prev) => [...prev, t.score]);
        }
        setVivaCompleted(Boolean(t.completed));
        if (!t.completed) {
          setVivaQuestionNum((n) => (forceStartViva ? 2 : n + 1));
        }
        setMessages((prev) => [
          ...prev,
          { role: "assistant", text: t.reply, score: t.score, feedback: t.feedback },
        ]);
        speakText(t.reply);
      } else {
        setMessages((prev) => [...prev, { role: "assistant", text: data.reply }]);
        speakText(data.reply);
      }
    } catch {
      setError("Network error. Please retry.");
      setVoiceState("IDLE");
    }
  };

  const startOralViva = () => {
    setMode("VIVA");
    setMessages([]);
    setVivaScores([]);
    setVivaCompleted(false);
    setVivaQuestionNum(1);
    sendTurn("", true);
  };

  const avgVivaScore =
    vivaScores.length > 0
      ? (vivaScores.reduce((a, b) => a + b, 0) / vivaScores.length).toFixed(1)
      : null;

  return (
    <div className="min-h-full p-4 sm:p-6 lg:p-10 max-w-4xl mx-auto pb-28 space-y-6">
      {/* Voice Orb Stage */}
      <section className="relative rounded-3xl bg-slate-950 text-white p-6 sm:p-8 overflow-hidden border border-indigo-400/25 shadow-[0_22px_54px_rgba(15,23,42,0.3)]">
        <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full bg-indigo-600/25 blur-3xl" />

        <div className="relative z-10 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/20 border border-violet-400/30 text-violet-200 text-[10.5px] font-extrabold uppercase tracking-wider">
              GuruTalk • Hands-Free Voice AI
            </span>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight mt-1.5">
              {mode === "VIVA" ? "Live Oral Viva Simulator" : "Voice Mentor Studio"}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => {
              setVoiceMuted((m) => !m);
              if (!voiceMuted) window.speechSynthesis?.cancel();
            }}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-extrabold"
          >
            {voiceMuted ? "🔇 Voice Muted" : "🔊 Voice On"}
          </button>
        </div>

        {/* Mode Switch */}
        <div className="relative z-10 mt-5 grid grid-cols-2 gap-2 p-1 rounded-2xl bg-white/10 max-w-md">
          <button
            type="button"
            onClick={() => {
              setMode("TUTOR");
              setMessages([]);
              setVivaCompleted(false);
            }}
            className={`py-2 rounded-xl text-xs font-extrabold transition-all ${
              mode === "TUTOR" ? "bg-white text-slate-950 shadow-sm" : "text-slate-300"
            }`}
          >
            24/7 Voice Tutor
          </button>
          <button
            type="button"
            onClick={startOralViva}
            className={`py-2 rounded-xl text-xs font-extrabold transition-all ${
              mode === "VIVA" ? "bg-white text-slate-950 shadow-sm" : "text-slate-300"
            }`}
          >
            4-Q Oral Viva Test
          </button>
        </div>

        {/* Viva Topic Controls */}
        {mode === "VIVA" && (
          <div className="relative z-10 mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-xs font-bold text-white placeholder:text-slate-400"
            />
            <input
              type="text"
              value={vivaTopic}
              onChange={(e) => setVivaTopic(e.target.value)}
              placeholder="Viva Topic"
              className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-xs font-bold text-white placeholder:text-slate-400"
            />
            <button
              type="button"
              onClick={startOralViva}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold"
            >
              Start / Restart Viva
            </button>
          </div>
        )}

        {/* Animated Central Acoustic Orb */}
        <div className="relative z-10 py-8 flex flex-col items-center justify-center gap-4">
          <motion.button
            type="button"
            onClick={toggleListening}
            animate={{
              scale:
                voiceState === "LISTENING"
                  ? [1, 1.12, 1]
                  : voiceState === "SPEAKING"
                  ? [1, 1.07, 0.98, 1.05, 1]
                  : 1,
            }}
            transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
            className={`w-28 h-28 rounded-full flex items-center justify-center shadow-[0_0_50px_rgba(99,102,241,0.5)] border-2 transition-colors ${
              voiceState === "LISTENING"
                ? "bg-gradient-to-br from-rose-500 to-amber-500 border-rose-200"
                : voiceState === "SPEAKING"
                ? "bg-gradient-to-br from-emerald-500 to-cyan-500 border-emerald-200"
                : voiceState === "THINKING"
                ? "bg-gradient-to-br from-amber-500 to-violet-600 border-amber-200"
                : "bg-gradient-to-br from-indigo-600 via-violet-600 to-sky-500 border-indigo-300/60"
            }`}
          >
            <svg className="w-11 h-11 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path strokeLinecap="round" d="M5 11a7 7 0 0014 0M12 18v3M8 21h8" />
            </svg>
          </motion.button>

          <div className="text-center space-y-1">
            <p className="text-sm font-extrabold text-white">
              {voiceState === "LISTENING"
                ? "Listening... Speak clearly now"
                : voiceState === "THINKING"
                ? "GuruTalk is thinking..."
                : voiceState === "SPEAKING"
                ? "Speaking answer aloud..."
                : speechSupported
                ? "Tap the orb to speak in English or Hinglish"
                : "Type your question or viva answer below"}
            </p>
            {transcriptLive && (
              <p className="text-xs italic text-cyan-300">&ldquo;{transcriptLive}&rdquo;</p>
            )}
          </div>
        </div>
      </section>

      {/* Viva Scorecard Banner */}
      {mode === "VIVA" && avgVivaScore && (
        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase text-emerald-700 dark:text-emerald-300">
              {vivaCompleted ? "Oral Viva Complete" : "Live Viva Score"}
            </p>
            <p className="text-lg font-black text-emerald-950 dark:text-white">
              Average Clarity &amp; Accuracy: {avgVivaScore} / 10
            </p>
          </div>
          {vivaCompleted && (
            <button
              type="button"
              onClick={startOralViva}
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold"
            >
              Try New Viva
            </button>
          )}
        </div>
      )}

      {/* Conversation Transcript */}
      <section className="rounded-3xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-5 space-y-4 shadow-sm">
        {messages.length === 0 ? (
          <div className="text-center py-6 space-y-3">
            <p className="text-sm font-extrabold text-slate-900 dark:text-white">
              Try asking out loud or tapping a starter:
            </p>
            <div className="flex items-center justify-center gap-2 flex-wrap">
              {[
                "Explain Lenz's Law in 30 seconds",
                "Give me a quick trick to remember hybridisation",
                "Difference between mitosis and meiosis",
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => sendTurn(sample)}
                  className="px-3.5 py-2 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-xs font-bold hover:bg-indigo-100"
                >
                  “{sample}”
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[86%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed ${
                    m.role === "user"
                      ? "bg-indigo-600 text-white font-semibold"
                      : "bg-slate-100 dark:bg-white/[0.06] text-slate-900 dark:text-slate-100"
                  }`}
                >
                  {typeof m.score === "number" && (
                    <span className="inline-block mb-1.5 px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                      Viva Score: {m.score}/10
                    </span>
                  )}
                  <p>{m.text}</p>
                  {m.feedback && (
                    <p className="text-[11px] text-indigo-600 dark:text-indigo-300 font-bold mt-1.5">
                      Tip: {m.feedback}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-xs font-bold text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendTurn(inputText);
          }}
          className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-white/10"
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              mode === "VIVA"
                ? "Speak or type your oral viva answer..."
                : "Ask anything by voice or text..."
            }
            className="flex-1 px-4 py-3 rounded-2xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={voiceState === "THINKING" || !inputText.trim()}
            className="px-5 py-3 rounded-2xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-extrabold disabled:opacity-45"
          >
            Send →
          </button>
        </form>
      </section>
    </div>
  );
}
