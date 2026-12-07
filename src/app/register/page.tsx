"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";

interface GoalOption {
  id: string;
  title: string;
  subtitle: string;
  bg: string;
  accent: string;
  popular?: boolean;
  icon: "atom" | "med" | "book" | "grad" | "cap" | "medal";
}

const GOAL_OPTIONS: GoalOption[] = [
  {
    id: "IIT-JEE",
    title: "IIT-JEE",
    subtitle: "JEE Main, Advanced & Dropper",
    bg: "bg-sky-50 border-sky-200/80",
    accent: "text-sky-700",
    popular: true,
    icon: "atom",
  },
  {
    id: "NEET",
    title: "NEET UG",
    subtitle: "Medical Entrance & Biology",
    bg: "bg-emerald-50 border-emerald-200/80",
    accent: "text-emerald-700",
    popular: true,
    icon: "med",
  },
  {
    id: "Class 9-12 Boards",
    title: "Boards & School",
    subtitle: "CBSE, ICSE, State Boards & Olympiads",
    bg: "bg-amber-50 border-amber-200/80",
    accent: "text-amber-800",
    popular: true,
    icon: "book",
  },
  {
    id: "College / B.Tech",
    title: "College & B.Tech",
    subtitle: "Semester Prep, Core Engineering & Labs",
    bg: "bg-indigo-50 border-indigo-200/80",
    accent: "text-indigo-700",
    popular: true,
    icon: "grad",
  },
  {
    id: "GATE & PG",
    title: "GATE, CAT & PG",
    subtitle: "Postgraduate & Research Entrances",
    bg: "bg-violet-50 border-violet-200/80",
    accent: "text-violet-700",
    icon: "cap",
  },
  {
    id: "Govt. & UPSC",
    title: "UPSC & Govt. Exams",
    subtitle: "Civil Services, SSC, Banking & Defence",
    bg: "bg-rose-50 border-rose-200/80",
    accent: "text-rose-700",
    icon: "medal",
  },
];

function GoalIcon({ type, className }: { type: GoalOption["icon"]; className?: string }) {
  switch (type) {
    case "atom":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <circle cx="12" cy="12" r="2" />
          <ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(35 12 12)" />
          <ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(-35 12 12)" />
        </svg>
      );
    case "med":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16M4 12h16" />
          <rect x="3" y="3" width="18" height="18" rx="5" />
        </svg>
      );
    case "book":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 6.5A2.5 2.5 0 016.5 4H20v16H6.5A2.5 2.5 0 014 17.5v-11z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 4v16" />
        </svg>
      );
    case "grad":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3L2 8l10 5 10-5-10-5z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 10.5V16c0 1.8 2.7 3.5 6 3.5s6-1.7 6-3.5v-5.5" />
        </svg>
      );
    case "cap":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M14.25 3.104v5.714a2.25 2.25 0 00.659 1.591L19 14.5M5 14.5h14l1 4.5H4l1-4.5z" />
        </svg>
      );
    case "medal":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
          <circle cx="12" cy="14" r="5" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 3h6l-1.5 6h-3L9 3z" />
        </svg>
      );
  }
}

