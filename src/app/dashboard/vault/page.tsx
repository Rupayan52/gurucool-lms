"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { saveOfflineItem } from "@/lib/offline-vault";

interface VaultDeck {
  deckTitle: string;
  formulas: { name: string; expression: string; whenToUse: string }[];
  flashcards: { front: string; back: string; examTip: string }[];
}

export default function FormulaVaultPage() {
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const [syllabusTopics, setSyllabusTopics] = useState<any[]>([]);
  const [subject, setSubject] = useState("Physics");
  const [chapter, setChapter] = useState("Electrostatics & Gauss Law");
  const [notesContext, setNotesContext] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deck, setDeck] = useState<VaultDeck | null>(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [mastered, setMastered] = useState<number[]>([]);
  const [savedOffline, setSavedOffline] = useState(false);

  useEffect(() => {
    fetch("/api/ai/vault")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        if (Array.isArray(d.subjects) && d.subjects.length > 0) {
          setSubjects(d.subjects);
          setSubject(d.subjects[0].name);
        }
        if (Array.isArray(d.syllabusTopics) && d.syllabusTopics.length > 0) {
          setSyllabusTopics(d.syllabusTopics);
          setChapter(d.syllabusTopics[0].topicTitle);
          setNotesContext(d.syllabusTopics[0].notesSnippet || "");
        }
      })
      .catch(() => {});
  }, []);

  const buildDeck = async (customSubj?: string, customChap?: string, customNotes?: string) => {
    const s = customSubj ?? subject;
    const c = customChap ?? chapter;
    const n = customNotes ?? notesContext;

    setLoading(true);
    setError(null);
    setSavedOffline(false);
    setFlipped(false);
    setCardIndex(0);
    setMastered([]);

    try {
      const res = await fetch("/api/ai/vault", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: s, chapter: c, notesContext: n }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Could not generate Formula Vault.");
      else setDeck(data.deck);
    } catch {
      setError("Network error while building deck.");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveOffline = () => {
    if (!deck) return;
    const body = [
      "=== KEY FORMULAS & RULES ===",
      ...deck.formulas.map((f) => `• ${f.name}: ${f.expression} (${f.whenToUse})`),
      "",
      "=== REVISION FLASHCARDS ===",
      ...deck.flashcards.map((fc, i) => `Q${i + 1}: ${fc.front}\nAns: ${fc.back}`),
    ].join("\n");

    saveOfflineItem({
      category: "FORMULA",
      subject,
      title: deck.deckTitle,
      body,
    });
    setSavedOffline(true);
  };

  const activeCard = deck?.flashcards?.[cardIndex];

  return (
    <div className="min-h-full p-4 sm:p-6 lg:p-10 max-w-4xl mx-auto pb-28 space-y-6">
      <section className="rounded-3xl bg-gradient-to-br from-slate-950 via-violet-950 to-slate-950 text-white p-6 sm:p-7 border border-violet-400/25 shadow-[0_20px_50px_rgba(15,23,42,0.28)] space-y-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-500/20 border border-violet-400/30 text-violet-200 text-[10.5px] font-extrabold uppercase tracking-wider">
          Formula Vault &amp; 3D Flashcards
        </span>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
          Pocket Cheat Sheets &amp; Active Recall Cards
        </h1>
        <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
          Turn any syllabus chapter or professor&apos;s notes into crisp formula cards and 3D
          flip-flashcards—ready for offline commute revision.
        </p>
      </section>

      {/* Generator Controls */}
      <section className="rounded-3xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 space-y-4 shadow-sm">
        {syllabusTopics.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              1-Tap From Your Faculty Syllabus
            </p>
            <div className="flex items-center gap-2 overflow-x-auto hide-scrollbar pb-1">
              {syllabusTopics.slice(0, 8).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setSubject(t.subject);
                    setChapter(t.topicTitle);
                    setNotesContext(t.notesSnippet || "");
                    buildDeck(t.subject, t.topicTitle, t.notesSnippet || "");
                  }}
                  className="px-3 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-xs font-bold whitespace-nowrap shrink-0"
                >
                  {t.subject}: {t.topicTitle}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1">
              Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-sm font-semibold text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1">
              Chapter / Concept
            </label>
            <input
              type="text"
              value={chapter}
              onChange={(e) => setChapter(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-sm font-semibold text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-xs font-bold text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={() => buildDeck()}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white text-xs sm:text-sm font-extrabold shadow-md disabled:opacity-50"
        >
          {loading ? "Extracting Formulas & Building Cards..." : "✦ Generate Formula Sheet & Flashcards →"}
        </button>
      </section>

      {/* Active 3D Flashcard + Formula Sheet */}
      {deck && (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-lg font-black text-slate-900 dark:text-white">{deck.deckTitle}</h2>
            <button
              type="button"
              onClick={handleSaveOffline}
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold shadow-xs"
            >
              {savedOffline ? "✓ Saved Offline" : "Save Deck Offline"}
            </button>
          </div>

          {/* Interactive 3D Flip Card */}
          {activeCard && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                <span>
                  Flashcard {cardIndex + 1} of {deck.flashcards.length} (Tap card to flip)
                </span>
                <span>{mastered.length} mastered</span>
              </div>

              <div style={{ perspective: 1200 }}>
                <motion.div
                  onClick={() => setFlipped((f) => !f)}
                  animate={{ rotateY: flipped ? 180 : 0 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  style={{ transformStyle: "preserve-3d" }}
                  className="relative min-h-[220px] rounded-3xl cursor-pointer select-none"
                >
                  {/* Front */}
                  <div
                    style={{ backfaceVisibility: "hidden" }}
                    className="absolute inset-0 rounded-3xl bg-white dark:bg-[#161B2B] border-2 border-indigo-200 dark:border-indigo-500/30 p-6 sm:p-8 flex flex-col justify-between shadow-md"
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
                      Question • Tap to Reveal
                    </span>
                    <p className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white leading-snug">
                      {activeCard.front}
                    </p>
                    <span className="text-xs font-bold text-slate-400">Flip for answer ↻</span>
                  </div>

                  {/* Back */}
                  <div
                    style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
                    className="absolute inset-0 rounded-3xl bg-slate-950 text-white border-2 border-emerald-400/40 p-6 sm:p-8 flex flex-col justify-between shadow-lg"
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-300">
                      Answer
                    </span>
                    <p className="text-base sm:text-lg font-bold text-white leading-relaxed">
                      {activeCard.back}
                    </p>
                    {activeCard.examTip && (
                      <p className="text-xs text-amber-300 font-semibold">
                        ✦ {activeCard.examTip}
                      </p>
                    )}
                  </div>
                </motion.div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setFlipped(false);
                    setCardIndex((i) => (i - 1 + deck.flashcards.length) % deck.flashcards.length);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-bold"
                >
                  ← Previous
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!mastered.includes(cardIndex)) setMastered((m) => [...m, cardIndex]);
                    setFlipped(false);
                    setCardIndex((i) => (i + 1) % deck.flashcards.length);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold"
                >
                  ✓ Got It! Next
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFlipped(false);
                    setCardIndex((i) => (i + 1) % deck.flashcards.length);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-bold"
                >
                  Review Again →
                </button>
              </div>
            </div>
          )}

          {/* Formula Cheat Sheet */}
          {deck.formulas.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
                Key Formulas &amp; Laws
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {deck.formulas.map((f, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-4 space-y-1.5"
                  >
                    <p className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
                      {f.name}
                    </p>
                    <p className="font-mono text-sm font-black text-slate-900 dark:text-white bg-slate-50 dark:bg-black/30 px-3 py-2 rounded-xl">
                      {f.expression}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{f.whenToUse}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
