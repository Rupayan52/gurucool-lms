"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";

const SMOOTH_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

type Persona = "student" | "teacher";

interface SampleDoubt {
  id: string;
  subject: string;
  question: string;
  answer: string;
  takeaway: string;
}

const SAMPLE_DOUBTS: SampleDoubt[] = [
  {
    id: "ice",
    subject: "Science",
    question: "Why does ice float on water even though it's a solid?",
    answer:
      "When water freezes, its molecules arrange themselves in an open hexagonal ring with tiny empty spaces inside. That makes ice slightly less dense than liquid water—so water pushes it up.",
    takeaway: "Key exam point: Ice is ~9% less dense than liquid water at 0°C.",
  },
  {
    id: "trig",
    subject: "Maths",
    question: "Easy trick to never mix up sin, cos, and tan?",
    answer:
      "Remember the classic shortcut: Pandit Badri Prasad / Har Har Bole — or SOH-CAH-TOA. Sin = Perpendicular/Hypotenuse, Cos = Base/Hypotenuse, Tan = Perpendicular/Base.",
    takeaway: "Tip: Tan θ is simply Sin θ divided by Cos θ.",
  },
  {
    id: "nernst",
    subject: "Chemistry",
    question: "What does the Nernst equation actually tell us?",
    answer:
      "Standard cell voltage only works under textbook lab conditions. The Nernst equation adjusts that voltage for real-life temperature and concentration—just like checking a battery's real charge as it drains.",
    takeaway: "Formula: E = E° − (0.0591 / n) log Q at 298 K.",
  },
];

const PERSONA_CONTENT: Record<
  Persona,
  {
    badge: string;
    heading: string;
    description: string;
    points: { title: string; detail: string; accent: string }[];
    ctaHint: string;
  }
> = {
  student: {
    badge: "Built for everyday focus",
    heading: "Everything you need for school and exams, in one calm place.",
    description:
      "No jumping between WhatsApp groups, random YouTube links, and lost PDFs. Open GuruCool and know exactly what to study today.",
    points: [
      {
        title: "Clear doubts without hesitation",
        detail:
          "Stuck at 11 PM? Get a simple step-by-step answer in seconds—or send it straight to your subject teacher for a personal reply.",
        accent: "bg-amber-50 text-amber-700 border-amber-200/80",
      },
      {
        title: "Live classes that feel like the front bench",
        detail:
          "Smooth video even on regular mobile data, clear whiteboards, and class notes saved automatically so you never miss a line.",
        accent: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
      },
      {
        title: "Know what to revise before exams",
        detail:
          "GuruCool quietly tracks which chapters you've mastered and gives you gentle nudges before you forget an important topic.",
        accent: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
      },
    ],
    ctaHint: "Ready to open your classes and notes?",
  },
  teacher: {
    badge: "Built for real educators",
    heading: "Spend your energy teaching—not managing messy chat groups.",
    description:
      "Run smooth live sessions, keep every subject batch neatly separated, and answer genuine student doubts without sharing your personal phone number.",
    points: [
      {
        title: "Separate rooms for every batch & subject",
        detail:
          "Chemistry stays in Chemistry, Maths stays in Maths. No cross-batch confusion, no midnight spam on personal chats.",
        accent: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
      },
      {
        title: "1-on-1 doubt requests on your schedule",
        detail:
          "Routine questions are handled instantly by AI, while deeper student doubts arrive neatly in your Resolution Center for you to approve.",
        accent: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
      },
      {
        title: "One-tap Live Studio from laptop or phone",
        detail:
          "Start a class in seconds, share syllabus notes, and see which students need extra attention before tests.",
        accent: "bg-rose-50 text-rose-700 border-rose-200/80",
      },
    ],
    ctaHint: "Ready to open your Faculty Workspace?",
  },
};

