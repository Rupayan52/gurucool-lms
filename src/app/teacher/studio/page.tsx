"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

export default function LiveBroadcastStudioPage() {
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [teacherName, setTeacherName] = useState("Faculty");
  const [openDoubts, setOpenDoubts] = useState<any[]>([]);
  const [roomUrl, setRoomUrl] = useState<string>("");
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/teacher/curriculum").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/teacher/profile").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/doubts?role=teacher").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([curr, prof, dbt]) => {
        if (curr?.subjects?.length) {
          setSubjects(curr.subjects);
          setSelectedSubject(curr.subjects[0].name);
        }
        if (prof?.teacher?.name) setTeacherName(prof.teacher.name);
        if (dbt?.doubts) {
          setOpenDoubts(dbt.doubts.filter((d: any) => d.status !== "RESOLVED"));
        }
      })
      .catch(() => {});
  }, []);

  const launchInstantRoom = () => {
    const cleanSubj = (selectedSubject || "Class").replace(/[^a-zA-Z0-9]/g, "");
    const room = `GuruCool${cleanSubj}${Date.now().toString().slice(-5)}`;
    const jitsiParams = [
      "config.prejoinPageEnabled=false",
      "config.startWithAudioMuted=false",
      "config.startWithVideoMuted=false",
      "userInfo.displayName=" + encodeURIComponent(`Prof. ${teacherName}`),
    ].join("&");
    setRoomUrl(`https://meet.ffmuc.net/${room}#${jitsiParams}`);
  };

  return (
    <div className="min-h-full p-4 sm:p-6 lg:p-10 max-w-5xl mx-auto pb-28 space-y-6">
      <section className="rounded-3xl bg-slate-950 text-white p-6 sm:p-7 border border-indigo-400/20 shadow-xl flex items-start justify-between gap-4 flex-wrap">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-400/30 text-rose-200 text-[10.5px] font-extrabold uppercase tracking-wider">
            ● Live Jitsi Broadcast Studio
          </span>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Instant Classroom &amp; Live Doubt Deck
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
            Start a zero-login Jitsi broadcast room in one tap while monitoring your real open
            student doubts side-by-side.
          </p>
        </div>

        <Link
          href="/teacher/live-classes"
          className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-extrabold"
        >
          Scheduled Classes →
        </Link>
      </section>

      <section className="rounded-3xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="flex items-end gap-3 flex-wrap">
          <div className="flex-1 min-w-[200px]">
            <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 block mb-1.5">
              Select Subject Batch
            </label>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-sm font-bold text-slate-900 dark:text-white"
            >
              {subjects.length === 0 && <option value="Live Session">General Live Session</option>}
              {subjects.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={launchInstantRoom}
            className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-extrabold shadow-md"
          >
            {roomUrl ? "Start Fresh Room" : "Go Live Now (Jitsi) →"}
          </button>
          {roomUrl && (
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(roomUrl.split("#")[0]);
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 2000);
              }}
              className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-extrabold"
            >
              {copiedLink ? "✓ Link Copied" : "Copy Join Link"}
            </button>
          )}
        </div>

        {roomUrl && (
          <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 bg-black h-[460px]">
            <iframe
              src={roomUrl}
              allow="camera; microphone; fullscreen; display-capture; autoplay"
              className="w-full h-full border-0"
              title="GuruCool Live Studio"
            />
          </div>
        )}
      </section>

      <section className="rounded-3xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 space-y-3 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            Live Open Student Doubts ({openDoubts.length})
          </h2>
          <Link href="/teacher/doubts" className="text-xs font-extrabold text-indigo-600 hover:underline">
            Open Full Queue →
          </Link>
        </div>

        {openDoubts.length === 0 ? (
          <p className="text-xs text-slate-500 py-3">
            Zero pending doubts right now—all student questions are resolved!
          </p>
        ) : (
          <div className="space-y-2.5">
            {openDoubts.slice(0, 5).map((d: any) => (
              <div
                key={d.id}
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-black/25 border border-slate-200/70 dark:border-white/10 flex items-start justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
                    {d.studentName || "Student"} • {d.subjectName || "Subject"}
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    {d.title}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{d.description}</p>
                </div>
                <Link
                  href="/teacher/doubts"
                  className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-indigo-600 text-white text-[11px] font-extrabold shrink-0"
                >
                  Reply
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
