"use client";

import React, { useEffect, useRef, useState } from "react";
import { saveOfflineItem } from "@/lib/offline-vault";

type PresetId = "POMODORO" | "DEEP_SPRINT" | "QUICK_REVISE";
type SoundType = "NONE" | "BROWN_NOISE" | "RAIN" | "ALPHA_FOCUS";

const PRESETS: Record<PresetId, { label: string; focusMins: number; breakMins: number }> = {
  POMODORO: { label: "Classic 25 / 5", focusMins: 25, breakMins: 5 },
  DEEP_SPRINT: { label: "Deep 50 / 10", focusMins: 50, breakMins: 10 },
  QUICK_REVISE: { label: "Rapid 15 / 3", focusMins: 15, breakMins: 3 },
};

const FOCUS_STATS_KEY = "gurucool_focus_stats_v1";

export default function FocusStudioPage() {
  const [preset, setPreset] = useState<PresetId>("POMODORO");
  const [isBreak, setIsBreak] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [sound, setSound] = useState<SoundType>("NONE");
  const [volume, setVolume] = useState(0.35);
  const [scratchpad, setScratchpad] = useState("");
  const [noteSaved, setNoteSaved] = useState(false);
  const [stats, setStats] = useState({ sessions: 0, totalMins: 0 });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(FOCUS_STATS_KEY);
      if (saved) setStats(JSON.parse(saved));
    } catch {}
    return () => stopAudio();
  }, []);

  // Timer tick
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (!isBreak) {
            const earnedMins = PRESETS[preset].focusMins;
            setStats((s) => {
              const next = { sessions: s.sessions + 1, totalMins: s.totalMins + earnedMins };
              try {
                localStorage.setItem(FOCUS_STATS_KEY, JSON.stringify(next));
              } catch {}
              return next;
            });
            setIsBreak(true);
            return PRESETS[preset].breakMins * 60;
          } else {
            setIsBreak(false);
            return PRESETS[preset].focusMins * 60;
          }
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, isBreak, preset]);

  const stopAudio = () => {
    try {
      audioCtxRef.current?.close();
    } catch {}
    audioCtxRef.current = null;
    gainNodeRef.current = null;
  };

  const startAmbientSound = (type: SoundType) => {
    stopAudio();
    setSound(type);
    if (type === "NONE" || typeof window === "undefined") return;

    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const masterGain = ctx.createGain();
    masterGain.gain.value = volume;
    masterGain.connect(ctx.destination);
    audioCtxRef.current = ctx;
    gainNodeRef.current = masterGain;

    if (type === "ALPHA_FOCUS") {
      const leftOsc = ctx.createOscillator();
      const rightOsc = ctx.createOscillator();
      const merger = ctx.createChannelMerger(2);
      leftOsc.frequency.value = 200;
      rightOsc.frequency.value = 240; // 40Hz Gamma/Alpha focus beat
      leftOsc.connect(merger, 0, 0);
      rightOsc.connect(merger, 0, 1);
      merger.connect(masterGain);
      leftOsc.start();
      rightOsc.start();
      return;
    }

    // Synthesize Brown Noise or Soft Rain buffer
    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = buffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      if (type === "BROWN_NOISE") {
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= 3.2;
      } else {
        output[i] = white * 0.45;
      }
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = type === "RAIN" ? "bandpass" : "lowpass";
    filter.frequency.value = type === "RAIN" ? 950 : 320;
    filter.Q.value = type === "RAIN" ? 0.7 : 1.0;

    noise.connect(filter);
    filter.connect(masterGain);
    noise.start();
  };

  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = volume;
    }
  }, [volume]);

  const selectPreset = (p: PresetId) => {
    setRunning(false);
    setIsBreak(false);
    setPreset(p);
    setSecondsLeft(PRESETS[p].focusMins * 60);
  };

  const totalSecs = (isBreak ? PRESETS[preset].breakMins : PRESETS[preset].focusMins) * 60;
  const pct = Math.max(0, Math.min(100, ((totalSecs - secondsLeft) / totalSecs) * 100));
  const radius = 92;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (pct / 100) * circ;

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div className="min-h-full p-4 sm:p-6 lg:p-10 max-w-4xl mx-auto pb-28 space-y-6">
      {/* Chrono Timer Card */}
      <section className="rounded-3xl bg-slate-950 text-white p-6 sm:p-8 border border-indigo-400/20 shadow-[0_22px_54px_rgba(15,23,42,0.3)] text-center space-y-6">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-[10.5px] font-extrabold uppercase tracking-wider">
            Saarthi • Deep Focus Studio
          </span>
          <div className="flex items-center gap-3 text-xs font-extrabold">
            <span className="text-amber-300">⚡ {stats.totalMins * 2} Focus XP</span>
            <span className="text-slate-300">{stats.sessions} sessions</span>
          </div>
        </div>

        {/* Preset Selector */}
        <div className="grid grid-cols-3 gap-2 max-w-md mx-auto p-1 rounded-2xl bg-white/10">
          {(Object.keys(PRESETS) as PresetId[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => selectPreset(key)}
              className={`py-2 rounded-xl text-xs font-extrabold transition-all ${
                preset === key ? "bg-white text-slate-950 shadow-sm" : "text-slate-300"
              }`}
            >
              {PRESETS[key].label}
            </button>
          ))}
        </div>

        {/* Circular SVG Ring */}
        <div className="relative w-56 h-56 mx-auto flex items-center justify-center">
          <svg className="w-56 h-56 -rotate-90" viewBox="0 0 220 220">
            <circle
              cx="110"
              cy="110"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="10"
            />
            <circle
              cx="110"
              cy="110"
              r={radius}
              fill="none"
              stroke={isBreak ? "#34d399" : "#818cf8"}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={offset}
              className="transition-all duration-700"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[11px] font-extrabold uppercase tracking-widest text-indigo-300">
              {isBreak ? "Recharge Break" : "Deep Focus"}
            </span>
            <span className="text-5xl font-black font-mono tracking-tight mt-1">
              {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="px-8 py-3.5 rounded-2xl bg-white text-slate-950 font-extrabold text-sm shadow-lg"
          >
            {running ? "Pause Timer" : "Start Focus"}
          </button>
          <button
            type="button"
            onClick={() => selectPreset(preset)}
            className="px-5 py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 text-white font-bold text-sm"
          >
            Reset
          </button>
        </div>
      </section>

      {/* Ambient Soundscape Synthesizer */}
      <section className="rounded-3xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Ambient Focus Soundscapes
            </h2>
            <p className="text-xs text-slate-500">
              Synthesized live in-browser—works 100% offline with zero data usage
            </p>
          </div>
          {sound !== "NONE" && (
            <input
              type="range"
              min={0.05}
              max={0.8}
              step={0.05}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-24 accent-indigo-600"
            />
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {(
            [
              { id: "NONE", title: "Silence", sub: "Audio off" },
              { id: "BROWN_NOISE", title: "Brown Noise", sub: "Blocks chatter" },
              { id: "RAIN", title: "Soft Rain", sub: "Calm ambience" },
              { id: "ALPHA_FOCUS", title: "40Hz Focus", sub: "Binaural wave" },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => startAmbientSound(s.id)}
              className={`p-3.5 rounded-2xl border text-left transition-all ${
                sound === s.id
                  ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                  : "bg-slate-50 dark:bg-white/[0.04] border-slate-200/80 dark:border-white/10 text-slate-800 dark:text-slate-200"
              }`}
            >
              <p className="text-xs font-extrabold">{s.title}</p>
              <p
                className={`text-[10.5px] mt-0.5 ${
                  sound === s.id ? "text-indigo-100" : "text-slate-500"
                }`}
              >
                {s.sub}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Quick Study Scratchpad */}
      <section className="rounded-3xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 space-y-3 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            Session Scratchpad
          </h2>
          <button
            type="button"
            disabled={!scratchpad.trim()}
            onClick={() => {
              saveOfflineItem({
                category: "NOTE",
                subject: "Focus Session",
                title: `Study Note (${new Date().toLocaleDateString()})`,
                body: scratchpad.trim(),
              });
              setNoteSaved(true);
            }}
            className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-extrabold disabled:opacity-40"
          >
            {noteSaved ? "✓ Saved to Offline Vault" : "Save to Offline Vault"}
          </button>
        </div>
        <textarea
          rows={4}
          value={scratchpad}
          onChange={(e) => {
            setScratchpad(e.target.value);
            setNoteSaved(false);
          }}
          placeholder="Jot down key formulas, doubts to ask later, or today's chapter target..."
          className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
        />
      </section>
    </div>
  );
}