export default function LandingPage() {
  const [persona, setPersona] = useState<Persona>("student");
  const [activeDoubtId, setActiveDoubtId] = useState<string>(SAMPLE_DOUBTS[0].id);

  const activeDoubt =
    SAMPLE_DOUBTS.find((d) => d.id === activeDoubtId) || SAMPLE_DOUBTS[0];
  const currentPersona = PERSONA_CONTENT[persona];

  return (
    <div
      id="gc-home-surface"
      className="min-h-screen bg-[#FAF9F6] text-slate-900 selection:bg-indigo-100 selection:text-indigo-900 overflow-x-hidden relative"
    >
      {/* SOFT DAYLIGHT ATMOSPHERE */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute inset-0 gc-paper-grid [mask-image:radial-gradient(ellipse_85%_55%_at_50%_0%,#000_50%,transparent_100%)]" />
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[780px] h-[420px] rounded-full bg-indigo-200/35 blur-[120px]" />
        <div className="absolute top-[22%] -right-24 w-[380px] h-[380px] rounded-full bg-amber-200/30 blur-[110px]" />
        <div className="absolute top-[58%] -left-24 w-[380px] h-[380px] rounded-full bg-emerald-200/25 blur-[110px]" />
      </div>

      {/* CALM, UNHURRIED TOP NAVIGATION */}
      <header className="sticky top-0 z-50 px-4 pt-3 sm:pt-4">
        <div className="max-w-5xl mx-auto rounded-2xl bg-white/85 backdrop-blur-xl border border-slate-200/80 shadow-[0_4px_24px_rgba(15,23,42,0.05)] px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <img
              src="/gurucool-logo.svg"
              alt="GuruCool"
              className="w-9 h-9 rounded-xl object-cover border border-slate-200 shadow-xs"
            />
            <div className="flex flex-col">
              <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 leading-none">
                GuruCool
              </span>
              <span className="text-[10px] font-semibold text-slate-500 mt-0.5">
                by GnOvATech
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#try-it" className="hover:text-slate-950 transition-colors">
              Try a Doubt
            </a>
            <a href="#ecosystem" className="hover:text-slate-950 transition-colors">
              How It Helps
            </a>
            <a href="#daily-flow" className="hover:text-slate-950 transition-colors">
              Daily Routine
            </a>
            <a href="#leadership" className="hover:text-slate-950 transition-colors">
              About Us
            </a>
          </nav>

          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-indigo-600 text-white font-semibold text-xs sm:text-sm transition-colors shadow-sm"
          >
            <span>Log in</span>
            <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none">
              <path
                d="M3.5 8H12.5M12.5 8L8.5 4M12.5 8L8.5 12"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </Link>
        </div>
      </header>

      <main className="relative z-10">
        {/* HERO — WARM, CLEAR, ZERO PRESSURE */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-12 sm:pt-20 pb-14 sm:pb-20 text-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: SMOOTH_EASE }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-slate-200/90 shadow-xs mb-6"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span className="text-xs font-semibold text-slate-700">
              Bachhon Ki Nayi Udaan • Made in India
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.06, ease: SMOOTH_EASE }}
            className="max-w-3xl mx-auto text-[34px] sm:text-5xl lg:text-[62px] font-extrabold tracking-[-0.035em] leading-[1.08] text-slate-950"
          >
            A calmer, smarter way to{" "}
            <span className="text-indigo-600 relative inline-block">
              study every day.
              <svg
                className="w-full h-2.5 -mt-1 text-amber-400/80"
                viewBox="0 0 220 12"
                fill="none"
                preserveAspectRatio="none"
              >
                <path
                  d="M2 9C55 2.5 165 2.5 218 9"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.12, ease: SMOOTH_EASE }}
            className="max-w-xl mx-auto mt-5 text-base sm:text-lg text-slate-600 leading-relaxed"
          >
            Attend live classes, clear doubts in seconds, and message your
            teachers directly—without the noise of social media or messy chat
            groups.
          </motion.p>

          {/* GENTLE DUAL PATH — INVITES EXPLORATION FIRST, LOGIN SECOND */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.18, ease: SMOOTH_EASE }}
            className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3"
          >
            <a
              href="#try-it"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm sm:text-base shadow-[0_10px_28px_rgba(79,70,229,0.28)] transition-all active:scale-[0.98]"
            >
              <span>Try how it works</span>
              <svg className="w-4 h-4" viewBox="0 0 16 16" fill="none">
                <path
                  d="M8 3.5V12.5M8 12.5L4 8.5M8 12.5L12 8.5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </a>

            <Link
              href="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm sm:text-base border border-slate-200/90 shadow-xs transition-all"
            >
              <span>Open my classroom →</span>
            </Link>
          </motion.div>

          <p className="mt-4 text-xs text-slate-500">
            Works seamlessly on Android, Windows, and any web browser.
          </p>
        </section>

        {/* INTERACTIVE "TRY BEFORE YOU LOG IN" DOUBT CARD — PSYCHOLOGY: EXPERIENCE VALUE FIRST */}
        <section id="try-it" className="max-w-4xl mx-auto px-4 sm:px-6 pb-16 sm:pb-24">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, ease: SMOOTH_EASE }}
            className="rounded-3xl bg-white border border-slate-200/90 shadow-[0_20px_60px_rgba(15,23,42,0.07)] overflow-hidden"
          >
            {/* Friendly Card Header */}
            <div className="px-5 sm:px-8 py-5 border-b border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                  Interactive Preview • No sign-in needed
                </span>
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5">
                  Tap a question to see how GuruCool clears doubts
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-xs font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Instant Study Helper
              </span>
            </div>

            <div className="p-5 sm:p-8 space-y-6">
              {/* Tap-able Real Student Questions */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {SAMPLE_DOUBTS.map((item) => {
                  const selected = item.id === activeDoubt.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveDoubtId(item.id)}
                      className={`text-left p-3.5 rounded-2xl border transition-all ${
                        selected
                          ? "bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/20"
                          : "bg-slate-50/80 hover:bg-slate-100/90 text-slate-800 border-slate-200/80"
                      }`}
                    >
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider block mb-1 ${
                          selected ? "text-indigo-200" : "text-indigo-600"
                        }`}
                      >
                        {item.subject}
                      </span>
                      <span className="text-xs sm:text-[13px] font-semibold leading-snug block">
                        {item.question}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Instant Clear Answer Box */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeDoubt.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                  className="rounded-2xl bg-[#FAF9F6] border border-slate-200/80 p-5 sm:p-6 space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <img
                      src="/gurucool-logo.svg"
                      alt="GuruCool"
                      className="w-6 h-6 rounded-lg border border-slate-200"
                    />
                    <span className="text-xs font-bold text-slate-900">
                      GuruCool Study Answer
                    </span>
                    <span className="text-[11px] text-slate-400">• Clear & simple</span>
                  </div>

                  <p className="text-sm sm:text-[15px] text-slate-700 leading-relaxed">
                    {activeDoubt.answer}
                  </p>

                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-200/70">
                    <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-3 py-1.5 rounded-xl">
                      {activeDoubt.takeaway}
                    </span>

                    <Link
                      href="/login"
                      className="text-xs font-bold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <span>Ask your own syllabus doubt inside →</span>
                    </Link>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        </section>

        {/* PERSONALIZED SELF-SELECTION SECTION — STUDENT VS TEACHER */}
        <section id="ecosystem" className="max-w-5xl mx-auto px-4 sm:px-6 pb-20 sm:pb-24">
          <div className="text-center max-w-2xl mx-auto">
            {/* Low-Friction Role Toggle */}
            <div className="inline-flex p-1.5 rounded-2xl bg-slate-200/70 border border-slate-200 mb-6">
              <button
                type="button"
                onClick={() => setPersona("student")}
                className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                  persona === "student"
                    ? "bg-white text-slate-950 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                I&apos;m a Student
              </button>
              <button
                type="button"
                onClick={() => setPersona("teacher")}
                className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                  persona === "teacher"
                    ? "bg-white text-slate-950 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                I&apos;m a Teacher
              </button>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={persona}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
              >
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  {currentPersona.badge}
                </span>
                <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-950 mt-2 leading-tight">
                  {currentPersona.heading}
                </h2>
                <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
                  {currentPersona.description}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={`${persona}-cards`}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-10"
            >
              {currentPersona.points.map((point, idx) => (
                <div
                  key={point.title}
                  className="rounded-3xl bg-white border border-slate-200/90 p-6 sm:p-7 shadow-[0_6px_28px_rgba(15,23,42,0.04)] flex flex-col justify-between"
                >
                  <div>
                    <span
                      className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${point.accent}`}
                    >
                      0{idx + 1}
                    </span>
                    <h3 className="text-lg font-extrabold text-slate-950 mt-4 leading-snug">
                      {point.title}
                    </h3>
                    <p className="text-sm text-slate-600 mt-2.5 leading-relaxed">
                      {point.detail}
                    </p>
                  </div>
                </div>
              ))}
            </motion.div>
          </AnimatePresence>
        </section>

        {/* HOW A TYPICAL DAY FEELS — MENTAL SIMULATION */}
        <section
          id="daily-flow"
          className="border-y border-slate-200/80 bg-white/80 py-16 sm:py-22"
        >
          <div className="max-w-5xl mx-auto px-4 sm:px-6">
            <div className="max-w-xl mb-10 sm:mb-12">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Simple Everyday Flow
              </span>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-950 mt-2">
                Designed to fit naturally into your daily study routine.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  time: "Step 1 • During Class",
                  title: "Join in one tap",
                  body: "Open your subject room, watch your live class clearly on phone or laptop, and get saved notes automatically.",
                },
                {
                  time: "Step 2 • After Class",
                  title: "Never sleep on a doubt",
                  body: "Ask quick concepts to GuruCool AI anytime, or message your teacher 1-on-1 inside your private subject hub.",
                },
                {
                  time: "Step 3 • Before Exams",
                  title: "Revise what actually matters",
                  body: "See your chapter strength at a glance so you spend your precious hours on weak topics instead of guessing.",
                },
              ].map((step) => (
                <div
                  key={step.title}
                  className="rounded-3xl bg-[#FAF9F6] border border-slate-200/80 p-6 space-y-2.5"
                >
                  <span className="text-xs font-bold text-indigo-600 block">
                    {step.time}
                  </span>
                  <h3 className="text-lg font-extrabold text-slate-950">
                    {step.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {step.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* WARM, COOPERATIVE FINAL INVITATION TO LOGIN */}
        <section id="leadership" className="max-w-5xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
          <div className="rounded-[32px] bg-slate-950 text-white p-8 sm:p-12 shadow-[0_24px_70px_rgba(15,23,42,0.18)] relative overflow-hidden">
            <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-indigo-500/25 blur-[90px] pointer-events-none" />
            <div className="absolute -left-20 -bottom-24 w-72 h-72 rounded-full bg-emerald-500/15 blur-[90px] pointer-events-none" />

            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="space-y-4 max-w-xl">
                <div className="inline-flex items-center gap-3">
                  <img
                    src="/gnovatech-logo.svg"
                    alt="House of GnOvATech"
                    className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 p-1"
                  />
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-300">
                      House of GnOvATech
                    </div>
                    <div className="text-xs font-medium text-slate-300">
                      Bachhon Ki Nayi Udaan • Built in India
                    </div>
                  </div>
                </div>

                <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                  Ready when you are.
                </h2>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  {currentPersona.ctaHint} Your live sessions, subject hubs, and
                  study progress are saved and waiting inside.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col gap-3 flex-shrink-0">
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2 px-7 py-4 rounded-2xl bg-white hover:bg-indigo-50 text-slate-950 font-extrabold text-sm sm:text-base shadow-lg transition-all active:scale-[0.98]"
                >
                  <span>Continue to Log In →</span>
                </Link>
                <Link
                  href="/contact-support"
                  className="inline-flex items-center justify-center px-6 py-3 rounded-2xl bg-white/10 hover:bg-white/15 text-slate-200 font-semibold text-xs sm:text-sm border border-white/15 transition-colors"
                >
                  Need help getting an account?
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* CLEAN, TRUSTWORTHY FOOTER */}
      <footer className="relative z-10 border-t border-slate-200/80 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-5">
          <div className="flex items-center gap-2.5">
            <img
              src="/gurucool-logo.svg"
              alt="GuruCool"
              className="w-7 h-7 rounded-lg border border-slate-200"
            />
            <span className="text-xs sm:text-sm font-bold text-slate-800">
              GuruCool by GnOvATech{" "}
              <span className="text-slate-400 font-normal">
                • Made in India
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-medium text-slate-500">
            <Link href="/login" className="hover:text-slate-900 transition-colors">
              Log In
            </Link>
            <Link href="/privacy-policy" className="hover:text-slate-900 transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms-of-service" className="hover:text-slate-900 transition-colors">
              Terms of Service
            </Link>
            <Link href="/contact-support" className="hover:text-slate-900 transition-colors">
              Help &amp; Support
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
