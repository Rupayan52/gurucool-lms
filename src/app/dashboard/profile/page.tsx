"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { motion } from "framer-motion";

const BANNER_THEMES: Record<string, { label: string; classes: string }> = {
  INDIGO_CYBER: { label: "Indigo", classes: "from-indigo-600 via-violet-600 to-slate-900" },
  EMERALD_QUANTUM: { label: "Emerald", classes: "from-emerald-600 via-teal-600 to-slate-900" },
  CRIMSON_NOVA: { label: "Sunset", classes: "from-rose-500 via-orange-500 to-slate-900" },
  OCEANIC_DEEP: { label: "Ocean", classes: "from-blue-600 via-sky-600 to-slate-900" },
};

export default function StudentProfileDossierPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "IDENTITY" | "ACADEMICS" | "GUARDIAN_LINKS" | "TRANSCRIPT"
  >("IDENTITY");

  const [user, setUser] = useState<any>(null);
  const [transcript, setTranscript] = useState<any>(null);

  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [headline, setHeadline] = useState("");
  const [institution, setInstitution] = useState("");
  const [academicLevel, setAcademicLevel] = useState("");
  const [targetExam, setTargetExam] = useState("");
  const [graduationYear, setGraduationYear] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [guardianName, setGuardianName] = useState("");
  const [guardianPhone, setGuardianPhone] = useState("");
  const [learningStyle, setLearningStyle] = useState("Visual & Derivation-First");
  const [dailyStudyGoalHrs, setDailyStudyGoalHrs] = useState<number>(4);
  const [availability, setAvailability] = useState("Available");
  const [careerGoals, setCareerGoals] = useState("");
  const [skillsList, setSkillsList] = useState<string[]>([]);
  const [newSkillInput, setNewSkillInput] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [bannerTheme, setBannerTheme] = useState("INDIGO_CYBER");

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/student/profile");
      if (res.ok) {
        const data = await res.json();
        const u = data.user;
        const ext = data.extended || {};
        setUser(u);
        setTranscript(data.transcript);

        setName(u.name || "");
        setBio(u.bio || "");
        setAvatarUrl(u.avatarUrl || null);
        setHeadline(ext.headline || "");
        setInstitution(ext.institution || "");
        setAcademicLevel(ext.academicLevel || "");
        setTargetExam(ext.targetExam || "");
        setGraduationYear(ext.graduationYear || "");
        setPhone(ext.phone || "");
        setLocation(ext.location || "");
        setDateOfBirth(ext.dateOfBirth || "");
        setGuardianName(ext.guardianName || "");
        setGuardianPhone(ext.guardianPhone || "");
        setLearningStyle(ext.learningStyle || "Visual & Derivation-First");
        setDailyStudyGoalHrs(ext.dailyStudyGoalHrs ?? 4);
        setAvailability(ext.availability || "Available");
        setCareerGoals(ext.careerGoals || "");
        setLinkedinUrl(ext.linkedinUrl || "");
        setGithubUrl(ext.githubUrl || "");
        setPortfolioUrl(ext.portfolioUrl || "");
        setBannerTheme(ext.bannerTheme || "INDIGO_CYBER");

        try {
          const parsedSkills = JSON.parse(ext.skillsTags || "[]");
          setSkillsList(Array.isArray(parsedSkills) ? parsedSkills : []);
        } catch {
          setSkillsList([]);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = reader.result as string;
      setAvatarUrl(base64);
      await fetch("/api/student/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarUrl: base64 }),
      });
    };
    reader.readAsDataURL(file);
  };

  const handleAddSkill = () => {
    const clean = newSkillInput.trim();
    if (!clean || skillsList.includes(clean)) return;
    setSkillsList((prev) => [...prev, clean]);
    setNewSkillInput("");
  };

  const handleRemoveSkill = (skill: string) => {
    setSkillsList((prev) => prev.filter((s) => s !== skill));
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/student/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          bio,
          avatarUrl,
          headline,
          institution,
          academicLevel,
          targetExam,
          graduationYear,
          phone,
          location,
          dateOfBirth,
          guardianName,
          guardianPhone,
          learningStyle,
          dailyStudyGoalHrs,
          availability,
          careerGoals,
          skillsTags: skillsList,
          linkedinUrl,
          githubUrl,
          portfolioUrl,
          bannerTheme,
        }),
      });
      if (res.ok) {
        setSavedBanner(true);
        setTimeout(() => setSavedBanner(false), 2800);
        await fetchProfile();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-4">
        <div className="h-44 rounded-3xl gc-skeleton" />
        <div className="h-64 rounded-3xl gc-skeleton" />
      </div>
    );
  }

  const completenessFields = [
    name,
    avatarUrl,
    headline,
    bio,
    institution,
    academicLevel,
    targetExam,
    graduationYear,
    phone,
    location,
    dateOfBirth,
    guardianName,
    guardianPhone,
    careerGoals,
    skillsList.length > 0 ? "yes" : "",
  ];
  const filledCount = completenessFields.filter((f) => Boolean(f && String(f).trim())).length;
  const completenessPct = Math.round((filledCount / completenessFields.length) * 100);
  const activeBannerClass =
    BANNER_THEMES[bannerTheme]?.classes || BANNER_THEMES.INDIGO_CYBER.classes;

  const inputClass =
    "w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 transition-colors";
  const labelClass =
    "text-[11px] font-bold text-slate-500 dark:text-slate-400 block mb-1.5";

  return (
    <div className="p-4 sm:p-6 lg:p-10 max-w-5xl mx-auto pb-28 space-y-5">
      {/* CLEAN PROFILE HEADER CARD (Zero Banner/Name Collision) */}
      <div className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 shadow-[0_6px_28px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className={`h-24 sm:h-28 bg-gradient-to-r ${activeBannerClass} px-4 sm:px-6 py-3.5 flex items-start justify-between gap-2`}>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/30 backdrop-blur-md text-white text-[10.5px] font-bold shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            {availability}
          </span>
          <div className="flex items-center gap-1 bg-black/30 backdrop-blur-md p-1 rounded-full overflow-x-auto hide-scrollbar">
            {Object.entries(BANNER_THEMES).map(([key, theme]) => (
              <button
                key={key}
                type="button"
                onClick={() => setBannerTheme(key)}
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold transition-all whitespace-nowrap ${
                  bannerTheme === key ? "bg-white text-slate-900" : "text-white/80 hover:text-white"
                }`}
              >
                {theme.label}
              </button>
            ))}
          </div>
        </div>

        {/* Avatar rises neatly over banner; Name & details sit cleanly BELOW banner */}
        <div className="px-5 sm:px-7 pb-5">
          <div className="flex items-end justify-between gap-3">
            <div
              onClick={() => fileInputRef.current?.click()}
              className="-mt-10 w-20 h-20 sm:w-24 sm:h-24 rounded-full border-4 border-white dark:border-[#161925] bg-indigo-100 dark:bg-indigo-950 shadow-md overflow-hidden relative group cursor-pointer flex items-center justify-center shrink-0"
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt={name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-2xl sm:text-3xl font-extrabold text-indigo-700 dark:text-indigo-300">
                  {name?.charAt(0)?.toUpperCase() || "S"}
                </span>
              )}
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <span className="text-[10px] font-bold text-white">Edit</span>
              </div>
              <input
                type="file"
                accept="image/*"
                ref={fileInputRef}
                onChange={handleAvatarUpload}
                className="hidden"
              />
            </div>

            <div className="pt-3 flex items-center gap-3">
              <div className="hidden sm:block text-right">
                <p className="text-[11px] font-bold text-slate-500">Profile {completenessPct}%</p>
                <div className="w-24 h-1.5 bg-slate-200 dark:bg-white/10 rounded-full mt-1 overflow-hidden">
                  <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${completenessPct}%` }} />
                </div>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={handleSaveAll}
                disabled={saving}
                className="px-4 sm:px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-indigo-600 hover:bg-indigo-600 text-white font-bold text-xs shadow-sm transition-colors disabled:opacity-50"
              >
                {saving ? "Saving..." : savedBanner ? "✓ Saved" : "Save Changes"}
              </motion.button>
            </div>
          </div>

          {/* Crisp Identity Block Completely Below Banner */}
          <div className="mt-3 mb-5">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {name || "Student"}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-[10px] font-extrabold">
                {completenessPct}% complete
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {phone ? `${phone} • ` : ""}
              {user.email}
            </p>
            {(targetExam || institution) && (
              <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mt-1">
                {[targetExam, institution].filter(Boolean).join(" • ")}
              </p>
            )}
          </div>

          {/* Compact 4-Stat Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-4 border-t border-slate-100 dark:border-white/10">
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-black/25">
              <p className="text-[10px] font-bold text-slate-500">Subjects</p>
              <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                {transcript?.enrolledCourses?.length || 0}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-black/25">
              <p className="text-[10px] font-bold text-slate-500">Quiz Avg</p>
              <p className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                {transcript?.quizAverage != null ? `${transcript.quizAverage}%` : "—"}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-black/25">
              <p className="text-[10px] font-bold text-slate-500">Assignments</p>
              <p className="text-lg font-extrabold text-indigo-600 dark:text-indigo-400">
                {transcript?.assignmentAverage != null ? `${transcript.assignmentAverage}%` : "—"}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-black/25">
              <p className="text-[10px] font-bold text-slate-500">Daily Target</p>
              <p className="text-lg font-extrabold text-amber-600 dark:text-amber-400">
                {dailyStudyGoalHrs} hrs
              </p>
            </div>
          </div>
        </div>

        {/* 4 EQUAL-FIT SPRING TABS (Zero Right-Edge Clipping on 360px Mobile) */}
        <div className="grid grid-cols-4 border-t border-slate-100 dark:border-white/10 px-2 sm:px-6">
          {(
            [
              { id: "IDENTITY", label: "Identity" },
              { id: "ACADEMICS", label: "Academics" },
              { id: "GUARDIAN_LINKS", label: "Guardian" },
              { id: "TRANSCRIPT", label: "Transcript" },
            ] as const
          ).map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`relative py-3.5 text-[11.5px] sm:text-sm font-bold text-center transition-colors ${
                  active
                    ? "text-indigo-600 dark:text-indigo-400"
                    : "text-slate-500 hover:text-slate-900 dark:text-slate-400"
                }`}
              >
                {t.label}
                {active && (
                  <motion.span
                    layoutId="studentProfileTabUnderline"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute bottom-0 left-3 right-3 h-[2.5px] rounded-t-full bg-indigo-600 dark:bg-indigo-400"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: IDENTITY */}
      {activeTab === "IDENTITY" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 sm:p-7 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Personal Details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Full Name</label>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Status</label>
                <select value={availability} onChange={(e) => setAvailability(e.target.value)} className={inputClass}>
                  <option value="Available">Available</option>
                  <option value="In Deep Focus">In Deep Focus</option>
                  <option value="In Live Session">In Live Session</option>
                  <option value="Offline">Offline</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Headline</label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="e.g., Class 12 Science / B.Tech Scholar"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Phone / WhatsApp</label>
                <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 ..." className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Date of Birth</label>
                <input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>City &amp; State</label>
                <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Kolkata, West Bengal" className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Email (Verified)</label>
                <input type="text" readOnly value={user.email} className={`${inputClass} opacity-60 cursor-not-allowed`} />
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 sm:p-7 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              About &amp; Goals
            </h2>
            <div>
              <label className={labelClass}>Short Bio</label>
              <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} className={`${inputClass} resize-none`} />
            </div>
            <div>
              <label className={labelClass}>Career &amp; Study Goals</label>
              <textarea value={careerGoals} onChange={(e) => setCareerGoals(e.target.value)} rows={3} className={`${inputClass} resize-none`} />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ACADEMICS */}
      {activeTab === "ACADEMICS" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 sm:p-7 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Academic Track &amp; Study Style
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className={labelClass}>School / College / Institution</label>
                <input type="text" value={institution} onChange={(e) => setInstitution(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Class / Level</label>
                <input type="text" value={academicLevel} onChange={(e) => setAcademicLevel(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Target Exam</label>
                <input type="text" value={targetExam} onChange={(e) => setTargetExam(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Target Year</label>
                <input type="text" value={graduationYear} onChange={(e) => setGraduationYear(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Learning Style</label>
                <select value={learningStyle} onChange={(e) => setLearningStyle(e.target.value)} className={inputClass}>
                  <option value="Visual & Derivation-First">Visual &amp; Derivation-First</option>
                  <option value="Problem-Solving & Numerical Intensive">Problem-Solving Intensive</option>
                  <option value="Conceptual & Research Reading">Conceptual Reading</option>
                  <option value="1-on-1 Interactive Mentorship">1-on-1 Mentorship</option>
                </select>
              </div>
              <div className="sm:col-span-2 pt-1">
                <div className="flex justify-between text-xs font-bold mb-1.5">
                  <span className="text-slate-500">Daily Self-Study Target</span>
                  <span className="text-indigo-600 dark:text-indigo-400">{dailyStudyGoalHrs} hrs/day</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={14}
                  step={0.5}
                  value={dailyStudyGoalHrs}
                  onChange={(e) => setDailyStudyGoalHrs(Number(e.target.value))}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 sm:p-7 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Subjects &amp; Skill Tags
            </h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSkillInput}
                onChange={(e) => setNewSkillInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddSkill())}
                placeholder="Add a subject or skill..."
                className={inputClass}
              />
              <button
                type="button"
                onClick={handleAddSkill}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold text-xs shrink-0"
              >
                + Add
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {skillsList.length === 0 ? (
                <p className="text-xs text-slate-400">No tags added yet.</p>
              ) : (
                skillsList.map((skill, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-xs font-bold"
                  >
                    {skill}
                    <button type="button" onClick={() => handleRemoveSkill(skill)} className="opacity-70 hover:opacity-100">
                      ✕
                    </button>
                  </span>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: GUARDIAN & LINKS */}
      {activeTab === "GUARDIAN_LINKS" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 sm:p-7 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Parent / Guardian Contact
            </h2>
            <div>
              <label className={labelClass}>Guardian Full Name</label>
              <input type="text" value={guardianName} onChange={(e) => setGuardianName(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Guardian Phone</label>
              <input type="text" value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} className={inputClass} />
            </div>
          </div>

          <div className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 sm:p-7 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Portfolio &amp; Links
            </h2>
            <div>
              <label className={labelClass}>GitHub URL</label>
              <input type="url" value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>LinkedIn URL</label>
              <input type="url" value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Portfolio / Research URL</label>
              <input type="url" value={portfolioUrl} onChange={(e) => setPortfolioUrl(e.target.value)} className={inputClass} />
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: VERIFIED TRANSCRIPT */}
      {activeTab === "TRANSCRIPT" && (
        <div className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 sm:p-7 space-y-6">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                Enrolled Courses &amp; Scores
              </h2>
              <p className="text-xs text-slate-500">Live verified academic records</p>
            </div>
            <Link href="/dashboard/curriculum" className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold text-xs">
              Open Courses →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {!transcript?.enrolledCourses?.length ? (
              <p className="text-xs text-slate-500">No subjects enrolled yet.</p>
            ) : (
              transcript.enrolledCourses.map((c: any) => (
                <div key={c.subjectId} className="p-4 rounded-2xl bg-slate-50 dark:bg-black/25 border border-slate-100 dark:border-white/5">
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white capitalize">{c.subjectName}</h3>
                  <p className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold mt-1">
                    {c.mentors?.length ? c.mentors.map((m: string) => `Prof. ${m}`).join(", ") : "Mentor assigned soon"}
                  </p>
                </div>
              ))
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-white/10">
            <div className="space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Recent Quizzes ({transcript?.quizzesCompleted || 0})
              </h3>
              {!transcript?.recentQuizAttempts?.length ? (
                <p className="text-xs text-slate-500">No quiz attempts yet.</p>
              ) : (
                transcript.recentQuizAttempts.map((att: any) => (
                  <div key={att.id} className="p-3 rounded-xl bg-slate-50 dark:bg-black/25 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 dark:text-white truncate">{att.quiz?.title}</span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-extrabold text-xs shrink-0">
                      {att.score}/{att.maxScore}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Recent Assignments ({transcript?.assignmentsSubmitted || 0})
              </h3>
              {!transcript?.recentSubmissions?.length ? (
                <p className="text-xs text-slate-500">No assignments submitted yet.</p>
              ) : (
                transcript.recentSubmissions.map((sub: any) => (
                  <div key={sub.id} className="p-3 rounded-xl bg-slate-50 dark:bg-black/25 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 dark:text-white truncate">{sub.assignment?.title}</span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 font-extrabold text-xs shrink-0">
                      {sub.status === "GRADED" ? `${sub.awardedMarks}/${sub.assignment?.maxMarks}` : "Submitted"}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* POLICIES, HELP & ACCOUNT SIGN-OUT ROW */}
      <div className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <Link href="/privacy-policy" className="hover:text-indigo-600">Privacy Policy</Link>
          <Link href="/terms-of-service" className="hover:text-indigo-600">Terms</Link>
          <Link href="/contact-support" className="hover:text-indigo-600">Help &amp; Support</Link>
        </div>
        <button
          type="button"
          onClick={async () => {
            try {
              sessionStorage.clear();
              await fetch("/api/auth/logout", { method: "POST" });
            } catch {}
            window.location.href = "/login";
          }}
          className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-600 text-rose-600 dark:text-rose-300 hover:text-white font-bold text-xs transition-colors"
        >
          Sign Out
        </button>
      </div>
    </div>
  );
}
