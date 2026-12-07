"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
  useSpring,
  useMotionValue,
} from "framer-motion";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

type DeskTab = "ai" | "live" | "compare";
type RoleView = "student" | "teacher";

interface DoubtSample {
  id: string;
  tag: string;
  question: string;
  steps: string[];
  examTip: string;
}

const DOUBT_SAMPLES: DoubtSample[] = [
  {
    id: "ice",
    tag: "Science • Class 9–10",
    question: "Why does ice float on water even though it is a solid?",
    steps: [
      "Most liquids shrink and get heavier when frozen—water does the exact opposite.",
      "As water freezes, molecules lock into open hexagonal rings with empty pockets between them.",
      "Because the same weight takes up more volume, ice is ~9% less dense than liquid water and floats.",
    ],
    examTip: "Exam keyword: 'Open cage-like hydrogen-bonded structure reduces density.'",
  },
  {
    id: "trig",
    tag: "Maths • Rapid Shortcut",
    question: "How do I stop mixing up sin, cos, and tan in exams?",
    steps: [
      "Remember the classic rhythm: Pandit Badri Prasad / Har Har Bole (P-B-P / H-H-B).",
      "Read vertically: Sin = P/H, Cos = B/H, and Tan = P/B.",
      "Quick check: Hypotenuse is always longest, so sin and cos never exceed 1.",
    ],
    examTip: "Always label Perpendicular (P) directly opposite angle θ before substituting.",
  },
  {
    id: "nernst",
    tag: "Chemistry • Class 12 / JEE",
    question: "What does the Nernst equation mean in plain English?",
    steps: [
      "Standard voltage (E°) only holds in textbook lab conditions (1 M concentration, 298 K).",
      "As a real battery runs, reactant concentration drops and voltage shifts.",
      "The Nernst equation updates E° to give the cell's exact live voltage right now.",
    ],
    examTip: "At 298 K, skip long constants and jump straight to E = E° − (0.0591 / n) log Q.",
  },
];

const ROLE_DATA: Record<
  RoleView,
  {
    eyebrow: string;
    title: string;
    subtitle: string;
    cards: { num: string; title: string; copy: string; pill: string; accent: string }[];
  }
> = {
  student: {
    eyebrow: "For Students & Parents",
    title: "Study with a clear mind, not ten scattered apps.",
    subtitle:
      "Live classes, teacher notes, personalized GuruAI tutoring, and progress tracking inside one calm, focused space.",
    cards: [
      {
        num: "01",
        title: "24/7 GuruAI synced to your syllabus",
        copy: "Ask any doubt at midnight in English or Hinglish. GuruAI knows your enrolled subjects, weak topics, and professor's notes—or escalates straight to faculty.",
        pill: "1–3s Cloud AI",
        accent: "from-indigo-500 to-violet-500",
      },
      {
        num: "02",
        title: "Front-bench live classes anywhere",
        copy: "Join Jitsi live classrooms smoothly even on standard 4G mobile data. Every slide, note, and chapter assignment stays neatly organized.",
        pill: "Low-Data Live",
        accent: "from-sky-500 to-cyan-500",
      },
      {
        num: "03",
        title: "Walk into exams knowing where you stand",
        copy: "Zero scary analytics jargon. See exactly which chapters are rock-solid and which two topics need 20 minutes of revision today.",
        pill: "Smart Revision",
        accent: "from-emerald-500 to-teal-500",
      },
    ],
  },
  teacher: {
    eyebrow: "For Educators & Coaching Faculty",
    title: "Teach at your best—without WhatsApp chaos.",
    subtitle:
      "Protect your personal phone number, separate every batch cleanly, and let GuruAI Co-Pilot handle repetitive prep.",
    cards: [
      {
        num: "01",
        title: "Faculty AI Co-Pilot synced to rosters",
        copy: "Spot struggling students instantly, draft crisp doubt replies in one tap, and generate chapter MCQs with answer keys in seconds.",
        pill: "Faculty Co-Pilot",
        accent: "from-rose-500 to-pink-500",
      },
      {
        num: "02",
        title: "Structured rooms per batch & subject",
        copy: "Physics never mixes with Chemistry, and Class 10 never collides with Class 12. Publish notes, assignments, and notices cleanly.",
        pill: "Zero Batch Clutter",
        accent: "from-indigo-500 to-blue-500",
      },
      {
        num: "03",
        title: "Go live in one tap",
        copy: "Launch interactive live classes from your laptop or phone, log attendance automatically, and resolve high-priority doubts 1-on-1.",
        pill: "Live Studio",
        accent: "from-amber-500 to-orange-500",
      },
    ],
  },
};

