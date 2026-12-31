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

interface HeritagePoster {
  id: string;
  eyebrow: string;
  title: string;
  caption: string;
  src: string;
  badge: string;
  accent: string;
  cta?: { label: string; href: string };
}

const DOUBT_SAMPLES: DoubtSample[] = [
  {
    id: "ice",
    tag: "Science • Class 9–10",
    question: "Why does ice float on water even though it is a solid?",
    steps: [
      "Most liquids shrink and get heavier when frozen—water does the exact opposite.",
      "As water freezes, molecules lock into open hexagonal rings with tiny pockets between them.",
      "Because the same weight takes up more space, ice becomes ~9% lighter than liquid water and floats.",
    ],
    examTip: "Exam keyword: 'Open cage-like hydrogen-bonded structure reduces density.'",
  },
  {
    id: "trig",
    tag: "Maths • Rapid Shortcut",
    question: "How do I stop mixing up sin, cos, and tan in exams?",
    steps: [
      "Use the timeless rhythm: Pandit Badri Prasad / Har Har Bole (P-B-P / H-H-B).",
      "Read vertically: Sin = P/H, Cos = B/H, and Tan = P/B.",
      "Quick sanity check: Hypotenuse is always longest, so sin and cos never exceed 1.",
    ],
    examTip: "Always label Perpendicular (P) directly opposite angle θ before substituting.",
  },
  {
    id: "nernst",
    tag: "Chemistry • Class 12 / JEE",
    question: "What does the Nernst equation mean in plain English?",
    steps: [
      "Standard voltage (E°) only holds in textbook lab conditions (1 M concentration, 298 K).",
      "As a real battery runs, reactant concentrations drop and cell voltage shifts.",
      "The Nernst equation updates E° to give the cell's exact live voltage right now.",
    ],
    examTip: "At 298 K, skip long constants and jump straight to E = E° − (0.0591 / n) log Q.",
  },
];

