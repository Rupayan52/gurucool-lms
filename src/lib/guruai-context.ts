import { getStudyGoalConfig } from "@/lib/study-goals";
import { prisma } from "@/lib/prisma";

export interface UserAiContext {
  role: "STUDENT" | "TEACHER";
  fullName: string;
  firstName: string;
  summaryBlock: string;
  contextTag: string;
}

function safeParseStringArray(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function extractKeywords(text: string): string[] {
  const stop = new Set([
    "what", "when", "where", "which", "with", "that", "this", "from", "have",
    "help", "about", "explain", "please", "could", "would", "should", "there",
    "their", "into", "some", "give", "make", "need", "want", "tell", "know",
    "solve", "doubt", "question", "chapter", "topic", "subject", "class",
  ]);
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 4 && !stop.has(w))
    )
  ).slice(0, 8);
}

export async function buildPersonalizedAiContext(
  userId: string,
  portalRole: "STUDENT" | "TEACHER",
  currentQuestion: string
): Promise<UserAiContext> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, role: true, bio: true },
  });

  const fullName = user?.name || (portalRole === "TEACHER" ? "Professor" : "Student");
  const firstName = fullName.split(" ")[0] || fullName;
  const effectiveRole: "STUDENT" | "TEACHER" = user?.role === "TEACHER" ? "TEACHER" : "STUDENT";

  if (effectiveRole === "TEACHER") {
    return buildTeacherContext(userId, fullName, firstName, user?.bio || null, currentQuestion);
  }
  return buildStudentContext(userId, fullName, firstName, user?.bio || null, currentQuestion);
}

