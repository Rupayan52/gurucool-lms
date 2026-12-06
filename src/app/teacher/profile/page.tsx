"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { motion } from "framer-motion";

export default function ProfessionalTeacherProfile() {
  const [profile, setProfile] = useState<any>(null);
  const [allSubjects, setAllSubjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [registeringId, setRegisteringId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"PROFILE" | "ROSTER" | "CATALOG">("PROFILE");

  const [editName, setEditName] = useState("");
  const [editBio, setEditBio] = useState("");

  const [activeRoster, setActiveRoster] = useState<any | null>(null);
  const [activeStudent, setActiveStudent] = useState<any | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchProfileData();
  }, []);

  const fetchProfileData = async () => {
    try {
      const res = await fetch("/api/teacher/profile");
      if (res.ok) {
        const data = await res.json();
        setProfile(data.teacher);
        setAllSubjects(data.allSubjects || []);
        setEditName(data.teacher.name);
        setEditBio(data.teacher.bio || "");
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    await fetch("/api/teacher/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: editName, bio: editBio }),
    });
    await fetchProfileData();
    setSaving(false);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64String = reader.result as string;
      setProfile({ ...profile, avatarUrl: base64String });
      await fetch("/api/teacher/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarUrl: base64String }),
      });
    };
    reader.readAsDataURL(file);
  };

  const registerForSubject = async (subjectId: string) => {
    setRegisteringId(subjectId);
    await fetch("/api/teacher/subjects/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subjectId }),
    });
    await fetchProfileData();
    setRegisteringId(null);
  };

  if (loading || !profile) {
    return (
      <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-4">
        <div className="h-44 rounded-3xl gc-skeleton" />
        <div className="h-64 rounded-3xl gc-skeleton" />
      </div>
    );
  }

  const registeredSubjectIds = profile.teacherRegistrations.map((tr: any) => tr.subject.id);
  const availableSubjects = allSubjects.filter((sub) => !registeredSubjectIds.includes(sub.id));
  const totalStudents = profile.teacherRegistrations.reduce(
    (sum: number, tr: any) => sum + (tr.subject.registrations?.length || 0),
    0
  );

  return (
    <div className="p-4 sm:p-6 lg:p-10 max-w-5xl mx-auto pb-28 space-y-5">
      {/* CLEAN FACULTY HEADER CARD */}
      <div className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 shadow-[0_6px_28px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-slate-900 via-indigo-950 to-rose-900 px-5 py-3.5 flex items-start justify-between">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-white text-[11px] font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            Verified Faculty Mentor
          </span>
          <span className="text-[11px] font-semibold text-white/75">
            Member since {profile.createdAt ? new Date(profile.createdAt).toLocaleDateString() : "Active"}
          </span>
        </div>

        <div className="px-5 sm:px-7 pb-6">
          <div className="flex items-end justify-between gap-3">
            <div
              onClick={() => fileInputRef.current?.click()}
              className="-mt-10 w-20 h-20 sm:w-24 sm:h-24 rounded-full border-4 border-white dark:border-[#161925] bg-rose-100 dark:bg-rose-950 shadow-md overflow-hidden relative group cursor-pointer flex items-center justify-center shrink-0"
            >
              {profile.avatarUrl ? (
                <img src={profile.avatarUrl} alt={profile.name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-2xl sm:text-3xl font-extrabold text-rose-600 dark:text-rose-300">
                  {profile.name?.charAt(0)?.toUpperCase() || "F"}
                </span>
              )}
              <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <span className="text-[10px] font-bold text-white">Change</span>
              </div>
              <input
                type="file"
                accept="image/*"
                ref={fileInputRef}
                className="hidden"
                onChange={handleImageUpload}
              />
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleSave}
              disabled={saving}
              className="mt-3 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-indigo-600 hover:bg-indigo-600 text-white font-bold text-xs shadow-sm transition-colors disabled:opacity-50"
            >
              {saving ? "Saving..." : savedToast ? "✓ Profile Saved" : "Save Changes"}
            </motion.button>
          </div>

          <div className="mt-3 mb-5">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {profile.name}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{profile.email}</p>
            <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 mt-1">
              {profile.bio || "Senior Faculty Educator • GuruCool"}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-4 border-t border-slate-100 dark:border-white/10">
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-black/25">
              <p className="text-[10px] font-bold text-slate-500">Active Subjects</p>
              <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                {profile.teacherRegistrations.length}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-black/25">
              <p className="text-[10px] font-bold text-slate-500">Total Students</p>
              <p className="text-lg font-extrabold text-indigo-600 dark:text-indigo-400">
                {totalStudents}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-black/25">
              <p className="text-[10px] font-bold text-slate-500">Open Catalog</p>
              <p className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                {availableSubjects.length}
              </p>
            </div>
          </div>
        </div>

        {/* 3-COLUMN SPRING UNDERLINE TABS */}
        <div className="grid grid-cols-3 border-t border-slate-100 dark:border-white/10 px-2 sm:px-6">
          {(
            [
              { id: "PROFILE", label: "Profile" },
              { id: "ROSTER", label: `Roster (${profile.teacherRegistrations.length})` },
              { id: "CATALOG", label: `Subjects (${availableSubjects.length})` },
            ] as const
          ).map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`relative py-3.5 text-xs sm:text-sm font-bold text-center transition-colors ${
                  active
                    ? "text-indigo-600 dark:text-indigo-400"
                    : "text-slate-500 hover:text-slate-900 dark:text-slate-400"
                }`}
              >
                {t.label}
                {active && (
                  <motion.span
                    layoutId="teacherProfileTabUnderline"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute bottom-0 left-3 right-3 h-[2.5px] rounded-t-full bg-indigo-600 dark:bg-indigo-400"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: PROFILE & BIO */}
      {activeTab === "PROFILE" && (
        <div className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 sm:p-7 space-y-5">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            Faculty Credentials
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[11px] font-bold text-slate-500 block mb-1.5">Full Name</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-500 block mb-1.5">Email Address</label>
              <input
                type="text"
                readOnly
                value={profile.email}
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-500 opacity-70 cursor-not-allowed"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[11px] font-bold text-slate-500 block mb-1.5">
                Academic Bio &amp; Specialization
              </label>
              <textarea
                rows={3}
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
                placeholder="e.g., Faculty of Physics & Quantum Mechanics"
                className="w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500 resize-none"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MY TEACHING ROSTER */}
      {activeTab === "ROSTER" && (
        <div className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 sm:p-7 space-y-4">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            Active Subject Cohorts
          </h2>
          {profile.teacherRegistrations.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              No subjects registered yet. Switch to Add Subjects to pick your courses.
            </p>
          ) : (
            <div className="space-y-2.5">
              {profile.teacherRegistrations.map((tr: any) => (
                <div
                  key={tr.subject.id}
                  className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-black/25 border border-slate-100 dark:border-white/5 flex-wrap"
                >
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {tr.subject.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {tr.subject.registrations?.length || 0} Students Enrolled
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveRoster(tr.subject)}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors"
                  >
                    View Student Roster →
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: AVAILABLE SUBJECTS CATALOG */}
      {activeTab === "CATALOG" && (
        <div className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 sm:p-7 space-y-4">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            Available Subjects to Teach
          </h2>
          {availableSubjects.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              You are already registered for all available subjects.
            </p>
          ) : (
            <div className="space-y-2.5">
              {availableSubjects.map((sub) => (
                <div
                  key={sub.id}
                  className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-black/25 border border-slate-100 dark:border-white/5 flex-wrap"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <span className="text-sm font-bold text-slate-800 dark:text-white">{sub.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => registerForSubject(sub.id)}
                    disabled={registeringId === sub.id}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-50"
                  >
                    {registeringId === sub.id ? "Adding..." : "+ Register"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MODAL 1: ENROLLED STUDENT ROSTER */}
      {activeRoster && !activeStudent && (
        <div
          onClick={() => setActiveRoster(null)}
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-xl max-h-[82vh] flex flex-col overflow-hidden border border-slate-200 dark:border-slate-800"
          >
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {activeRoster.name} Roster
                </h3>
                <p className="text-xs text-slate-500">
                  {activeRoster.registrations?.length || 0} enrolled students
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveRoster(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
              {!activeRoster.registrations?.length ? (
                <p className="text-center py-8 text-xs text-slate-500">No students enrolled yet.</p>
              ) : (
                activeRoster.registrations.map((reg: any) => (
                  <div
                    key={reg.student.id}
                    onClick={() => setActiveStudent({ ...reg.student, subjectName: activeRoster.name })}
                    className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800 hover:border-indigo-400 cursor-pointer transition-all gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 flex items-center justify-center font-extrabold overflow-hidden shrink-0">
                        {reg.student.avatarUrl ? (
                          <img src={reg.student.avatarUrl} alt={reg.student.name} className="w-full h-full object-cover" />
                        ) : (
                          reg.student.name.charAt(0)
                        )}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">{reg.student.name}</h4>
                        <p className="text-xs text-slate-500 truncate">{reg.student.email}</p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 shrink-0">
                      Inspect →
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: STUDENT ACADEMIC OVERVIEW */}
      {activeStudent && (
        <div
          onClick={() => setActiveStudent(null)}
          className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-xl overflow-hidden border border-slate-200 dark:border-slate-800"
          >
            <div className="h-20 bg-gradient-to-r from-indigo-600 to-rose-500 relative">
              <button
                type="button"
                onClick={() => setActiveStudent(null)}
                className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-black/25 text-white text-xs font-bold"
              >
                ✕
              </button>
            </div>
            <div className="px-6 pb-6 -mt-10 space-y-4">
              <div className="flex items-end gap-4">
                <div className="w-20 h-20 rounded-2xl border-4 border-white dark:border-slate-900 bg-indigo-100 dark:bg-indigo-950 overflow-hidden flex items-center justify-center font-extrabold text-2xl text-indigo-700">
                  {activeStudent.avatarUrl ? (
                    <img src={activeStudent.avatarUrl} alt={activeStudent.name} className="w-full h-full object-cover" />
                  ) : (
                    activeStudent.name.charAt(0)
                  )}
                </div>
                <div className="pb-1">
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">{activeStudent.name}</h2>
                  <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400">{activeStudent.subjectName}</p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-black/25 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <p className="text-[10px] font-bold text-slate-400">Institution</p>
                  <p className="font-bold text-slate-800 dark:text-white">{activeStudent.extendedProfile?.institution || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400">Target Track</p>
                  <p className="font-bold text-slate-800 dark:text-white">{activeStudent.extendedProfile?.targetExam || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400">Daily Goal</p>
                  <p className="font-bold text-indigo-600 dark:text-indigo-400">{activeStudent.extendedProfile?.dailyStudyGoalHrs || 4} hrs/day</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400">Phone</p>
                  <p className="font-bold text-slate-800 dark:text-white">{activeStudent.extendedProfile?.phone || "—"}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-[10px] font-bold text-slate-400">Guardian</p>
                  <p className="font-bold text-slate-800 dark:text-white">
                    {activeStudent.extendedProfile?.guardianName
                      ? `${activeStudent.extendedProfile.guardianName} (${activeStudent.extendedProfile.guardianPhone || ""})`
                      : "—"}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-black/25">
                  <p className="text-[10px] font-bold text-slate-400">Quiz Avg</p>
                  <p className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                    {activeStudent.metrics?.quizAvg != null ? `${activeStudent.metrics.quizAvg}%` : "—"}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-black/25">
                  <p className="text-[10px] font-bold text-slate-400">Submitted</p>
                  <p className="text-xl font-extrabold text-indigo-600 dark:text-indigo-400">
                    {activeStudent.metrics?.submittedCount || 0}/{activeStudent.metrics?.totalAssignments || 0}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-black/25">
                  <p className="text-[10px] font-bold text-slate-400">Assign. Avg</p>
                  <p className="text-xl font-extrabold text-amber-600 dark:text-amber-400">
                    {activeStudent.metrics?.assignmentAvg != null ? `${activeStudent.metrics.assignmentAvg}%` : "—"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* GOVERNANCE & SIGN OUT */}
      <div className="rounded-3xl bg-white dark:bg-[#161925] border border-slate-200/90 dark:border-white/10 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs font-semibold text-slate-500">
          <span className="font-bold text-slate-800 dark:text-white">House of GnOvATech</span>
          <Link href="/privacy-policy" className="hover:text-indigo-600">Privacy</Link>
          <Link href="/contact-support" className="hover:text-indigo-600">Support</Link>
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
          Sign Out of Faculty Portal
        </button>
      </div>
    </div>
  );
}