const HERITAGE_POSTERS: HeritagePoster[] = [
  {
    id: "charitable",
    eyebrow: "Education for All • Mission",
    title: "GuruCool Charitable Class",
    caption:
      "Free & subsidized classes in loving memory of Late Sova Rani Chatterjee & Late Nil Ratan Banerjee—with up to 50%–75% scholarships for deserving students.",
    src: "/posters/charitable-class.jpeg",
    badge: "No Child Left Behind",
    accent: "from-amber-600 to-orange-600",
    cta: { label: "Call / WhatsApp +91 98364 83772", href: "tel:+919836483772" },
  },
  {
    id: "gnovatech",
    eyebrow: "Our Ecosystem • Five Pillars",
    title: "House of GnOvATech",
    caption:
      "Uniting Research, Innovation, Entrepreneurship, Marketing, and Scaling across our sister ventures: Innovative Solutions, GuruCool, and Tok Jhal Misti Productions.",
    src: "/posters/house_of_gnovatech.jpeg",
    badge: "Swopno Theke Bastob",
    accent: "from-indigo-700 to-violet-700",
  },
  {
    id: "tjm",
    eyebrow: "Culture & Storytelling",
    title: "Tok Jhal Misti Productions",
    caption:
      "Rooted in Bengal's spirit of art, cinema, and community impact—building dreams forward by standing beside people, never leaving anyone behind.",
    src: "/posters/tok-jhal-misti.jpeg",
    badge: "Made in India",
    accent: "from-rose-700 to-amber-600",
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
      "Live classes, teacher notes, personalized GuruAI tutoring, and daily revision inside one calm, focused space.",
    cards: [
      {
        num: "01",
        title: "24/7 GuruAI synced to your syllabus",
        copy: "Ask any doubt at midnight in English or Hinglish. GuruAI knows your enrolled subjects and notes—or escalates straight to faculty.",
        pill: "1–3s Cloud AI",
        accent: "from-indigo-600 to-violet-600",
      },
      {
        num: "02",
        title: "Front-bench live classes anywhere",
        copy: "Join low-data live classrooms smoothly even on ordinary 4G mobile data. Every slide, note, and assignment stays neatly under its chapter.",
        pill: "Low-Data Live",
        accent: "from-amber-600 to-orange-600",
      },
      {
        num: "03",
        title: "Walk into exams knowing where you stand",
        copy: "Zero confusing jargon. See exactly which chapters are rock-solid and which two topics actually need 20 minutes of revision today.",
        pill: "Smart Revision",
        accent: "from-emerald-600 to-teal-600",
      },
    ],
  },
  teacher: {
    eyebrow: "For Educators & Coaching Faculty",
    title: "Teach at your best—without WhatsApp chaos.",
    subtitle:
      "Protect your personal phone number, keep every batch structured, and let GuruAI Co-Pilot speed up daily prep.",
    cards: [
      {
        num: "01",
        title: "Faculty AI Co-Pilot synced to rosters",
        copy: "Spot struggling students early, draft crisp doubt replies in one tap, and publish chapter quizzes and notes in seconds.",
        pill: "Faculty Co-Pilot",
        accent: "from-rose-600 to-pink-600",
      },
      {
        num: "02",
        title: "Structured rooms per batch & subject",
        copy: "Physics never mixes with Chemistry, and Class 10 never collides with Class 12. Share notes, tests, and notices cleanly.",
        pill: "Zero Batch Clutter",
        accent: "from-indigo-600 to-blue-600",
      },
      {
        num: "03",
        title: "Start class in one tap",
        copy: "Go live from phone or laptop in seconds, track attendance effortlessly, and resolve high-priority doubts 1-on-1.",
        pill: "Live Studio",
        accent: "from-amber-600 to-orange-600",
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
  const rotateX = useSpring(useTransform(y, [-0.5, 0.5], [7, -7]), {
    stiffness: 260,
    damping: 26,
  });
  const rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-7, 7]), {
    stiffness: 260,
    damping: 26,
  });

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
  const [lightboxPoster, setLightboxPoster] = useState<HeritagePoster | null>(null);

  // Global scroll progress hairline
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });
  const mandalaRotate = useTransform(scrollYProgress, [0, 1], [0, 95]);

  // Hero 3D parallax
  const heroRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const heroTitleY = useTransform(heroScroll, [0, 1], [0, -44]);
  const heroCardRotateX = useTransform(heroScroll, [0, 1], [9, 0]);
  const heroCardScale = useTransform(heroScroll, [0, 1], [0.97, 1.02]);

  // Stage 2: Scroll-scrubbed 3D Classroom Console
  const stageRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: stageProgress } = useScroll({
    target: stageRef,
    offset: ["start end", "end start"],
  });
  const smoothStage = useSpring(stageProgress, { stiffness: 140, damping: 24 });
  const deviceRotateX = useTransform(smoothStage, [0.08, 0.5, 0.9], [16, 0, -8]);
  const deviceRotateY = useTransform(smoothStage, [0.08, 0.5, 0.9], [-12, 0, 10]);
  const deviceScale = useTransform(smoothStage, [0.08, 0.5, 0.9], [0.9, 1.01, 0.95]);

  // Stage 5: Scroll-linked vertical habit line
  const rhythmRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: rhythmScroll } = useScroll({
    target: rhythmRef,
    offset: ["start 0.78", "end 0.65"],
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
    <div className="relative min-h-screen bg-[#FAF5EB] text-[#171B2E] selection:bg-amber-200 selection:text-[#171B2E] overflow-x-clip">
      {/* WHISPER-THIN 2PX SCROLL HAIRLINE (NO HEADER BAR) */}
      <motion.div
        style={{ scaleX }}
        className="fixed top-0 left-0 right-0 z-50 h-[2.5px] origin-left bg-gradient-to-r from-amber-600 via-indigo-600 to-emerald-600 pointer-events-none"
      />

      {/* FIXED ARTISTIC WARM PARCHMENT & WATERCOLOR CANVAS */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {/* Sunlit Saffron & Terracotta Gouache Blooms */}
        <div className="absolute -top-28 -left-24 w-[420px] h-[420px] rounded-full bg-amber-300/30 blur-[110px]" />
        <div className="absolute top-[22%] -right-28 w-[380px] h-[380px] rounded-full bg-indigo-300/22 blur-[115px]" />
        <div className="absolute top-[56%] -left-24 w-[360px] h-[360px] rounded-full bg-rose-200/30 blur-[110px]" />
        <div className="absolute bottom-[-8%] right-[-10%] w-[440px] h-[440px] rounded-full bg-amber-200/35 blur-[120px]" />

        {/* Subtle Archival Dot-Lattice Paper Texture */}
        <div
          className="absolute inset-0 opacity-[0.42]"
          style={{
            backgroundImage:
              "radial-gradient(rgba(120, 88, 48, 0.14) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />

        {/* Rotating Geometric Heritage Astrolabe Watermark */}
        <motion.svg
          style={{ rotate: mandalaRotate }}
          viewBox="0 0 600 600"
          fill="none"
          className="absolute -top-32 right-1/2 translate-x-1/2 w-[620px] h-[620px] sm:w-[760px] sm:h-[760px] text-amber-800/[0.06]"
        >
          <circle cx="300" cy="300" r="260" stroke="currentColor" strokeWidth="1.2" strokeDasharray="6 8" />
          <circle cx="300" cy="300" r="205" stroke="currentColor" strokeWidth="1" />
          <circle cx="300" cy="300" r="145" stroke="currentColor" strokeWidth="1" strokeDasharray="3 6" />
          <polygon points="300,45 520,425 80,425" stroke="currentColor" strokeWidth="0.9" />
          <polygon points="300,555 520,175 80,175" stroke="currentColor" strokeWidth="0.9" />
        </motion.svg>
      </div>

      {/* =================================================================== */}
      {/* STAGE 1: NATIVE APP-FIRST WELCOME HERO (ZERO HEADER)                */}
      {/* =================================================================== */}
      <section
        ref={heroRef}
        className="relative z-10 pt-9 sm:pt-14 pb-16 sm:pb-24 px-5 sm:px-6"
      >
        <div className="max-w-5xl mx-auto text-center space-y-7">
          <motion.div style={{ y: heroTitleY }} className="space-y-5 max-w-2xl mx-auto">
            {/* Compact Centered Brand Crest (Replaces Website Header) */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: EASE }}
              className="flex flex-col items-center gap-2.5"
            >
              <div className="inline-flex items-center gap-3 px-4 py-2 rounded-2xl bg-white/85 backdrop-blur-md border border-amber-900/10 shadow-[0_8px_24px_rgba(120,88,48,0.08)]">
                <img
                  src="/gurucool-logo.svg"
                  alt="GuruCool"
                  className="w-9 h-9 rounded-xl object-cover border border-amber-900/10"
                />
                <div className="text-left leading-tight">
                  <span className="text-sm font-black tracking-tight text-[#171B2E] block">
                    GuruCool
                  </span>
                  <span className="text-[10.5px] font-bold text-amber-800/80 block">
                    House of GnOvATech
                  </span>
                </div>
              </div>

              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-100/75 border border-amber-700/15 text-[11px] font-extrabold text-amber-950 tracking-wide">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                <span>Bachhon Ki Nayi Udaan • Made in India</span>
              </div>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.08, ease: EASE }}
              className="text-[36px] sm:text-6xl font-black tracking-tight leading-[1.06] text-[#14192D]"
            >
              Where studying finally feels{" "}
              <span className="bg-gradient-to-r from-indigo-700 via-violet-700 to-amber-700 bg-clip-text text-transparent">
                calm, personal &amp; clear.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.14, ease: EASE }}
              className="text-[14.5px] sm:text-lg text-[#4B5166] max-w-xl mx-auto leading-relaxed font-medium"
            >
              Low-data live classes, instant 24/7 GuruAI synced to your syllabus, and direct teacher
              mentorship—all inside one peaceful room.
            </motion.p>

            {/* Clean App Entry Actions */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.2, ease: EASE }}
              className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1 max-w-md sm:max-w-none mx-auto"
            >
              <Link
                href="/login"
                className="px-7 py-3.5 rounded-2xl bg-[#161D38] hover:bg-[#1E274B] text-white font-extrabold text-sm shadow-[0_14px_30px_rgba(22,29,56,0.24)] transition-all text-center"
              >
                Enter Classroom →
              </Link>
              <Link
                href="/register"
                className="px-7 py-3.5 rounded-2xl bg-white/85 hover:bg-white border border-amber-900/15 text-[#171B2E] font-extrabold text-sm shadow-[0_6px_18px_rgba(120,88,48,0.07)] transition-all text-center"
              >
                Create Free Account
              </Link>
            </motion.div>

            <div className="flex items-center justify-center gap-x-5 gap-y-2 flex-wrap text-[11.5px] font-bold text-[#5C6277] pt-1">
              <span>✓ 24/7 Cloud GuruAI</span>
              <span>✓ Smooth on 4G / 5G</span>
              <span>✓ Android, Windows &amp; Web</span>
            </div>
          </motion.div>

          {/* Cleanly Aligned 3D Floating Workspace Preview */}
          <div style={{ perspective: 1400 }} className="pt-2 sm:pt-6 max-w-4xl mx-auto">
            <motion.div
              style={{
                rotateX: heroCardRotateX,
                scale: heroCardScale,
                transformStyle: "preserve-3d",
              }}
              className="rounded-[28px] bg-white/88 backdrop-blur-xl border border-amber-900/12 shadow-[0_24px_70px_rgba(23,27,46,0.1)] p-4 sm:p-6 text-left space-y-4"
            >
              {/* Single-Line Clean Status Bar (No Wrapping) */}
              <div className="flex items-center justify-between gap-2 border-b border-amber-900/10 pb-3.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400 shrink-0" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                  <span className="ml-1 text-xs font-extrabold text-[#3B4259] truncate">
                    GuruCool Workspace
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-extrabold whitespace-nowrap shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Cloud AI Live
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <Tilt3DCard>
                  <div className="h-full rounded-2xl bg-gradient-to-br from-indigo-50 via-white to-violet-50/70 border border-indigo-200/70 p-4 space-y-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700">
                      GuruAI Personal Tutor
                    </span>
                    <p className="text-sm font-extrabold text-[#14192D] leading-snug">
                      “Explain the Nernst equation at 298 K”
                    </p>
                    <p className="text-xs text-[#4E556B] leading-relaxed">
                      Use{" "}
                      <code className="px-1.5 py-0.5 rounded bg-indigo-100/80 text-indigo-900 font-bold">
                        E = E° − (0.0591/n) log Q
                      </code>
                      —synced to your Chemistry notes.
                    </p>
                  </div>
                </Tilt3DCard>

                <Tilt3DCard>
                  <div className="h-full rounded-2xl bg-gradient-to-br from-amber-50/80 via-white to-orange-50/60 border border-amber-200/80 p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800">
                        Live Classroom
                      </span>
                      <span className="text-[10px] font-extrabold text-rose-600">● LIVE</span>
                    </div>
                    <p className="text-sm font-extrabold text-[#14192D] leading-snug">
                      Organic Chemistry — Batch A
                    </p>
                    <p className="text-xs text-[#4E556B] leading-relaxed">
                      Low-bandwidth HD audio &amp; whiteboard slides archived cleanly under the chapter.
                    </p>
                  </div>
                </Tilt3DCard>

                <Tilt3DCard>
                  <div className="h-full rounded-2xl bg-gradient-to-br from-emerald-50/75 via-white to-teal-50/50 border border-emerald-200/75 p-4 space-y-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                      Exam Readiness
                    </span>
                    <div className="flex items-end gap-2">
                      <span className="text-3xl font-black text-[#14192D] leading-none">92%</span>
                      <span className="text-xs font-extrabold text-emerald-700 pb-0.5">
                        Top 5% Batch
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-emerald-100 overflow-hidden">
                      <div className="w-[92%] h-full rounded-full bg-gradient-to-r from-indigo-600 to-emerald-500" />
                    </div>
                  </div>
                </Tilt3DCard>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* STAGE 2: HOUSE OF GNOVATECH — MISSION, HERITAGE & POSTERS GALLERY   */}
      {/* =================================================================== */}
      <section className="relative z-10 py-14 sm:py-22 px-5 sm:px-6">
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100/90 border border-amber-700/15 text-[10.5px] font-extrabold uppercase tracking-[0.18em] text-amber-900">
              House of GnOvATech • Vision &amp; Heart
            </span>
            <h2 className="text-2xl sm:text-5xl font-black tracking-tight text-[#14192D] leading-tight">
              Built on culture, research &amp; education for every child.
            </h2>
            <p className="text-xs sm:text-base text-[#52586D] leading-relaxed">
              Swipe across our story—tap any poster to view full-screen.
            </p>
          </div>

          {/* Mobile: Horizontal Snap Carousel (Zero Cropping) | Desktop: Balanced 3-Column Museum Triptych */}
          <div className="flex md:grid md:grid-cols-3 gap-5 overflow-x-auto md:overflow-visible snap-x snap-mandatory pb-3 -mx-5 px-5 md:mx-0 md:px-0 hide-scrollbar">
            {HERITAGE_POSTERS.map((poster) => (
              <div
                key={poster.id}
                className="w-[84vw] max-w-[340px] md:w-auto md:max-w-none shrink-0 snap-center"
              >
                <Tilt3DCard>
                  <article className="h-full rounded-[26px] bg-white/92 backdrop-blur-xl border border-amber-900/12 shadow-[0_18px_48px_rgba(68,46,20,0.1)] p-3.5 flex flex-col justify-between gap-4">
                    <div className="space-y-3.5">
                      {/* Full-Frame Poster Display (w-full h-auto -> Zero Awkward Cropping) */}
                      <button
                        type="button"
                        onClick={() => setLightboxPoster(poster)}
                        className="group relative block w-full rounded-[18px] overflow-hidden bg-[#F3EAD8] border border-amber-900/10 shadow-inner text-left"
                      >
                        <img
                          src={poster.src}
                          alt={poster.title}
                          loading="lazy"
                          className="w-full h-auto block transition-transform duration-500 group-hover:scale-[1.02]"
                        />
                        <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-[#14192D]/80 backdrop-blur-md text-white text-[10px] font-extrabold shadow-sm">
                          Tap to zoom ⤢
                        </span>
                      </button>

                      <div className="px-1.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800">
                            {poster.eyebrow}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full bg-gradient-to-r ${poster.accent} text-white text-[9.5px] font-extrabold shrink-0`}
                          >
                            {poster.badge}
                          </span>
                        </div>
                        <h3 className="text-base sm:text-lg font-black text-[#14192D] leading-snug">
                          {poster.title}
                        </h3>
                        <p className="text-xs text-[#555B70] leading-relaxed">
                          {poster.caption}
                        </p>
                      </div>
                    </div>

                    {poster.cta && (
                      <div className="px-1.5 pt-1">
                        <a
                          href={poster.cta.href}
                          className="block w-full text-center py-2.5 rounded-xl bg-amber-100/90 hover:bg-amber-200/80 border border-amber-700/20 text-amber-950 text-xs font-extrabold transition-colors"
                        >
                          {poster.cta.label}
                        </a>
                      </div>
                    )}
                  </article>
                </Tilt3DCard>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* STAGE 3: SCROLL-SCRUBBED 3D CLASSROOM CONSOLE                       */}
      {/* =================================================================== */}
      <section ref={stageRef} className="relative z-10 py-14 sm:py-22 px-5 sm:px-6">
        <div className="max-w-5xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-10 space-y-2.5">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-indigo-700">
              Spatial Learning Architecture
            </span>
            <h2 className="text-2xl sm:text-5xl font-black tracking-tight text-[#14192D]">
              One calm platform. Tailored to every individual.
            </h2>
          </div>

          <div style={{ perspective: 1400 }} className="max-w-4xl mx-auto">
            <motion.div
              style={{
                rotateX: deviceRotateX,
                rotateY: deviceRotateY,
                scale: deviceScale,
                transformStyle: "preserve-3d",
              }}
              className="rounded-[30px] bg-white/90 backdrop-blur-2xl border border-amber-900/12 shadow-[0_28px_80px_rgba(23,27,46,0.11)] p-5 sm:p-9 space-y-6 will-change-transform"
            >
              <div className="flex items-start justify-between flex-wrap gap-3 border-b border-amber-900/10 pb-5">
                <div>
                  <span className="text-[10.5px] font-extrabold uppercase tracking-widest text-amber-800">
                    Dual-Portal Intelligence
                  </span>
                  <h3 className="text-xl sm:text-2xl font-black text-[#14192D] mt-0.5">
                    Student Companion + Faculty Co-Pilot
                  </h3>
                </div>
                <span className="px-3 py-1.5 rounded-full bg-indigo-50 border border-indigo-200/80 text-[11px] font-extrabold text-indigo-800">
                  Cloud AI + Live Syllabus Sync
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-gradient-to-br from-indigo-50/90 to-white border border-indigo-200/70 p-5 space-y-2">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-extrabold uppercase">
                    For Students
                  </span>
                  <h4 className="text-base font-extrabold text-[#14192D]">
                    GuruLens, Mock Lab, GuruTalk &amp; Offline Vault
                  </h4>
                  <p className="text-xs text-[#4E556B] leading-relaxed">
                    Snap handwritten equations, practice timed mock exams, run oral vivas, and
                    revise saved flashcards even without internet.
                  </p>
                </div>

                <div className="rounded-2xl bg-gradient-to-br from-amber-50/90 to-white border border-amber-200/80 p-5 space-y-2">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-700 text-white text-[10px] font-extrabold uppercase">
                    For Faculty
                  </span>
                  <h4 className="text-base font-extrabold text-[#14192D]">
                    1-Click Quiz Builder, Notes Studio &amp; Student Radar
                  </h4>
                  <p className="text-xs text-[#4E556B] leading-relaxed">
                    Draft verified MCQs and structured chapter notes in seconds, pre-grade
                    assignments with AI, and spot at-risk learners early.
                  </p>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* STAGE 4: INTERACTIVE LIVE SESSION SANDBOX                           */}
      {/* =================================================================== */}
      <section className="relative z-10 py-14 sm:py-22 px-5 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <div className="text-center space-y-2.5 mb-8">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-800">
              Interactive Preview • Tap to Try
            </span>
            <h2 className="text-2xl sm:text-5xl font-black tracking-tight text-[#14192D]">
              Step inside a GuruCool study session.
            </h2>
          </div>

          <Tilt3DCard>
            <div className="rounded-[28px] bg-white/92 backdrop-blur-xl border border-amber-900/12 shadow-[0_24px_64px_rgba(23,27,46,0.09)] p-4 sm:p-7 space-y-5">
              {/* Segmented Tabs */}
              <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-[#F2ECE0] border border-amber-900/10">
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
                        ? "bg-[#161D38] text-white shadow-sm"
                        : "text-[#535A70] hover:text-[#14192D]"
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
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-4"
                  >
                    <div className="flex items-center gap-2 overflow-x-auto hide-scrollbar pb-1">
                      {DOUBT_SAMPLES.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setSelectedSample(s);
                            setCustomPreview(null);
                          }}
                          className={`px-3.5 py-2 rounded-full text-xs font-extrabold whitespace-nowrap border transition-all ${
                            selectedSample.id === s.id && !customPreview
                              ? "bg-[#161D38] text-white border-[#161D38]"
                              : "bg-[#FAF6EE] text-[#474E64] border-amber-900/15 hover:border-indigo-400"
                          }`}
                        >
                          {s.tag}
                        </button>
                      ))}
                    </div>

                    <div className="rounded-2xl bg-gradient-to-r from-[#1D2552] via-[#2C3473] to-[#3B3380] p-4 sm:p-5 text-white shadow-md">
                      <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-300">
                        {customPreview ? "Your Preview Question" : selectedSample.tag}
                      </span>
                      <p className="text-base sm:text-lg font-extrabold mt-1 leading-snug">
                        {customPreview || selectedSample.question}
                      </p>
                    </div>

                    {customPreview ? (
                      <div className="rounded-2xl bg-[#FAF6EE] border border-amber-900/10 p-5 space-y-3">
                        <p className="text-sm text-[#2A3045] leading-relaxed">
                          Inside your classroom, <strong>GuruAI</strong> answers{" "}
                          <span className="text-indigo-700 font-bold">
                            &ldquo;{customPreview}&rdquo;
                          </span>{" "}
                          in seconds using your chapter notes—complete with exam shortcuts and 1-tap
                          faculty escalation.
                        </p>
                        <Link
                          href="/login"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#161D38] text-white text-xs font-extrabold"
                        >
                          Sign in to ask live →
                        </Link>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {selectedSample.steps.map((step, i) => (
                          <div
                            key={i}
                            className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#FAF6EE]/90 border border-amber-900/10"
                          >
                            <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-800 text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                              {i + 1}
                            </span>
                            <p className="text-xs sm:text-sm text-[#2C3247] leading-relaxed">
                              {step}
                            </p>
                          </div>
                        ))}
                        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300/60 text-xs sm:text-sm font-bold text-amber-950">
                          ✦ {selectedSample.examTip}
                        </div>
                      </div>
                    )}

                    <form onSubmit={handlePreviewDoubt} className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="text"
                        value={customInput}
                        onChange={(e) => setCustomInput(e.target.value)}
                        placeholder="Type any syllabus doubt to preview..."
                        className="flex-1 px-4 py-3 rounded-xl bg-[#FAF6EE] border border-amber-900/15 text-sm text-[#14192D] placeholder:text-[#868B9C] focus:outline-none focus:border-indigo-500"
                      />
                      <button
                        type="submit"
                        className="px-5 py-3 rounded-xl bg-[#161D38] hover:bg-[#222C54] text-white font-extrabold text-xs sm:text-sm transition-colors shrink-0"
                      >
                        Preview Answer
                      </button>
                    </form>
                  </motion.div>
                )}

                {deskTab === "live" && (
                  <motion.div
                    key="live"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-4"
                  >
                    <div className="rounded-2xl bg-gradient-to-br from-indigo-50 to-white border border-indigo-200/80 p-5 space-y-2.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-extrabold uppercase">
                        ● Live Stream
                      </span>
                      <h3 className="text-base font-extrabold text-[#14192D]">
                        Zero-lag classes on everyday mobile data
                      </h3>
                      <p className="text-xs sm:text-sm text-[#4E556B] leading-relaxed">
                        Adaptive audio and crisp screen sharing keep lectures smooth even when Wi-Fi
                        drops, with automatic attendance tracking.
                      </p>
                    </div>
                    <div className="rounded-2xl bg-gradient-to-br from-amber-50 to-white border border-amber-200/80 p-5 space-y-2.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold uppercase">
                        Auto-Organized
                      </span>
                      <h3 className="text-base font-extrabold text-[#14192D]">
                        Notes, PDFs &amp; quizzes under every chapter
                      </h3>
                      <p className="text-xs sm:text-sm text-[#4E556B] leading-relaxed">
                        Never scroll through hundreds of chat messages searching for a worksheet—every
                        file stays organized inside its subject module.
                      </p>
                    </div>
                  </motion.div>
                )}

                {deskTab === "compare" && (
                  <motion.div
                    key="compare"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-4"
                  >
                    <div className="rounded-2xl bg-rose-50/70 border border-rose-200/80 p-5 space-y-2">
                      <h3 className="text-xs font-extrabold text-rose-800 uppercase tracking-wider">
                        The Old Way (WhatsApp + 5 Apps)
                      </h3>
                      <ul className="space-y-2 text-xs sm:text-sm text-[#4A5065]">
                        <li>✕ Notes buried under forwarded messages</li>
                        <li>✕ Doubts stuck waiting until next week&apos;s class</li>
                        <li>✕ Teachers&apos; personal numbers flooded at midnight</li>
                      </ul>
                    </div>
                    <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/80 p-5 space-y-2">
                      <h3 className="text-xs font-extrabold text-emerald-800 uppercase tracking-wider">
                        The GuruCool Way
                      </h3>
                      <ul className="space-y-2 text-xs sm:text-sm text-[#263042] font-medium">
                        <li>✓ Clean subject rooms, live classes &amp; PDFs in one app</li>
                        <li>✓ Instant 24/7 GuruAI + verified faculty escalation</li>
                        <li>✓ Clear progress insights for students &amp; teachers</li>
                      </ul>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </Tilt3DCard>
        </div>
      </section>

      {/* =================================================================== */}
      {/* STAGE 5: STUDENT / TEACHER ROLE DECK                                */}
      {/* =================================================================== */}
      <section className="relative z-10 py-14 sm:py-22 px-5 sm:px-6">
        <div className="max-w-6xl mx-auto space-y-9">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
            <div className="max-w-2xl space-y-2.5">
              <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-indigo-700">
                {activeRoleData.eyebrow}
              </span>
              <h2 className="text-2xl sm:text-5xl font-black tracking-tight text-[#14192D]">
                {activeRoleData.title}
              </h2>
              <p className="text-xs sm:text-base text-[#52586D]">{activeRoleData.subtitle}</p>
            </div>

            <div className="inline-flex p-1.5 rounded-2xl bg-[#EFE8DA] border border-amber-900/10 self-start">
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
                      ? "bg-[#161D38] text-white shadow-sm"
                      : "text-[#545B70] hover:text-[#14192D]"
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
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.28, ease: EASE }}
              className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5"
            >
              {activeRoleData.cards.map((card) => (
                <Tilt3DCard key={card.num}>
                  <div className="h-full rounded-3xl bg-white/90 backdrop-blur-xl border border-amber-900/12 p-6 flex flex-col justify-between gap-5 shadow-[0_14px_38px_rgba(23,27,46,0.06)]">
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-amber-800/60">{card.num}</span>
                        <span
                          className={`px-3 py-1 rounded-full bg-gradient-to-r ${card.accent} text-white text-[10px] font-extrabold uppercase tracking-wider`}
                        >
                          {card.pill}
                        </span>
                      </div>
                      <h3 className="text-lg sm:text-xl font-extrabold text-[#14192D] leading-snug">
                        {card.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#52586D] leading-relaxed">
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

      {/* =================================================================== */}
      {/* STAGE 6: DAILY CONSISTENCY TIMELINE                                 */}
      {/* =================================================================== */}
      <section ref={rhythmRef} className="relative z-10 py-14 sm:py-20 px-5 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <div className="text-center space-y-2.5 mb-12">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-emerald-700">
              Built for Daily Life
            </span>
            <h2 className="text-2xl sm:text-5xl font-black tracking-tight text-[#14192D]">
              Three quiet habits that transform exam results.
            </h2>
          </div>

          <div className="relative pl-8 sm:pl-12 space-y-6">
            <div className="absolute left-3 sm:left-4 top-2 bottom-2 w-[2px] bg-amber-900/15 rounded-full" />
            <motion.div
              style={{ scaleY: rhythmLineScale }}
              className="absolute left-3 sm:left-4 top-2 bottom-2 w-[2px] origin-top bg-gradient-to-b from-amber-600 via-indigo-600 to-emerald-600 rounded-full"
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
                copy: "Scan notebook problems with GuruLens, practice mock tests, or escalate tricky concepts directly to your teacher.",
              },
              {
                phase: "Before Tests",
                title: "Walk in calm, knowing where you stand",
                copy: "Short chapter check-ins quietly show what is mastered and which two topics deserve 20 minutes of focus tonight.",
              },
            ].map((item, idx) => (
              <motion.div
                key={item.phase}
                initial={{ opacity: 0, x: 18 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{ duration: 0.45, delay: idx * 0.07, ease: EASE }}
                className="relative rounded-3xl bg-white/90 backdrop-blur-xl border border-amber-900/12 p-5 sm:p-6 shadow-[0_10px_30px_rgba(23,27,46,0.05)]"
              >
                <span className="absolute -left-[29px] sm:-left-[41px] top-6 w-4 h-4 rounded-full bg-indigo-600 ring-4 ring-[#FAF5EB]" />
                <span className="text-[10.5px] font-extrabold uppercase tracking-widest text-amber-800">
                  {item.phase}
                </span>
                <h3 className="text-base sm:text-xl font-extrabold text-[#14192D] mt-1">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#52586D] leading-relaxed mt-1.5">
                  {item.copy}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* STAGE 7: ROYAL INDIGO & BURNISHED GOLD CLOSING PORTAL               */}
      {/* =================================================================== */}
      <section className="relative z-10 py-12 sm:py-20 px-5 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <div className="relative rounded-[32px] bg-gradient-to-br from-[#1B224B] via-[#252D63] to-[#1D234A] text-white p-7 sm:p-12 text-center space-y-5 overflow-hidden shadow-[0_28px_70px_rgba(27,34,75,0.28)] border border-amber-300/25">
            <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-48 rounded-full bg-amber-400/20 blur-3xl" />

            <div className="relative z-10 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-amber-200/25">
              <img src="/gurucool-logo.svg" alt="GuruCool" className="w-5 h-5 rounded-md" />
              <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-amber-200">
                House of GnOvATech • Made in India
              </span>
            </div>

            <h2 className="relative z-10 text-3xl sm:text-5xl font-black tracking-tight">
              Ready whenever you are.
            </h2>
            <p className="relative z-10 text-xs sm:text-base text-indigo-100/90 max-w-xl mx-auto leading-relaxed">
              Your subjects, notes, GuruAI tutor, and teachers are waiting inside. Step in smoothly
              with your student or faculty account.
            </p>

            <div className="relative z-10 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2 max-w-md sm:max-w-none mx-auto">
              <Link
                href="/login"
                className="px-8 py-3.5 rounded-2xl bg-amber-300 hover:bg-amber-200 text-[#14192D] font-black text-sm shadow-lg transition-colors"
              >
                Continue to Log In →
              </Link>
              <Link
                href="/contact-support"
                className="px-8 py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-sm transition-colors"
              >
                Need help with access?
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="relative z-10 border-t border-amber-900/10 py-9 px-5 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#596075]">
          <div className="flex items-center gap-2.5">
            <img src="/gurucool-logo.svg" alt="GuruCool" className="w-6 h-6 rounded-lg" />
            <span className="font-extrabold text-[#171B2E]">
              GuruCool by GnOvATech • Bachhon Ki Nayi Udaan
            </span>
          </div>
          <div className="flex items-center gap-5 flex-wrap justify-center font-bold">
            <Link href="/login" className="hover:text-[#14192D] transition-colors">
              Log In
            </Link>
            <Link href="/privacy-policy" className="hover:text-[#14192D] transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms-of-service" className="hover:text-[#14192D] transition-colors">
              Terms of Service
            </Link>
            <Link href="/contact-support" className="hover:text-[#14192D] transition-colors">
              Help &amp; Support
            </Link>
          </div>
        </div>
      </footer>

      {/* FULL-SCREEN POSTER LIGHTBOX MODAL */}
      <AnimatePresence>
        {lightboxPoster && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxPoster(null)}
            className="fixed inset-0 z-[9990] bg-[#14192D]/85 backdrop-blur-md p-4 flex items-center justify-center"
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-lg w-full max-h-[90dvh] flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2 text-white px-1">
                <span className="text-xs font-extrabold truncate">{lightboxPoster.title}</span>
                <button
                  type="button"
                  onClick={() => setLightboxPoster(null)}
                  className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-extrabold"
                >
                  Close ✕
                </button>
              </div>
              <div className="overflow-y-auto rounded-2xl bg-[#FAF5EB] p-1.5 shadow-2xl">
                <img
                  src={lightboxPoster.src}
                  alt={lightboxPoster.title}
                  className="w-full h-auto rounded-xl block"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