export default function Register() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [role, setRole] = useState<"STUDENT" | "TEACHER">("STUDENT");
  const [name, setName] = useState("");
  const [selectedGoal, setSelectedGoal] = useState("Class 9-12 Boards");
  const [goalSearch, setGoalSearch] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const filteredGoals = GOAL_OPTIONS.filter(
    (g) =>
      g.title.toLowerCase().includes(goalSearch.toLowerCase()) ||
      g.subtitle.toLowerCase().includes(goalSearch.toLowerCase())
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password, role, targetExam: role === "STUDENT" ? selectedGoal : undefined }),
      });
      const data = await res.json();
      if (res.ok) {
        if (typeof window !== "undefined") {
          localStorage.setItem("gc_user_goal", role === "TEACHER" ? "Faculty Studio" : selectedGoal);
          localStorage.setItem("gc_goal_onboarded_v1", "1");
        }
        router.push(data.role === "TEACHER" ? "/teacher/resolution-center" : "/dashboard");
        router.refresh();
      } else {
        setError(data.error || "Could not create your account. Please check your details.");
        setLoading(false);
      }
    } catch {
      setError("Network issue while creating your account. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div
      style={{ colorScheme: "light" }}
      className="min-h-screen bg-[#FBF9F5] text-[#141518] flex flex-col justify-between px-4 py-6 sm:p-8"
    >
      {/* Top Progress Header */}
      <div className="max-w-md w-full mx-auto space-y-4">
        <div className="flex items-center justify-between">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E8E4DC] text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none">
                <path d="M10 3.5L5.5 8L10 12.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>Back</span>
            </button>
          ) : (
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E8E4DC] text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none">
                <path d="M10 3.5L5.5 8L10 12.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>Home</span>
            </Link>
          )}

          <span className="text-xs font-bold text-slate-500">
            Step {step} of 3
          </span>
        </div>

        {/* Clean 3-bar progress indicator */}
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-colors duration-300 ${
                i <= step ? "bg-indigo-600" : "bg-[#E8E4DC]"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Main Progressive Card */}
      <div className="w-full max-w-md mx-auto my-auto py-6">
        <div className="bg-white rounded-[28px] border border-[#E8E4DC] shadow-[0_20px_60px_rgba(20,21,24,0.06)] p-6 sm:p-8 overflow-hidden">
          <AnimatePresence mode="wait">
            {/* STEP 1: NAME & ROLE (PW-style calm single-focus entry) */}
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.24 }}
                className="space-y-6"
              >
                <div className="flex flex-col items-center text-center">
                  <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200/80 p-1.5 mb-4">
                    <img
                      src="/gurucool-logo.svg"
                      alt="GuruCool"
                      className="w-full h-full rounded-xl object-cover"
                    />
                  </div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-[#141518]">
                    Let&apos;s get to know you
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 mt-1">
                    Takes under 30 seconds to personalize your classroom.
                  </p>
                </div>

                {/* Friendly Role Selector */}
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRole("STUDENT")}
                    className={`p-4 rounded-2xl border-[1.5px] text-left transition-all ${
                      role === "STUDENT"
                        ? "bg-indigo-50/70 border-indigo-600 shadow-xs"
                        : "bg-[#FAF8F4] border-[#E8E4DC] hover:border-slate-300"
                    }`}
                  >
                    <div className="text-sm font-extrabold text-[#141518]">I&apos;m a Student</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Classes, notes &amp; doubts
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole("TEACHER")}
                    className={`p-4 rounded-2xl border-[1.5px] text-left transition-all ${
                      role === "TEACHER"
                        ? "bg-indigo-50/70 border-indigo-600 shadow-xs"
                        : "bg-[#FAF8F4] border-[#E8E4DC] hover:border-slate-300"
                    }`}
                  >
                    <div className="text-sm font-extrabold text-[#141518]">I&apos;m a Teacher</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Live studio &amp; cohorts
                    </div>
                  </button>
                </div>

                {/* Single-focus floating-label Name field */}
                <div className="relative pt-1">
                  <label
                    htmlFor="gc-reg-name"
                    className="absolute -top-1.5 left-3.5 px-1.5 bg-white text-[11px] font-bold text-indigo-600 z-10"
                  >
                    Enter your full name
                  </label>
                  <input
                    id="gc-reg-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Aarav Sharma"
                    className="w-full rounded-2xl bg-white border-[1.5px] border-slate-200 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10 text-sm font-semibold text-[#141518] placeholder:text-slate-400 px-4 py-3.5 outline-none transition-all"
                  />
                </div>

                <button
                  type="button"
                  disabled={!name.trim()}
                  onClick={() => setStep(role === "TEACHER" ? 3 : 2)}
                  className="w-full py-3.5 rounded-2xl bg-[#141518] hover:bg-indigo-600 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-sm transition-all active:scale-[0.98]"
                >
                  Continue →
                </button>
              </motion.div>
            )}

            {/* STEP 2: SELECT YOUR GOAL (PW-inspired searchable pastel exam tiles) */}
            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.24 }}
                className="space-y-5"
              >
                <div>
                  <h2 className="text-xl font-extrabold tracking-tight text-[#141518]">
                    Select Your Goal
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Hi {name.split(" ")[0]}, your choice personalizes GuruAI, mock exams & your study plan. You can switch anytime.
                  </p>
                </div>

                {/* Search Exams Bar */}
                <div className="relative">
                  <svg
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
                  </svg>
                  <input
                    type="text"
                    value={goalSearch}
                    onChange={(e) => setGoalSearch(e.target.value)}
                    placeholder="Search for exams or classes..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAF8F4] border border-[#E8E4DC] text-xs sm:text-sm text-[#141518] placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Popular Pastel Grid */}
                <div className="grid grid-cols-2 gap-2.5 max-h-[260px] overflow-y-auto pr-0.5">
                  {filteredGoals.map((goal) => {
                    const active = selectedGoal === goal.id;
                    return (
                      <button
                        key={goal.id}
                        type="button"
                        onClick={() => setSelectedGoal(goal.id)}
                        className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between gap-2 ${
                          active
                            ? "ring-2 ring-indigo-600 border-indigo-600 bg-white shadow-sm"
                            : `${goal.bg} hover:brightness-[0.98]`
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <GoalIcon type={goal.icon} className={`w-5 h-5 ${goal.accent}`} />
                          {active && (
                            <span className="w-4 h-4 rounded-full bg-indigo-600 text-white text-[10px] flex items-center justify-center font-bold">
                              ✓
                            </span>
                          )}
                        </div>
                        <div>
                          <div className="text-xs sm:text-[13px] font-extrabold text-[#141518]">
                            {goal.title}
                          </div>
                          <div className="text-[10px] text-slate-600 leading-tight mt-0.5">
                            {goal.subtitle}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="w-full py-3.5 rounded-2xl bg-[#141518] hover:bg-indigo-600 text-white font-bold text-sm transition-all active:scale-[0.98]"
                >
                  Continue with {selectedGoal} →
                </button>
              </motion.div>
            )}

            {/* STEP 3: EMAIL & PASSWORD CREDENTIALS */}
            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.24 }}
                className="space-y-5"
              >
                <div>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold mb-2">
                    {role === "TEACHER" ? "Faculty Account" : selectedGoal}
                  </span>
                  <h2 className="text-xl font-extrabold tracking-tight text-[#141518]">
                    Finish setting up, {name.split(" ")[0]}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Use your email and choose a password to save your progress across devices.
                  </p>
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="relative">
                    <label
                      htmlFor="gc-reg-email"
                      className="absolute -top-2.5 left-3.5 px-1.5 bg-white text-[11px] font-bold text-indigo-600 z-10"
                    >
                      Email Address
                    </label>
                    <input
                      id="gc-reg-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-2xl bg-white border-[1.5px] border-slate-200 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10 text-sm font-medium text-[#141518] px-4 py-3.5 outline-none transition-all"
                    />
                  </div>

                  <div className="relative">
                    <label
                      htmlFor="gc-reg-password"
                      className="absolute -top-2.5 left-3.5 px-1.5 bg-white text-[11px] font-bold text-indigo-600 z-10"
                    >
                      Create Password (min. 6 chars)
                    </label>
                    <input
                      id="gc-reg-password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Choose a strong password"
                      className="w-full rounded-2xl bg-white border-[1.5px] border-slate-200 focus:border-indigo-600 focus:ring-4 focus:ring-indigo-600/10 text-sm font-medium text-[#141518] pl-4 pr-12 py-3.5 outline-none transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-indigo-600"
                    >
                      <span className="text-[11px] font-bold">
                        {showPassword ? "Hide" : "Show"}
                      </span>
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || !email.trim() || password.length < 6}
                    className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-sm shadow-[0_10px_24px_rgba(79,70,229,0.25)] transition-all active:scale-[0.98]"
                  >
                    {loading ? "Setting up your classroom..." : "Start Learning on GuruCool →"}
                  </button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-7 pt-5 border-t border-[#F0EDE6] text-center">
            <p className="text-xs sm:text-sm text-slate-500">
              Already have an account?{" "}
              <Link href="/login" className="text-indigo-600 font-bold hover:underline">
                Log in here
              </Link>
            </p>
          </div>
        </div>
      </div>

      <div className="text-center pb-2">
        <p className="text-[11px] font-medium text-slate-400">
          Bachhon Ki Nayi Udaan • Made in India
        </p>
      </div>
    </div>
  );
}