async function buildStudentContext(
  studentId: string,
  fullName: string,
  firstName: string,
  bio: string | null,
  currentQuestion: string
): Promise<UserAiContext> {
  try {
    const [
      profile,
      registrations,
      quizAttempts,
      submissions,
      recentDoubts,
      recentAiChats,
    ] = await Promise.all([
      prisma.studentProfile.findUnique({ where: { userId: studentId } }),
      prisma.registration.findMany({
        where: { studentId },
        include: {
          subject: {
            include: {
              courseClass: true,
              teacherRegistrations: {
                include: {
                  teacher: { select: { id: true, name: true, bio: true } },
                },
              },
            },
          },
        },
      }),
      prisma.academicQuizAttempt.findMany({
        where: { studentId },
        orderBy: { submittedAt: "desc" },
        take: 8,
        include: { quiz: { select: { id: true, title: true, subjectId: true } } },
      }),
      prisma.academicSubmission.findMany({
        where: { studentId },
        orderBy: { submittedAt: "desc" },
        take: 6,
        include: {
          assignment: {
            select: { id: true, title: true, subjectId: true, maxMarks: true, dueDate: true },
          },
        },
      }),
      prisma.academicDoubt.findMany({
        where: { studentId },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.aiDoubtResolution.findMany({
        where: { studentId },
        orderBy: { createdAt: "desc" },
        take: 3,
        select: { question: true, status: true },
      }),
    ]);

    const subjectIds = registrations.map((r) => r.subjectId);
    const subjectNameMap = Object.fromEntries(
      registrations.map((r) => [r.subjectId, r.subject.name])
    );

    // Secondary fast parallel query for syllabus notes, pending assignments & live sessions
    const [modules, allAssignments, upcomingSessions] = subjectIds.length
      ? await Promise.all([
          prisma.curriculumModule.findMany({
            where: { subjectId: { in: subjectIds } },
            include: {
              topics: { select: { title: true, contentType: true, bodyText: true } },
            },
            orderBy: { createdAt: "desc" },
            take: 14,
          }),
          prisma.academicAssignment.findMany({
            where: { subjectId: { in: subjectIds } },
            orderBy: { createdAt: "desc" },
            take: 8,
            select: { id: true, title: true, subjectId: true, dueDate: true, maxMarks: true },
          }),
          prisma.liveClassSession.findMany({
            where: {
              subjectId: { in: subjectIds },
              status: { in: ["LIVE", "SCHEDULED"] },
            },
            orderBy: { scheduledAt: "asc" },
            take: 4,
            select: { title: true, subjectId: true, agenda: true, status: true, scheduledAt: true },
          }),
        ])
      : [[], [], []];

    const lines: string[] = [];

    // 1. Identity & Learning Preferences
    const skills = safeParseStringArray(profile?.skillsTags);
    const identityParts = [
      `Name: ${fullName}`,
      profile?.academicLevel ? `Level: ${profile.academicLevel}` : null,
      profile?.targetExam ? `Target Exam: ${profile.targetExam} — ${getStudyGoalConfig(profile.targetExam).aiDirective}` : null,
      profile?.institution ? `Institution: ${profile.institution}` : null,
      profile?.learningStyle ? `Preferred Learning Style: ${profile.learningStyle}` : null,
      profile?.dailyStudyGoalHrs ? `Daily Study Goal: ${profile.dailyStudyGoalHrs} hrs/day` : null,
      profile?.careerGoals ? `Career Goal: ${profile.careerGoals.slice(0, 120)}` : null,
      skills.length ? `Skills/Interests: ${skills.slice(0, 6).join(", ")}` : null,
      bio ? `Bio: ${bio.slice(0, 120)}` : null,
    ].filter(Boolean);
    lines.push(`STUDENT PROFILE: ${identityParts.join(" | ")}`);

    // 2. Enrolled Subjects & Assigned Professors
    if (registrations.length > 0) {
      const enrolledList = registrations.map((r) => {
        const teachers = r.subject.teacherRegistrations
          .map((tr) => `Prof. ${tr.teacher.name}`)
          .join(", ");
        const cls = r.subject.courseClass?.name ? ` (${r.subject.courseClass.name})` : "";
        return `${r.subject.name}${cls}${teachers ? ` — ${teachers}` : ""}`;
      });
      lines.push(`ENROLLED SUBJECTS: ${enrolledList.join("; ")}`);
    } else {
      lines.push("ENROLLED SUBJECTS: None enrolled yet.");
    }

    // 3. Quiz Performance & Strengths/Weaknesses
    if (quizAttempts.length > 0) {
      let earned = 0;
      let total = 0;
      const quizSummaries = quizAttempts.slice(0, 5).map((a) => {
        earned += a.score;
        total += a.maxScore;
        const pct = a.maxScore > 0 ? Math.round((a.score / a.maxScore) * 100) : 0;
        const sub = subjectNameMap[a.quiz.subjectId] || "";
        return `${a.quiz.title}${sub ? ` (${sub})` : ""}: ${a.score}/${a.maxScore} (${pct}%)`;
      });
      const avgPct = total > 0 ? Math.round((earned / total) * 100) : 0;
      lines.push(`QUIZ PERFORMANCE (Avg ${avgPct}%): ${quizSummaries.join(" | ")}`);
    }

    // 4. Pending & Graded Assignments
    const submittedIds = new Set(submissions.map((s) => s.assignmentId));
    const pendingAssignments = allAssignments.filter((a) => !submittedIds.has(a.id));
    if (pendingAssignments.length > 0) {
      const pendingStr = pendingAssignments.slice(0, 4).map((a) => {
        const due = a.dueDate ? ` due ${new Date(a.dueDate).toLocaleDateString()}` : "";
        return `${a.title} (${subjectNameMap[a.subjectId] || "Course"}${due})`;
      });
      lines.push(`PENDING ASSIGNMENTS: ${pendingStr.join(" | ")}`);
    }

    const gradedSubs = submissions.filter((s) => s.status === "GRADED");
    if (gradedSubs.length > 0) {
      const gradedStr = gradedSubs.slice(0, 3).map((s) => {
        const fb = s.teacherFeedback ? ` — Feedback: "${s.teacherFeedback.slice(0, 80)}"` : "";
        return `${s.assignment.title}: ${s.awardedMarks}/${s.assignment.maxMarks}${fb}`;
      });
      lines.push(`RECENT GRADED WORK: ${gradedStr.join(" | ")}`);
    }

    // 5. Open / Recent Faculty Doubts
    if (recentDoubts.length > 0) {
      const doubtStr = recentDoubts.slice(0, 4).map((d) => {
        const sub = subjectNameMap[d.subjectId] || "Subject";
        return `[${d.status}] ${d.title} (${sub})`;
      });
      lines.push(`FACULTY DOUBT TICKETS: ${doubtStr.join(" | ")}`);
    }

    // 6. Upcoming / Live Classes
    if (upcomingSessions.length > 0) {
      const liveStr = upcomingSessions.map((s) => {
        const when = new Date(s.scheduledAt).toLocaleString("en-IN", {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        });
        return `[${s.status}] ${s.title} (${subjectNameMap[s.subjectId] || "Class"}, ${when})`;
      });
      lines.push(`UPCOMING LIVE CLASSES: ${liveStr.join(" | ")}`);
    }

    // 7. Syllabus RAG: Match Faculty TopicContent Notes to the Student's Question
    if (modules.length > 0) {
      const keywords = extractKeywords(currentQuestion);
      const matchedNotes: string[] = [];

      for (const mod of modules) {
        for (const t of mod.topics) {
          const haystack = `${mod.title} ${t.title} ${t.bodyText || ""}`.toLowerCase();
          if (keywords.some((kw) => haystack.includes(kw))) {
            const snippet = t.bodyText ? `: ${t.bodyText.replace(/\s+/g, " ").slice(0, 260)}` : "";
            matchedNotes.push(`[${mod.title} > ${t.title}]${snippet}`);
          }
          if (matchedNotes.length >= 2) break;
        }
        if (matchedNotes.length >= 2) break;
      }

      if (matchedNotes.length > 0) {
        lines.push(`RELEVANT FACULTY SYLLABUS NOTES: ${matchedNotes.join(" || ")}`);
      } else {
        const modTitles = modules.slice(0, 5).map((m) => m.title);
        lines.push(`AVAILABLE COURSE MODULES: ${modTitles.join(", ")}`);
      }
    }

    // 8. Recent AI Study Continuity
    if (recentAiChats.length > 0) {
      lines.push(
        `RECENT STUDY QUESTIONS: ${recentAiChats
          .map((c) => c.question.slice(0, 70))
          .join(" | ")}`
      );
    }

    const contextTag = profile?.targetExam
      ? `Personalized for ${profile.targetExam} & your syllabus`
      : registrations.length > 0
      ? `Synced with ${registrations.length} subject${registrations.length === 1 ? "" : "s"} & grades`
      : "Personalized 24/7 Cloud Tutor";

    return {
      role: "STUDENT",
      fullName,
      firstName,
      summaryBlock: lines.join("\n"),
      contextTag,
    };
  } catch (err) {
    console.error("Student AI context loader fallback:", err);
    return {
      role: "STUDENT",
      fullName,
      firstName,
      summaryBlock: `STUDENT PROFILE: Name: ${fullName}`,
      contextTag: "24/7 Cloud Tutor",
    };
  }
}

async function buildTeacherContext(
  teacherId: string,
  fullName: string,
  firstName: string,
  bio: string | null,
  currentQuestion: string
): Promise<UserAiContext> {
  try {
    const [teacherRegs, modules, quizzes, assignments, sessions] = await Promise.all([
      prisma.teacherRegistration.findMany({
        where: { teacherId },
        include: {
          subject: {
            include: {
              courseClass: true,
              registrations: {
                include: { student: { select: { id: true, name: true } } },
              },
            },
          },
        },
      }),
      prisma.curriculumModule.findMany({
        where: { teacherId },
        include: { topics: { select: { title: true, contentType: true, bodyText: true } } },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.academicQuiz.findMany({
        where: { teacherId },
        include: {
          attempts: { select: { studentId: true, score: true, maxScore: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
      prisma.academicAssignment.findMany({
        where: { teacherId },
        include: {
          submissions: { select: { studentId: true, status: true, awardedMarks: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
      prisma.liveClassSession.findMany({
        where: { teacherId },
        orderBy: { scheduledAt: "desc" },
        take: 5,
        include: { _count: { select: { attendances: true } } },
      }),
    ]);

    const subjectIds = teacherRegs.map((tr) => tr.subjectId);
    const subjectNameMap = Object.fromEntries(
      teacherRegs.map((tr) => [tr.subjectId, tr.subject.name])
    );

    // Map all students across this teacher's subjects
    const studentNameMap: Record<string, string> = {};
    teacherRegs.forEach((tr) => {
      tr.subject.registrations.forEach((reg) => {
        studentNameMap[reg.student.id] = reg.student.name;
      });
    });

    const rawDoubts = await prisma.academicDoubt.findMany({
      where: {
        OR: [{ teacherId }, ...(subjectIds.length ? [{ subjectId: { in: subjectIds } }] : [])],
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    // Hydrate any missing student names from doubts/submissions/attempts
    const missingStudentIds = Array.from(
      new Set([
        ...rawDoubts.map((d) => d.studentId),
        ...quizzes.flatMap((q) => q.attempts.map((a) => a.studentId)),
        ...assignments.flatMap((a) => a.submissions.map((s) => s.studentId)),
      ])
    ).filter((id) => !studentNameMap[id]);

    if (missingStudentIds.length > 0) {
      const extraStudents = await prisma.user.findMany({
        where: { id: { in: missingStudentIds } },
        select: { id: true, name: true },
      });
      extraStudents.forEach((u) => {
        studentNameMap[u.id] = u.name;
      });
    }

    const lines: string[] = [];

    // 1. Faculty Identity
    lines.push(
      `FACULTY PROFILE: Prof. ${fullName}${bio ? ` | Bio: ${bio.slice(0, 140)}` : ""}`
    );

    // 2. Taught Subjects & Student Roster
    if (teacherRegs.length > 0) {
      const subjSummaries = teacherRegs.map((tr) => {
        const names = tr.subject.registrations.map((r) => r.student.name);
        const cls = tr.subject.courseClass?.name ? ` (${tr.subject.courseClass.name})` : "";
        const rosterPreview = names.length
          ? ` — ${names.length} students (${names.slice(0, 8).join(", ")}${names.length > 8 ? "..." : ""})`
          : " — 0 students enrolled";
        return `${tr.subject.name}${cls}${rosterPreview}`;
      });
      lines.push(`SUBJECTS & ROSTERS: ${subjSummaries.join("; ")}`);
    } else {
      lines.push("SUBJECTS & ROSTERS: No subjects registered yet.");
    }

    // 3. Open Student Doubts (High Priority for Teacher Co-Pilot)
    const openDoubts = rawDoubts.filter((d) => d.status === "OPEN");
    if (openDoubts.length > 0) {
      const doubtItems = openDoubts.slice(0, 5).map((d) => {
        const sName = studentNameMap[d.studentId] || "Student";
        const sub = subjectNameMap[d.subjectId] || "Subject";
        return `${sName} (${sub}): "${d.title}" — ${d.description.replace(/\s+/g, " ").slice(0, 140)}`;
      });
      lines.push(`OPEN STUDENT DOUBTS (${openDoubts.length}): ${doubtItems.join(" || ")}`);
    } else {
      lines.push("OPEN STUDENT DOUBTS: 0 pending doubts.");
    }

    // 4. Quiz Analytics & Struggling Students
    if (quizzes.length > 0) {
      const quizStats: string[] = [];
      const struggling: string[] = [];

      quizzes.slice(0, 5).forEach((q) => {
        if (q.attempts.length === 0) {
          quizStats.push(`${q.title}: 0 attempts`);
          return;
        }
        let sumPct = 0;
        q.attempts.forEach((att) => {
          const pct = att.maxScore > 0 ? Math.round((att.score / att.maxScore) * 100) : 0;
          sumPct += pct;
          if (pct < 60) {
            struggling.push(`${studentNameMap[att.studentId] || "Student"} (${pct}% in ${q.title})`);
          }
        });
        const avg = Math.round(sumPct / q.attempts.length);
        quizStats.push(`${q.title}: avg ${avg}% (${q.attempts.length} attempts)`);
      });

      lines.push(`QUIZ ANALYTICS: ${quizStats.join(" | ")}`);
      if (struggling.length > 0) {
        lines.push(`STUDENTS NEEDING EXTRA SUPPORT: ${struggling.slice(0, 5).join(", ")}`);
      }
    }

    // 5. Pending Grading Queue
    const ungraded: string[] = [];
    assignments.forEach((a) => {
      a.submissions
        .filter((s) => s.status !== "GRADED")
        .forEach((s) => {
          ungraded.push(`${studentNameMap[s.studentId] || "Student"} -> ${a.title}`);
        });
    });
    if (ungraded.length > 0) {
      lines.push(`PENDING GRADING (${ungraded.length}): ${ungraded.slice(0, 6).join(" | ")}`);
    }

    // 6. Published Curriculum Modules & Matched Notes
    if (modules.length > 0) {
      const keywords = extractKeywords(currentQuestion);
      const matched: string[] = [];
      for (const m of modules) {
        for (const t of m.topics) {
          if (keywords.some((kw) => `${m.title} ${t.title}`.toLowerCase().includes(kw))) {
            matched.push(`${m.title} > ${t.title}`);
          }
        }
      }
      lines.push(
        `PUBLISHED MODULES (${modules.length}): ${modules
          .slice(0, 6)
          .map((m) => `${m.title} (${m.topics.length} topics)`)
          .join(" | ")}`
      );
      if (matched.length > 0) {
        lines.push(`MATCHING SYLLABUS TOPICS: ${matched.slice(0, 4).join(", ")}`);
      }
    }

    // 7. Live Class Sessions
    if (sessions.length > 0) {
      const sessStr = sessions.slice(0, 3).map((s) => {
        const when = new Date(s.scheduledAt).toLocaleString("en-IN", {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        });
        return `[${s.status}] ${s.title} (${when}, ${s._count.attendances} attended)`;
      });
      lines.push(`RECENT/UPCOMING LIVE CLASSES: ${sessStr.join(" | ")}`);
    }

    const totalStudents = Object.keys(studentNameMap).length;
    const contextTag = `Synced with ${teacherRegs.length} subject${
      teacherRegs.length === 1 ? "" : "s"
    } • ${totalStudents} student${totalStudents === 1 ? "" : "s"} • ${openDoubts.length} open doubts`;

    return {
      role: "TEACHER",
      fullName,
      firstName,
      summaryBlock: lines.join("\n"),
      contextTag,
    };
  } catch (err) {
    console.error("Teacher AI context loader fallback:", err);
    return {
      role: "TEACHER",
      fullName,
      firstName,
      summaryBlock: `FACULTY PROFILE: Prof. ${fullName}`,
      contextTag: "Faculty Co-Pilot",
    };
  }
}
