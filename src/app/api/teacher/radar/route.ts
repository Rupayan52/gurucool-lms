import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-guard";
import {
  callCloudAiJson,
  enforceAiRateLimit,
} from "@/lib/guruai-engine";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await requireAuth(["TEACHER", "ADMIN"], "TEACHER");
    if (!session) {
      return NextResponse.json({ error: "Faculty authorization required." }, { status: 403 });
    }

    const teacherRegs = await prisma.teacherRegistration.findMany({
      where: { teacherId: session.userId },
      include: { subject: { select: { id: true, name: true } } },
    });

    const subjectIds = teacherRegs.map((r) => r.subjectId);
    if (subjectIds.length === 0) {
      return NextResponse.json({ students: [], summary: { total: 0, critical: 0, watch: 0, onTrack: 0 } });
    }

    const [enrollments, quizzes, assignments, openDoubts] = await Promise.all([
      prisma.registration.findMany({
        where: { subjectId: { in: subjectIds } },
        include: {
          student: { select: { id: true, name: true, email: true } },
          subject: { select: { id: true, name: true } },
        },
      }),
      prisma.academicQuiz.findMany({
        where: { subjectId: { in: subjectIds }, teacherId: session.userId },
        include: { attempts: true },
      }),
      prisma.academicAssignment.findMany({
        where: { subjectId: { in: subjectIds }, teacherId: session.userId },
        include: { submissions: true },
      }),
      prisma.academicDoubt.findMany({
        where: { teacherId: session.userId, status: "OPEN" },
      }),
    ]);

    const studentMap = new Map<
      string,
      {
        studentId: string;
        name: string;
        email: string;
        subjectIds: Set<string>;
        subjectNames: Set<string>;
      }
    >();

    for (const enr of enrollments) {
      const existing = studentMap.get(enr.studentId);
      if (existing) {
        existing.subjectIds.add(enr.subjectId);
        existing.subjectNames.add(enr.subject.name);
      } else {
        studentMap.set(enr.studentId, {
          studentId: enr.studentId,
          name: enr.student.name,
          email: enr.student.email,
          subjectIds: new Set([enr.subjectId]),
          subjectNames: new Set([enr.subject.name]),
        });
      }
    }

    const radarRows = Array.from(studentMap.values()).map((st) => {
      const relevantQuizzes = quizzes.filter((q) => st.subjectIds.has(q.subjectId));
      const myAttempts = relevantQuizzes.flatMap((q) =>
        q.attempts.filter((a) => a.studentId === st.studentId)
      );
      const avgQuizPct = myAttempts.length
        ? Math.round(
            myAttempts.reduce(
              (acc, a) => acc + (a.maxScore > 0 ? (a.score / a.maxScore) * 100 : 0),
              0
            ) / myAttempts.length
          )
        : null;

      const relevantAssignments = assignments.filter((a) => st.subjectIds.has(a.subjectId));
      const submittedAssignmentIds = new Set(
        relevantAssignments
          .filter((a) => a.submissions.some((s) => s.studentId === st.studentId))
          .map((a) => a.id)
      );
      const pendingAssignments = Math.max(0, relevantAssignments.length - submittedAssignmentIds.size);

      const studentOpenDoubts = openDoubts.filter((d) => d.studentId === st.studentId).length;
      const missedQuizzes = Math.max(0, relevantQuizzes.length - myAttempts.length);

      let riskScore = 0;
      const reasons: string[] = [];

      if (avgQuizPct !== null && avgQuizPct < 55) {
        riskScore += 50;
        reasons.push(`Low quiz average (${avgQuizPct}%)`);
      } else if (avgQuizPct !== null && avgQuizPct < 72) {
        riskScore += 25;
        reasons.push(`Borderline quiz score (${avgQuizPct}%)`);
      }

      if (pendingAssignments >= 2) {
        riskScore += 35;
        reasons.push(`${pendingAssignments} assignments pending`);
      } else if (pendingAssignments === 1) {
        riskScore += 18;
        reasons.push("1 assignment pending");
      }

      if (missedQuizzes >= 2) {
        riskScore += 25;
        reasons.push(`${missedQuizzes} unattempted quizzes`);
      } else if (missedQuizzes === 1) {
        riskScore += 10;
        reasons.push("1 unattempted quiz");
      }

      if (studentOpenDoubts >= 2) {
        riskScore += 20;
        reasons.push(`${studentOpenDoubts} unresolved doubts waiting`);
      } else if (studentOpenDoubts === 1) {
        riskScore += 10;
        reasons.push("1 open doubt awaiting reply");
      }

      const riskLevel: "CRITICAL" | "WATCH" | "ON_TRACK" =
        riskScore >= 45 ? "CRITICAL" : riskScore >= 20 ? "WATCH" : "ON_TRACK";

      if (reasons.length === 0) {
        reasons.push("Steady participation and up-to-date coursework");
      }

      return {
        studentId: st.studentId,
        name: st.name,
        email: st.email,
        subjects: Array.from(st.subjectNames),
        avgQuizPct,
        quizzesAttempted: myAttempts.length,
        totalQuizzes: relevantQuizzes.length,
        pendingAssignments,
        openDoubts: studentOpenDoubts,
        riskScore: Math.min(100, riskScore),
        riskLevel,
        reasons,
      };
    });

    radarRows.sort((a, b) => b.riskScore - a.riskScore);

    return NextResponse.json({
      students: radarRows,
      summary: {
        total: radarRows.length,
        critical: radarRows.filter((s) => s.riskLevel === "CRITICAL").length,
        watch: radarRows.filter((s) => s.riskLevel === "WATCH").length,
        onTrack: radarRows.filter((s) => s.riskLevel === "ON_TRACK").length,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load radar" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAuth(["TEACHER", "ADMIN"], "TEACHER");
    if (!session) {
      return NextResponse.json({ error: "Faculty authorization required." }, { status: 403 });
    }

    const allowed = await enforceAiRateLimit(`teacher_radar:${session.userId}`, 15, 60000);
    if (!allowed) {
      return NextResponse.json({ error: "Please wait a moment." }, { status: 429 });
    }

    const { studentName, subjects, avgQuizPct, pendingAssignments, openDoubts, reasons } =
      await req.json();

    const systemPrompt = [
      "You are GuruAI Faculty Co-Pilot helping a professor support a student proactively.",
      "Return ONLY valid JSON (no markdown fences):",
      "{",
      '  "actionPlan": ["Step 1 ...", "Step 2 ...", "Step 3 ..."],',
      '  "nudgeMessage": "Warm, motivating 2-3 sentence message the teacher can copy and send directly to the student"',
      "}",
    ].join("\n");

    const userPrompt = `Professor: ${session.name}. Student: ${studentName}. Subjects: ${(subjects || []).join(", ")}. Quiz Avg: ${
      avgQuizPct ?? "No quiz yet"
    }%. Pending Assignments: ${pendingAssignments}. Open Doubts: ${openDoubts}. Signals: ${(reasons || []).join("; ")}. Return strict JSON.`;

    const { data: parsed, model } = await callCloudAiJson<{
      actionPlan?: string[];
      nudgeMessage?: string;
    }>({
      system: systemPrompt,
      user: userPrompt,
      task: "TUTOR",
      maxTokens: 750,
      temperature: 0.28,
      validate: (d) => Array.isArray(d?.actionPlan) && typeof d?.nudgeMessage === "string",
    });

    return NextResponse.json({
      success: true,
      model,
      plan: {
        actionPlan: parsed?.actionPlan || [
          "Schedule a quick 10-minute 1-on-1 check-in in Resolution Center.",
          "Resolve any pending doubts and assign one foundational practice set.",
          "Follow up on pending assignment milestones this week.",
        ],
        nudgeMessage:
          parsed?.nudgeMessage ||
          `Hi ${studentName}, I noticed a few items pending in your batch. Let's connect for 10 minutes this week so we can clear any doubts and keep you on track!`,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to generate intervention plan" }, { status: 500 });
  }
}
