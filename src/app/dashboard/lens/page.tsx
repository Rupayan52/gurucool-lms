"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { saveOfflineItem } from "@/lib/offline-vault";

type LensMode = "SOLVE" | "EXPLAIN_DIAGRAM" | "CHECK_WORK";

interface LensSolution {
  detectedSubject: string;
  detectedTopic: string;
  transcribedQuestion: string;
  coreConcept: string;
  steps: string[];
  finalAnswer: string;
  examShortcut: string;
  commonTrap: string;
}

function readAsDataUrlFallback(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      if (result.startsWith("data:image/")) resolve(result);
      else reject(new Error("Unreadable image file"));
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

async function compressImageFile(file: File): Promise<string> {
  if (typeof window === "undefined" || !window.URL?.createObjectURL) {
    return readAsDataUrlFallback(file);
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        URL.revokeObjectURL(objectUrl);

        if (!ctx) {
          readAsDataUrlFallback(file).then(resolve).catch(reject);
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.84));
      } catch {
        URL.revokeObjectURL(objectUrl);
        readAsDataUrlFallback(file).then(resolve).catch(reject);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      readAsDataUrlFallback(file).then(resolve).catch(reject);
    };

    img.src = objectUrl;
  });
}

export default function GuruLensPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [mode, setMode] = useState<LensMode>("SOLVE");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [hint, setHint] = useState("");
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [solution, setSolution] = useState<LensSolution | null>(null);
  const [savedOffline, setSavedOffline] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
    setCameraStarting(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const startLiveCamera = async (desiredFacing: "environment" | "user" = facingMode) => {
    setError(null);
    setSolution(null);
    setSavedOffline(false);

    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("Live camera preview isn't available here—use 'Camera App' or 'Upload from Gallery' below.");
      return;
    }

    stopCamera();
    setCameraStarting(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: desiredFacing },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });

      streamRef.current = stream;
      setFacingMode(desiredFacing);
      setCameraOpen(true);

      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setError("Camera access was blocked or unavailable. Allow camera permission, or use 'Camera App' / 'Upload from Gallery' below.");
      stopCamera();
    } finally {
      setCameraStarting(false);
    }
  };

  const captureLiveFrame = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) {
      setError("Camera is still warming up—wait a second and tap Capture again.");
      return;
    }

    const maxDim = 1280;
    let width = video.videoWidth;
    let height = video.videoHeight;
    if (width > maxDim || height > maxDim) {
      const ratio = Math.min(maxDim / width, maxDim / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.86);
    stopCamera();
    setPreviewUrl(dataUrl);
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    setError(null);
    setSolution(null);
    setSavedOffline(false);
    setProcessingPhoto(true);
    try {
      const compressed = await compressImageFile(file);
      setPreviewUrl(compressed);
    } catch {
      setError("Could not read that photo. Please pick a JPG, PNG, or WebP image.");
    } finally {
      setProcessingPhoto(false);
      e.target.value = "";
    }
  };

  const runScan = async () => {
    if (!previewUrl || scanning) return;
    setScanning(true);
    setError(null);
    setSolution(null);
    setSavedOffline(false);

    try {
      const res = await fetch("/api/ai/lens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageDataUrl: previewUrl, hint, mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Scan failed. Try a brighter, sharper photo.");
      } else {
        setSolution(data.solution);
      }
    } catch {
      setError("Network error while scanning. Please try again.");
    } finally {
      setScanning(false);
    }
  };

  const handleSaveOffline = () => {
    if (!solution) return;
    saveOfflineItem({
      category: "LENS",
      subject: solution.detectedSubject,
      title: `${solution.detectedTopic}: ${solution.transcribedQuestion.slice(0, 60)}`,
      body: [
        `Question: ${solution.transcribedQuestion}`,
        "",
        `Core Idea: ${solution.coreConcept}`,
        "",
        ...solution.steps.map((s, i) => `${i + 1}. ${s}`),
        "",
        `Final Answer: ${solution.finalAnswer}`,
      ].join("\n"),
      examTip: solution.examShortcut,
    });
    setSavedOffline(true);
  };

  const openFollowUpInGuruAi = () => {
    if (!solution) return;
    const prompt = `I scanned this ${solution.detectedSubject} problem with GuruLens: "${solution.transcribedQuestion}". Explain step-by-step why the answer is "${solution.finalAnswer}" and give me 1 similar practice question.`;
    window.dispatchEvent(new CustomEvent("open-guru-ai", { detail: { prompt } }));
  };

  return (
    <div className="min-h-full p-4 sm:p-6 lg:p-10 max-w-4xl mx-auto pb-28 space-y-5">
      {/* Executive Optical Banner */}
      <section className="relative rounded-3xl bg-slate-950 text-white p-5 sm:p-7 overflow-hidden border border-indigo-400/25 shadow-[0_20px_50px_rgba(15,23,42,0.28)]">
        <div className="pointer-events-none absolute -top-20 -right-16 w-56 h-56 rounded-full bg-indigo-500/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-16 w-56 h-56 rounded-full bg-cyan-500/20 blur-3xl" />

        <div className="relative z-10 space-y-2 max-w-xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 text-[10.5px] font-extrabold uppercase tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-300 animate-pulse" />
            GuruLens Vision AI
          </span>
          <h1 className="text-xl sm:text-3xl font-black tracking-tight">
            Snap any equation, diagram, or handwritten attempt.
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Get instant step-by-step derivations, exam shortcuts, and mistake checks directly from a
            photo of your notebook or textbook.
          </p>
        </div>

        {/* Mode Selector Pills */}
        <div className="relative z-10 mt-4 grid grid-cols-3 gap-2">
          {(
            [
              { id: "SOLVE", title: "Solve Problem", sub: "Step-by-step" },
              { id: "CHECK_WORK", title: "Check My Work", sub: "Spot errors" },
              { id: "EXPLAIN_DIAGRAM", title: "Diagram Mode", sub: "Bio / Circuits" },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`p-3 rounded-2xl border text-left transition-all ${
                mode === m.id
                  ? "bg-white text-slate-950 border-white shadow-lg"
                  : "bg-white/[0.06] text-slate-200 border-white/10 hover:bg-white/10"
              }`}
            >
              <p className="text-xs font-extrabold leading-tight">{m.title}</p>
              <p
                className={`text-[10px] mt-0.5 ${
                  mode === m.id ? "text-slate-600" : "text-slate-400"
                }`}
              >
                {m.sub}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Camera / Upload Viewfinder */}
      <section className="rounded-3xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-5 space-y-4 shadow-sm">
        {cameraOpen ? (
          <div className="space-y-3">
            <div className="relative rounded-2xl overflow-hidden bg-black aspect-[4/3] flex items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              <div className="pointer-events-none absolute inset-6 border-2 border-cyan-400/60 rounded-2xl" />
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={captureLiveFrame}
                className="flex-1 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-extrabold shadow-lg"
              >
                Capture Photo
              </button>
              <button
                type="button"
                onClick={() => startLiveCamera(facingMode === "environment" ? "user" : "environment")}
                className="px-4 py-3.5 rounded-2xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold"
              >
                Flip
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="px-4 py-3.5 rounded-2xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 text-xs font-bold"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : !previewUrl ? (
          <div className="rounded-2xl border-2 border-dashed border-indigo-300/70 dark:border-indigo-500/30 bg-indigo-50/40 dark:bg-indigo-950/20 p-6 sm:p-8 text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-indigo-600 to-cyan-500 text-white flex items-center justify-center shadow-lg">
              <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 8V6a2 2 0 012-2h2M16 4h2a2 2 0 012 2v2M20 16v2a2 2 0 01-2 2h-2M8 20H6a2 2 0 01-2-2v-2" />
                <circle cx="12" cy="12" r="3.5" />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                {processingPhoto ? "Preparing Your Photo..." : "Capture or Upload Question Photo"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Works with handwritten notes, NCERT/JEE pages, chemical structures &amp; diagrams
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1 max-w-md mx-auto">
              {/* 1. In-App Live Camera (WebRTC) */}
              <button
                type="button"
                disabled={cameraStarting || processingPhoto}
                onClick={() => startLiveCamera("environment")}
                className="px-5 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold shadow-md transition-colors disabled:opacity-60"
              >
                {cameraStarting ? "Starting Camera..." : "Open Live Camera"}
              </button>

              {/* 2. Native Camera Picker (Plain <div> wrapper -> zero <label> double-trigger) */}
              <div className="relative overflow-hidden inline-flex items-center justify-center px-5 py-3.5 rounded-2xl bg-slate-900 dark:bg-white/15 text-white text-xs font-extrabold shadow-sm select-none">
                <span className="pointer-events-none">Camera App</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  aria-label="Open Camera App"
                  onClick={(e) => {
                    e.currentTarget.value = "";
                  }}
                  onChange={handleFilePick}
                  className="absolute inset-0 z-10 w-full h-full opacity-0 cursor-pointer"
                />
              </div>

              {/* 3. Gallery Picker (Plain <div> wrapper -> zero <label> double-trigger) */}
              <div className="relative overflow-hidden inline-flex items-center justify-center px-5 py-3.5 rounded-2xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 text-slate-800 dark:text-white text-xs font-extrabold select-none">
                <span className="pointer-events-none">Upload from Gallery</span>
                <input
                  type="file"
                  accept="image/*"
                  aria-label="Upload from Gallery"
                  onClick={(e) => {
                    e.currentTarget.value = "";
                  }}
                  onChange={handleFilePick}
                  className="absolute inset-0 z-10 w-full h-full opacity-0 cursor-pointer"
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-200 dark:border-white/10 max-h-[360px] flex items-center justify-center">
              <img
                src={previewUrl}
                alt="Scanned question"
                className="max-h-[360px] w-auto object-contain"
              />
              {scanning && (
                <>
                  <div className="absolute inset-0 bg-indigo-950/45 backdrop-blur-[1px]" />
                  <motion.div
                    initial={{ top: "4%" }}
                    animate={{ top: ["4%", "92%", "4%"] }}
                    transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
                    className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_24px_#22d3ee]"
                  />
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-slate-950/90 border border-cyan-400/40 text-cyan-200 text-xs font-extrabold">
                    Reading equations &amp; solving...
                  </div>
                </>
              )}
            </div>

            <input
              type="text"
              value={hint}
              onChange={(e) => setHint(e.target.value)}
              placeholder="Optional note (e.g., 'Solve Q4 only' or 'Explain in Hinglish')"
              className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
            />

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={scanning}
                onClick={runScan}
                className="flex-1 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-600 text-white text-xs sm:text-sm font-extrabold shadow-lg disabled:opacity-50"
              >
                {scanning ? "Analyzing with GuruLens AI..." : "✦ Scan & Solve Now"}
              </button>
              <button
                type="button"
                disabled={scanning}
                onClick={() => {
                  setPreviewUrl(null);
                  setSolution(null);
                  setError(null);
                }}
                className="px-4 py-3.5 rounded-2xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-bold"
              >
                Retake
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs font-bold text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
      </section>

      {/* Structured Solution Output */}
      <AnimatePresence>
        {solution && (
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl bg-white dark:bg-[#151926] border border-slate-200/90 dark:border-white/10 p-5 sm:p-6 space-y-5 shadow-md"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-[11px] font-extrabold">
                  {solution.detectedSubject}
                </span>
                <span className="px-3 py-1 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-[11px] font-bold">
                  {solution.detectedTopic}
                </span>
              </div>
              <button
                type="button"
                onClick={handleSaveOffline}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                  savedOffline
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                    : "bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-indigo-50"
                }`}
              >
                {savedOffline ? "✓ Saved Offline" : "Save Offline"}
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-black/30 border border-slate-200/70 dark:border-white/10">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Detected Question
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                {solution.transcribedQuestion}
              </p>
            </div>

            {solution.coreConcept && (
              <div className="space-y-1">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Core Concept
                </h3>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {solution.coreConcept}
                </p>
              </div>
            )}

            <div className="space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Step-by-Step Solution
              </h3>
              {solution.steps.map((step, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/60 dark:border-white/5"
                >
                  <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                    {step}
                  </p>
                </div>
              ))}
            </div>

            {solution.finalAnswer && (
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  Final Answer
                </span>
                <p className="text-base font-black text-emerald-950 dark:text-white mt-0.5">
                  {solution.finalAnswer}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {solution.examShortcut && (
                <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    ⚡ Exam Shortcut
                  </span>
                  <p className="text-xs text-amber-950 dark:text-amber-100 mt-1 leading-relaxed">
                    {solution.examShortcut}
                  </p>
                </div>
              )}
              {solution.commonTrap && (
                <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/25">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                    Common Trap to Avoid
                  </span>
                  <p className="text-xs text-rose-950 dark:text-rose-100 mt-1 leading-relaxed">
                    {solution.commonTrap}
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5 flex-wrap pt-1">
              <button
                type="button"
                onClick={openFollowUpInGuruAi}
                className="flex-1 py-3 px-4 rounded-2xl bg-slate-900 dark:bg-indigo-600 text-white text-xs font-extrabold"
              >
                ✦ Ask Follow-Up in GuruAI
              </button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