function Tilt3DCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useSpring(useTransform(y, [-0.5, 0.5], [8, -8]), { stiffness: 260, damping: 24 });
  const rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-8, 8]), { stiffness: 260, damping: 24 });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    x.set((e.clientX - rect.left) / rect.width - 0.5);
    y.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <div style={{ perspective: 1100 }} className="w-full h-full">
      <motion.div
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
        style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
        className={`w-full h-full will-change-transform ${className}`}
      >
        {children}
      </motion.div>
    </div>
  );
}

export default function LandingPage() {
  const [deskTab, setDeskTab] = useState<DeskTab>("ai");
  const [selectedSample, setSelectedSample] = useState<DoubtSample>(DOUBT_SAMPLES[0]);
  const [customInput, setCustomInput] = useState("");
  const [customPreview, setCustomPreview] = useState<string | null>(null);
  const [roleView, setRoleView] = useState<RoleView>("student");

  // Global scroll progress beam
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 240, damping: 32, restDelta: 0.001 });

  // Hero 3D parallax refs
  const heroRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const heroTitleY = useTransform(heroScroll, [0, 1], [0, -64]);
  const heroTitleOpacity = useTransform(heroScroll, [0, 0.85], [1, 0.25]);
  const heroCardRotateX = useTransform(heroScroll, [0, 1], [10, 0]);
  const heroCardScale = useTransform(heroScroll, [0, 1], [0.96, 1.03]);
  const orbLeftY = useTransform(heroScroll, [0, 1], [0, 120]);
  const orbRightY = useTransform(heroScroll, [0, 1], [0, -90]);

  // Stage 2: Sticky Scroll-Scrubbed 3D Classroom Assembly
  const stageRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: stageProgress } = useScroll({
    target: stageRef,
    offset: ["start end", "end start"],
  });
  const smoothStage = useSpring(stageProgress, { stiffness: 140, damping: 24 });
  const deviceRotateX = useTransform(smoothStage, [0.08, 0.48, 0.88], [22, 0, -10]);
  const deviceRotateY = useTransform(smoothStage, [0.08, 0.48, 0.88], [-16, 0, 12]);
  const deviceScale = useTransform(smoothStage, [0.08, 0.48, 0.88], [0.86, 1.02, 0.94]);
  const floatLeftX = useTransform(smoothStage, [0.12, 0.5, 0.85], [-40, -14, -54]);
  const floatLeftY = useTransform(smoothStage, [0.12, 0.5, 0.85], [50, -10, -45]);
  const floatRightX = useTransform(smoothStage, [0.12, 0.5, 0.85], [40, 14, 54]);
  const floatRightY = useTransform(smoothStage, [0.12, 0.5, 0.85], [-40, 12, 50]);

  // Stage 5: Scroll-linked vertical habit line
  const rhythmRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: rhythmScroll } = useScroll({
    target: rhythmRef,
    offset: ["start 0.75", "end 0.65"],
  });
  const rhythmLineScale = useSpring(rhythmScroll, { stiffness: 180, damping: 28 });

  const handlePreviewDoubt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customInput.trim()) return;
    setCustomPreview(customInput.trim());
    setCustomInput("");
  };

  const activeRoleData = ROLE_DATA[roleView];

  return (
    <div className="min-h-screen bg-[#070912] text-slate-100 selection:bg-indigo-500 selection:text-white overflow-x-clip">
      {/* STICKY GLASS NAVBAR + ULTRA-THIN SCROLL PROGRESS BEAM */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-[#070912]/75 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group">
            <img
              src="/gurucool-logo.svg"
              alt="GuruCool"
              className="w-9 h-9 rounded-xl border border-indigo-400/30 shadow-md group-hover:scale-105 transition-transform"
            />
            <div className="leading-tight">
              <span className="text-sm sm:text-base font-black tracking-tight text-white block">
                GuruCool
              </span>
              <span className="text-[10px] font-semibold text-indigo-300/80 block">
                by House of GnOvATech
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-bold text-slate-300">
            <a href="#experience" className="hover:text-white transition-colors">
              3D Classroom
            </a>
            <a href="#sandbox" className="hover:text-white transition-colors">
              Try GuruAI
            </a>
            <a href="#roles" className="hover:text-white transition-colors">
              Students &amp; Faculty
            </a>
            <a href="#rhythm" className="hover:text-white transition-colors">
              Daily Rhythm
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-200 hover:text-white hover:bg-white/10 transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-500 text-white text-xs font-extrabold shadow-[0_8px_24px_rgba(99,102,241,0.4)] hover:brightness-110 transition-all"
            >
              Get Started →
            </Link>
          </div>
        </div>
        <motion.div
          style={{ scaleX }}
          className="h-[2px] origin-left bg-gradient-to-r from-indigo-500 via-sky-400 to-emerald-400"
        />
      </header>

      {/* ===================================================================== */}
      {/* STAGE 1: IMMERSIVE 3D SPATIAL HERO                                    */}
      {/* ===================================================================== */}
      <section
        ref={heroRef}
        className="relative pt-28 sm:pt-36 pb-20 sm:pb-28 px-4 sm:px-6 overflow-hidden"
      >
        {/* Parallax Depth Light Orbs + Perspective Grid */}
        <motion.div
          style={{ y: orbLeftY }}
          className="pointer-events-none absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full bg-indigo-600/25 blur-[120px]"
        />
        <motion.div
          style={{ y: orbRightY }}
          className="pointer-events-none absolute top-28 -right-24 w-[380px] h-[380px] rounded-full bg-sky-500/20 blur-[120px]"
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(148,163,184,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.18) 1px, transparent 1px)",
            backgroundSize: "52px 52px",
            maskImage: "radial-gradient(ellipse at 50% 25%, black 35%, transparent 78%)",
          }}
        />

        <div className="relative z-10 max-w-6xl mx-auto text-center space-y-8">
          <motion.div
            style={{ y: heroTitleY, opacity: heroTitleOpacity }}
            className="space-y-6 max-w-3xl mx-auto"
          >
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE }}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/[0.06] border border-white/15 backdrop-blur-md text-xs font-bold text-indigo-200"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Bachhon Ki Nayi Udaan • Built in India</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.08, ease: EASE }}
              className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight leading-[1.05] text-white"
            >
              Where studying finally feels{" "}
              <span className="bg-gradient-to-r from-indigo-400 via-sky-300 to-emerald-300 bg-clip-text text-transparent">
                calm, personal &amp; clear.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.16, ease: EASE }}
              className="text-sm sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed"
            >
              Join low-data live classes, clear doubts in 2 seconds with a 24/7 AI tutor synced to
              your syllabus, and connect directly with your teachers—zero WhatsApp clutter.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.24, ease: EASE }}
              className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2"
            >
              <Link
                href="/login"
                className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-white text-slate-950 font-extrabold text-sm shadow-[0_14px_40px_rgba(255,255,255,0.2)] hover:scale-[1.02] transition-transform"
              >
                Enter Classroom →
              </Link>
              <a
                href="#experience"
                className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/15 text-white font-bold text-sm backdrop-blur-md transition-colors"
              >
                Scroll to Explore in 3D ↓
              </a>
            </motion.div>

            <div className="flex items-center justify-center gap-4 sm:gap-7 flex-wrap text-[11.5px] font-semibold text-slate-400 pt-1">
              <span>✓ 24/7 Cloud GuruAI (1–3s replies)</span>
              <span>✓ Smooth on 4G / 5G</span>
              <span>✓ Android, Windows &amp; Web</span>
            </div>
          </motion.div>

          {/* Interactive 3D Floating Preview Card */}
          <div style={{ perspective: 1400 }} className="pt-4 sm:pt-8 max-w-4xl mx-auto">
            <motion.div
              style={{
                rotateX: heroCardRotateX,
                scale: heroCardScale,
                transformStyle: "preserve-3d",
              }}
              className="relative rounded-[28px] p-[1px] bg-gradient-to-b from-indigo-400/50 via-white/15 to-transparent shadow-[0_30px_100px_rgba(79,70,229,0.32)]"
            >
              <div className="rounded-[27px] bg-[#0D1120]/95 backdrop-blur-2xl p-5 sm:p-7 text-left space-y-5">
                <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                    <span className="ml-2 text-xs font-bold text-slate-400">
                      GuruCool Workspace • Live Sync
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[10px] font-extrabold">
                    ● Cloud AI Online
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Tilt3DCard>
                    <div className="h-full rounded-2xl bg-gradient-to-br from-indigo-600/30 to-violet-600/15 border border-indigo-400/30 p-4 space-y-2.5">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-300">
                        GuruAI Personal Tutor
                      </span>
                      <p className="text-sm font-extrabold text-white">
                        “Explain the Nernst equation at 298 K”
                      </p>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Use <code className="px-1.5 py-0.5 rounded bg-white/10 text-sky-300">E = E° − (0.0591/n) log Q</code>.
                        Synced with your Chemistry notes.
                      </p>
                    </div>
                  </Tilt3DCard>

                  <Tilt3DCard>
                    <div className="h-full rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-300">
                          Live Jitsi Classroom
                        </span>
                        <span className="text-[10px] font-bold text-rose-400">● LIVE</span>
                      </div>
                      <p className="text-sm font-extrabold text-white">
                        Organic Chemistry — Batch A
                      </p>
                      <p className="text-xs text-slate-400">
                        Low-bandwidth HD audio &amp; whiteboard slides saved automatically.
                      </p>
                    </div>
                  </Tilt3DCard>

                  <Tilt3DCard>
                    <div className="h-full rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-2.5">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                        Exam Readiness
                      </span>
                      <div className="flex items-end gap-2">
                        <span className="text-3xl font-black text-white">92%</span>
                        <span className="text-xs font-bold text-emerald-400 pb-1">Top 5% Batch</span>
                      </div>
                      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                        <div className="w-[92%] h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-400" />
                      </div>
                    </div>
                  </Tilt3DCard>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* STAGE 2: SCROLL-SCRUBBED 3D CLASSROOM ASSEMBLY                        */}
      {/* ===================================================================== */}
      <section
        id="experience"
        ref={stageRef}
        className="relative py-20 sm:py-28 px-4 sm:px-6 bg-gradient-to-b from-[#070912] via-[#0B1024] to-[#070912]"
      >
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-16 space-y-3">
            <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-indigo-400">
              Spatial Scroll Experience
            </span>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
              Every tool orbits your study flow.
            </h2>
            <p className="text-sm sm:text-base text-slate-400">
              Scroll to watch GuruCool&apos;s Student &amp; Faculty workspace lock into focus—AI
              tutoring, live broadcasts, and mentor escalations working as one system.
            </p>
          </div>

          <div
            style={{ perspective: 1500 }}
            className="relative max-w-4xl mx-auto flex items-center justify-center py-6 sm:py-12"
          >
            {/* Orbiting Left 3D HUD Card */}
            <motion.div
              style={{ x: floatLeftX, y: floatLeftY }}
              className="hidden md:block absolute -left-8 top-10 z-20 w-56 rounded-2xl bg-[#11172B]/90 backdrop-blur-xl border border-indigo-400/30 p-4 shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
            >
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                ⚡ Exam Shortcut
              </span>
              <p className="text-xs font-bold text-white mt-1">
                10-second mnemonic cards generated on demand for every chapter.
              </p>
            </motion.div>

            {/* Orbiting Right 3D HUD Card */}
            <motion.div
              style={{ x: floatRightX, y: floatRightY }}
              className="hidden md:block absolute -right-8 bottom-10 z-20 w-56 rounded-2xl bg-[#11172B]/90 backdrop-blur-xl border border-emerald-400/30 p-4 shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
            >
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                ✓ Faculty Escalation
              </span>
              <p className="text-xs font-bold text-white mt-1">
                Stuck on a proof? One tap sends the exact doubt straight to your professor.
              </p>
            </motion.div>

            {/* Central Scroll-Scrubbed 3D Glass Console */}
            <motion.div
              style={{
                rotateX: deviceRotateX,
                rotateY: deviceRotateY,
                scale: deviceScale,
                transformStyle: "preserve-3d",
              }}
              className="w-full rounded-[32px] p-[1.5px] bg-gradient-to-tr from-indigo-500/60 via-sky-400/40 to-emerald-400/50 shadow-[0_40px_120px_rgba(79,70,229,0.35)] will-change-transform"
            >
              <div className="rounded-[31px] bg-[#0B0F1E] p-6 sm:p-10 space-y-6">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div>
                    <span className="text-[10.5px] font-extrabold uppercase tracking-widest text-sky-400">
                      Dual-Role Architecture
                    </span>
                    <h3 className="text-xl sm:text-2xl font-black text-white mt-0.5">
                      One Platform. Personalized for Every Individual.
                    </h3>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-white/10 text-[11px] font-bold text-indigo-200">
                    Llama 3.3 70B + Neon Live Context
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-2xl bg-gradient-to-br from-indigo-500/15 to-transparent border border-indigo-400/25 p-5 space-y-2">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-indigo-500/25 text-indigo-200 text-[10px] font-extrabold uppercase">
                      Student Companion
                    </span>
                    <h4 className="text-base font-extrabold text-white">
                      Knows your weak spots before test day
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Reads your quiz history, pending assignments, and faculty syllabus notes to
                      build custom study plans and rapid exam cheat cards.
                    </p>
                  </div>

                  <div className="rounded-2xl bg-gradient-to-br from-rose-500/15 to-transparent border border-rose-400/25 p-5 space-y-2">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-rose-500/25 text-rose-200 text-[10px] font-extrabold uppercase">
                      Faculty Co-Pilot
                    </span>
                    <h4 className="text-base font-extrabold text-white">
                      Real-time class pulse for every teacher
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Monitors open student doubts, ungraded work, and batch scores—drafting clear
                      solutions and chapter MCQs in seconds.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* STAGE 3: INTERACTIVE LIVE SANDBOX (NO SIGN-IN NEEDED TO PREVIEW)      */}
      {/* ===================================================================== */}
      <section id="sandbox" className="py-20 sm:py-28 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <div className="text-center space-y-3 mb-10">
            <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-sky-400">
              Interactive Preview • Tap to Try
            </span>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
              Step inside a GuruCool session.
            </h2>
          </div>

          <Tilt3DCard>
            <div className="rounded-[28px] bg-[#0F1426] border border-white/15 shadow-[0_30px_90px_rgba(0,0,0,0.5)] p-5 sm:p-8 space-y-6">
              {/* Tab Bar */}
              <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-black/40 border border-white/10">
                {(
                  [
                    { id: "ai", label: "Doubt Desk" },
                    { id: "live", label: "Live Class" },
                    { id: "compare", label: "Old vs New" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDeskTab(t.id)}
                    className={`py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all ${
                      deskTab === t.id
                        ? "bg-indigo-600 text-white shadow-md"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <AnimatePresence mode="wait">
                {deskTab === "ai" && (
                  <motion.div
                    key="ai"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.22 }}
                    className="space-y-5"
                  >
                    {/* Sample Chips */}
                    <div className="flex items-center gap-2 overflow-x-auto hide-scrollbar pb-1">
                      {DOUBT_SAMPLES.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setSelectedSample(s);
                            setCustomPreview(null);
                          }}
                          className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all ${
                            selectedSample.id === s.id && !customPreview
                              ? "bg-white text-slate-950 border-white"
                              : "bg-white/[0.05] text-slate-300 border-white/10 hover:border-indigo-400/50"
                          }`}
                        >
                          {s.tag}
                        </button>
                      ))}
                    </div>

                    {/* Question Banner */}
                    <div className="rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-500 p-4 sm:p-5 text-white shadow-lg">
                      <span className="text-[10px] font-extrabold uppercase tracking-widest text-indigo-200">
                        {customPreview ? "Your Preview Question" : selectedSample.tag}
                      </span>
                      <p className="text-base sm:text-lg font-extrabold mt-1">
                        {customPreview || selectedSample.question}
                      </p>
                    </div>

                    {/* Answer Steps */}
                    {customPreview ? (
                      <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-5 space-y-3">
                        <p className="text-sm text-slate-200 leading-relaxed">
                          Inside your classroom, <strong>GuruAI</strong> answers{" "}
                          <span className="text-indigo-300">&ldquo;{customPreview}&rdquo;</span> in
                          under 2 seconds using your chapter notes—complete with exam shortcuts and
                          1-tap escalation to your professor.
                        </p>
                        <Link
                          href="/login"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-extrabold transition-colors"
                        >
                          Sign in to ask live →
                        </Link>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {selectedSample.steps.map((step, i) => (
                          <div
                            key={i}
                            className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.08]"
                          >
                            <span className="w-6 h-6 rounded-full bg-indigo-500/25 text-indigo-300 text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                              {i + 1}
                            </span>
                            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                              {step}
                            </p>
                          </div>
                        ))}
                        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/25 text-xs sm:text-sm font-semibold text-amber-200">
                          ✦ {selectedSample.examTip}
                        </div>
                      </div>
                    )}

                    {/* Try Your Own Input */}
                    <form onSubmit={handlePreviewDoubt} className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="text"
                        value={customInput}
                        onChange={(e) => setCustomInput(e.target.value)}
                        placeholder="Type any syllabus doubt to preview..."
                        className="flex-1 px-4 py-3 rounded-xl bg-black/40 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                      />
                      <button
                        type="submit"
                        className="px-5 py-3 rounded-xl bg-white text-slate-950 font-extrabold text-xs sm:text-sm hover:bg-indigo-50 transition-colors shrink-0"
                      >
                        Preview Answer
                      </button>
                    </form>
                  </motion.div>
                )}

                {deskTab === "live" && (
                  <motion.div
                    key="live"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-4"
                  >
                    <div className="rounded-2xl bg-gradient-to-br from-indigo-950 to-slate-900 border border-indigo-400/25 p-5 space-y-3">
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[10px] font-extrabold uppercase">
                        ● Live Jitsi Stream
                      </span>
                      <h3 className="text-lg font-extrabold text-white">
                        Zero-lag classes on everyday mobile data
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        Adaptive bitrate audio and crisp screen sharing keep lectures smooth even
                        when Wi-Fi drops. Attendance is logged automatically.
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-5 space-y-3">
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold uppercase">
                        Auto-Organized
                      </span>
                      <h3 className="text-lg font-extrabold text-white">
                        Notes, PDFs &amp; quizzes under every chapter
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        Never scroll through 300 chat messages looking for yesterday&apos;s worksheet.
                        Every file lives neatly inside its subject module.
                      </p>
                    </div>
                  </motion.div>
                )}

                {deskTab === "compare" && (
                  <motion.div
                    key="compare"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-4"
                  >
                    <div className="rounded-2xl bg-rose-500/10 border border-rose-400/20 p-5 space-y-2.5">
                      <h3 className="text-sm font-extrabold text-rose-300 uppercase tracking-wider">
                        The Old Way (WhatsApp + 5 Apps)
                      </h3>
                      <ul className="space-y-2 text-xs sm:text-sm text-slate-300">
                        <li>✕ Notes buried under forwarded messages</li>
                        <li>✕ Doubts unanswered until next week&apos;s class</li>
                        <li>✕ Teachers&apos; personal numbers flooded at midnight</li>
                      </ul>
                    </div>
                    <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/25 p-5 space-y-2.5">
                      <h3 className="text-sm font-extrabold text-emerald-300 uppercase tracking-wider">
                        The GuruCool Way
                      </h3>
                      <ul className="space-y-2 text-xs sm:text-sm text-slate-200">
                        <li>✓ Clean subject rooms, live classes &amp; PDFs in one app</li>
                        <li>✓ Instant 24/7 GuruAI + verified faculty escalation</li>
                        <li>✓ Clear progress insights for every student &amp; teacher</li>
                      </ul>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </Tilt3DCard>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* STAGE 4: 3D STUDENT / TEACHER ROLE FLIP DECK                          */}
      {/* ===================================================================== */}
      <section id="roles" className="py-20 sm:py-28 px-4 sm:px-6 relative">
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-indigo-400">
                {activeRoleData.eyebrow}
              </span>
              <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
                {activeRoleData.title}
              </h2>
              <p className="text-sm sm:text-base text-slate-400">{activeRoleData.subtitle}</p>
            </div>

            {/* Role Toggle Switch */}
            <div className="inline-flex p-1.5 rounded-2xl bg-white/[0.06] border border-white/10 self-start">
              {(
                [
                  { id: "student", label: "I'm a Student" },
                  { id: "teacher", label: "I'm a Teacher" },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRoleView(r.id)}
                  className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all ${
                    roleView === r.id
                      ? "bg-white text-slate-950 shadow-md"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={roleView}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="grid grid-cols-1 md:grid-cols-3 gap-5"
            >
              {activeRoleData.cards.map((card) => (
                <Tilt3DCard key={card.num}>
                  <div className="h-full rounded-3xl bg-[#0E1325] border border-white/10 hover:border-indigo-400/40 p-6 sm:p-7 flex flex-col justify-between gap-6 shadow-[0_20px_60px_rgba(0,0,0,0.35)] transition-colors">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-slate-500">{card.num}</span>
                        <span
                          className={`px-3 py-1 rounded-full bg-gradient-to-r ${card.accent} text-white text-[10px] font-extrabold uppercase tracking-wider`}
                        >
                          {card.pill}
                        </span>
                      </div>
                      <h3 className="text-xl font-extrabold text-white leading-snug">
                        {card.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                        {card.copy}
                      </p>
                    </div>
                    <div className={`h-1 w-14 rounded-full bg-gradient-to-r ${card.accent}`} />
                  </div>
                </Tilt3DCard>
              ))}
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* STAGE 5: SCROLL-DRIVEN DAILY STUDY RHYTHM TIMELINE                    */}
      {/* ===================================================================== */}
      <section id="rhythm" ref={rhythmRef} className="py-20 sm:py-28 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <div className="text-center space-y-3 mb-14">
            <span className="text-xs font-extrabold uppercase tracking-[0.2em] text-emerald-400">
              Built for Daily Consistency
            </span>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
              Three quiet habits that transform exam results.
            </h2>
          </div>

          <div className="relative pl-8 sm:pl-12 space-y-8">
            <div className="absolute left-3 sm:left-4 top-2 bottom-2 w-[2px] bg-white/10 rounded-full" />
            <motion.div
              style={{ scaleY: rhythmLineScale }}
              className="absolute left-3 sm:left-4 top-2 bottom-2 w-[2px] origin-top bg-gradient-to-b from-indigo-500 via-sky-400 to-emerald-400 rounded-full"
            />

            {[
              {
                phase: "Morning / Afternoon",
                title: "Attend live class with zero distractions",
                copy: "Tap into your subject's live room from phone or laptop. Notes and assignments land straight under the right chapter.",
              },
              {
                phase: "Evening Revision",
                title: "Clear every doubt in seconds with GuruAI",
                copy: "Ask concepts, grab exam cheat cards, or escalate tricky proofs directly to your professor without losing flow.",
              },
              {
                phase: "Before Tests",
                title: "Walk in calm, knowing where you stand",
                copy: "Short chapter quizzes show your strongest areas and pinpoint exactly what deserves 20 minutes of focus tonight.",
              },
            ].map((item, idx) => (
              <motion.div
                key={item.phase}
                initial={{ opacity: 0, x: 24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{ duration: 0.5, delay: idx * 0.08, ease: EASE }}
                className="relative rounded-3xl bg-[#0E1325] border border-white/10 p-6 sm:p-7"
              >
                <span className="absolute -left-[30px] sm:-left-[42px] top-7 w-4 h-4 rounded-full bg-indigo-500 ring-4 ring-[#070912]" />
                <span className="text-[11px] font-extrabold uppercase tracking-widest text-indigo-400">
                  {item.phase}
                </span>
                <h3 className="text-lg sm:text-xl font-extrabold text-white mt-1">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed mt-2">
                  {item.copy}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* STAGE 6: EXECUTIVE 3D CLOSING PORTAL + CLEAN UNOBSTRUCTED FOOTER      */}
      {/* ===================================================================== */}
      <section className="py-16 sm:py-24 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <Tilt3DCard>
            <div className="relative rounded-[32px] p-[1.5px] bg-gradient-to-br from-indigo-400/60 via-sky-400/30 to-emerald-400/40 overflow-hidden shadow-[0_30px_100px_rgba(79,70,229,0.35)]">
              <div className="relative rounded-[31px] bg-[#0B1022] p-8 sm:p-12 text-center space-y-6 overflow-hidden">
                <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-48 rounded-full bg-indigo-500/25 blur-3xl" />

                <div className="relative z-10 inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white/[0.06] border border-white/10">
                  <img src="/gurucool-logo.svg" alt="GuruCool" className="w-5 h-5 rounded-md" />
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                    House of GnOvATech • Made in India
                  </span>
                </div>

                <h2 className="relative z-10 text-3xl sm:text-5xl font-black tracking-tight text-white">
                  Ready whenever you are.
                </h2>
                <p className="relative z-10 text-sm sm:text-base text-slate-300 max-w-xl mx-auto leading-relaxed">
                  Your subjects, chapter notes, GuruAI tutor, and teachers are waiting inside. Step
                  in smoothly with your student or faculty account.
                </p>

                <div className="relative z-10 flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                  <Link
                    href="/login"
                    className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-white text-slate-950 font-extrabold text-sm shadow-lg hover:bg-indigo-50 transition-colors"
                  >
                    Continue to Log In →
                  </Link>
                  <Link
                    href="/contact-support"
                    className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-white font-bold text-sm transition-colors"
                  >
                    Need help with access?
                  </Link>
                </div>
              </div>
            </div>
          </Tilt3DCard>
        </div>
      </section>

      <footer className="border-t border-white/10 py-10 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-2.5">
            <img src="/gurucool-logo.svg" alt="GuruCool" className="w-6 h-6 rounded-lg" />
            <span className="font-bold text-slate-200">
              GuruCool by GnOvATech • Bachhon Ki Nayi Udaan
            </span>
          </div>
          <div className="flex items-center gap-5 flex-wrap justify-center font-semibold">
            <Link href="/login" className="hover:text-white transition-colors">
              Log In
            </Link>
            <Link href="/privacy-policy" className="hover:text-white transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms-of-service" className="hover:text-white transition-colors">
              Terms of Service
            </Link>
            <Link href="/contact-support" className="hover:text-white transition-colors">
              Help &amp; Support
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
