"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  getOfflineItems,
  OfflineNoteItem,
  removeOfflineItem,
} from "@/lib/offline-vault";

export default function OfflineRevisionPage() {
  const [items, setItems] = useState<OfflineNoteItem[]>([]);
  const [filter, setFilter] = useState<"ALL" | OfflineNoteItem["category"]>("ALL");
  const [search, setSearch] = useState("");
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    setItems(getOfflineItems());
    if (typeof navigator !== "undefined") setIsOnline(navigator.onLine);
    const onNet = () => setIsOnline(navigator.onLine);
    window.addEventListener("online", onNet);
    window.addEventListener("offline", onNet);
    return () => {
      window.removeEventListener("online", onNet);
      window.removeEventListener("offline", onNet);
    };
  }, []);

  const filtered = items.filter((item) => {
    if (filter !== "ALL" && item.category !== filter) return false;
    if (
      search.trim() &&
      !item.title.toLowerCase().includes(search.toLowerCase()) &&
      !item.body.toLowerCase().includes(search.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="min-h-full p-4 sm:p-6 lg:p-10 max-w-4xl mx-auto pb-28 space-y-6">
      <section className="rounded-3xl bg-slate-950 text-white p-6 sm:p-7 border border-white/15 shadow-lg flex items-start justify-between gap-4 flex-wrap">
        <div className="space-y-1.5">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider ${
              isOnline
                ? "bg-emerald-500/20 text-emerald-300"
                : "bg-amber-500/20 text-amber-300"
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-current" />
            {isOnline ? "Online • Auto-Synced to Device" : "Offline Mode • Reading Local Vault"}
          </span>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Offline Revision Vault
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
            Every GuruLens solution, Formula Vault deck, Disha roadmap, and Focus scratchpad you
            save stays available even in airplane mode or zero-signal commutes.
          </p>
        </div>
        <div className="px-4 py-2.5 rounded-2xl bg-white/10 text-right">
          <p className="text-[10px] font-bold uppercase text-slate-300">Saved Items</p>
          <p className="text-2xl font-black">{items.length}</p>
        </div>
      </section>

      <div className="flex items-center gap-2 overflow-x-auto hide-scrollbar">
        {(
          [
            { id: "ALL", label: "All Saved" },
            { id: "LENS", label: "GuruLens Scans" },
            { id: "FORMULA", label: "Formulas & Cards" },
            { id: "ROADMAP", label: "Disha Plans" },
            { id: "NOTE", label: "Focus Notes" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`px-3.5 py-2 rounded-full text-xs font-extrabold whitespace-nowrap ${
              filter === t.id
                ? "bg-indigo-600 text-white"
                : "bg-white dark:bg-[#151926] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search saved formulas, scans, and notes offline..."
        className="w-full px-4 py-3 rounded-2xl bg-white dark:bg-[#151926] border border-slate-200 dark:border-white/10 text-xs sm:text-sm text-slate-900 dark:text-white"
      />

      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#151926] border border-slate-200 dark:border-white/10 p-8 text-center space-y-3">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            Nothing saved in this category yet
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Tap &ldquo;Save Offline&rdquo; on any GuruLens scan, Formula Vault deck, Disha
            roadmap, or Focus Studio scratchpad to build your offline study pack.
          </p>
          <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
            <Link href="/dashboard/lens" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-extrabold">
              Open GuruLens
            </Link>
            <Link href="/dashboard/vault" className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-extrabold">
              Open Formula Vault
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="rounded-3xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-5 space-y-3 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-[10px] font-extrabold uppercase">
                    {item.category} • {item.subject}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {new Date(item.savedAt).toLocaleDateString()}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setItems(removeOfflineItem(item.id))}
                  className="text-xs font-bold text-rose-500 hover:underline"
                >
                  Remove
                </button>
              </div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                {item.title}
              </h3>
              <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed bg-slate-50 dark:bg-black/25 p-3.5 rounded-2xl">
                {item.body}
              </pre>
              {item.examTip && (
                <p className="text-xs font-bold text-amber-700 dark:text-amber-300">
                  ⚡ {item.examTip}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
