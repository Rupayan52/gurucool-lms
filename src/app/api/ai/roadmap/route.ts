import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-guard";
import { getStudyGoalConfig } from "@/lib/study-goals";
import { buildPersonalizedAiContext } from "@/lib/guruai-context";
import {
  callCloudAiJson,
  enforceAiRateLimit,
} from "@/lib/guruai-engine";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

interface RoadmapTask {
  id: string;
  dayLabel: string;
  subject: string;
  title: string;
  durationMins: number;
  priority: "HIGH" | "MEDIUM" | "REVISION";
  aiPrompt: string;
}

interface RoadmapPlan {
  strategyHeadline: string;
  dailySplitSummary: string;
  milestones: RoadmapTask[];
}

export async function GET() {
  try {
    const session = await requireAuth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [regs, profile, attempts] = await Promise.all([
      prisma.registration.findMany({
        where: { studentId: session.userId },
        include: { subject: { select: { id: true, name: true } } },
      }),
      prisma.studentProfile.findUnique({
        where: { userId: session.userId },
        select: { targetExam: true, academicLevel: true },
      }),
      prisma.academicQuizAttempt.findMany({
        where: { studentId: session.userId },
        orderBy: { submittedAt: "desc" },
        take: 15,
        include: { quiz: { select: { title: true, subjectId: true } } },
      }),
    ]);

    const subjMap = Object.fromEntries(regs.map((r) => [r.subjectId, r.subject.name]));

    return NextResponse.json({
      studentName: session.name,
      targetExam: profile?.targetExam || profile?.academicLevel || "Class 9-12 Boards",
      subjects: regs.map((r) => ({ id: r.subjectId, name: r.subject.name })),
      recentScores: attempts.map((a) => ({
        quizTitle: a.quiz.title,
        subject: subjMap[a.quiz.subjectId] || "Subject",
        pct: a.maxScore > 0 ? Math.round((a.score / a.maxScore) * 100) : 0,
      })),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load Disha context" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    if (!session) {
      return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
    }

    const allowed = await enforceAiRateLimit(`roadmap:${session.userId}`, 12, 60000);
    if (!allowed) {
      return NextResponse.json({ error: "Too many roadmap requests. Wait a moment." }, { status: 429 });
    }

    const {
      targetExam = "Boards / Competitive Exam",
      daysRemaining = 30,
      dailyHours = 3,
      subjects = ["Physics", "Chemistry", "Mathematics"],
      weakFocus = "",
    } = (await req.json()) as {
      targetExam?: string;
      daysRemaining?: number;
      dailyHours?: number;
      subjects?: string[];
      weakFocus?: string;
    };

    const [stuProf, userContext] = await Promise.all([
      prisma.studentProfile
        .findUnique({ where: { userId: session.userId }, select: { targetExam: true } })
        .catch(() => null),
      buildPersonalizedAiContext(
        session.userId,
        "STUDENT",
        `${targetExam} ${weakFocus} ${subjects.join(" ")}`
      ).catch(() => null),
    ]);

    const goalCfg = getStudyGoalConfig(stuProf?.targetExam || targetExam);
    const subjectList = subjects.length ? subjects.join(", ") : "Core Subjects";

    const systemPrompt = [
      goalCfg.aiDirective,
      "You are Disha, GuruCool's elite strategic exam planner for Indian students.",
      "Build a realistic, high-ROI 7-day study sprint grounded in the student's real pending assignments, quiz gaps, exam countdown, and daily hour budget.",
      "Make every milestone specific and actionable—and craft each `aiPrompt` so tapping it launches a focused coaching session in GuruAI.",
      userContext?.summaryBlock
        ? `\n=== LIVE STUDENT DATABASE DOSSIER ===\n${userContext.summaryBlock.slice(0, 1400)}`
        : "",
      "JSON schema:",
      "{",
      '  "strategyHeadline": "Motivating 1-sentence strategy summary",',
      '  "dailySplitSummary": "Exact split of daily hours across concepts, practice & revision",',
      '  "milestones": [',
      "    {",
      '      "id": "m1",',
      '      "dayLabel": "Day 1 • Foundation",',
      '      "subject": "Subject name",',
      '      "title": "Concrete actionable study milestone",',
      '      "durationMins": 60,',
      '      "priority": "HIGH",',
      '      "aiPrompt": "Specific prompt to open GuruAI and execute this milestone"',
      "    }",
      "  ]",
      "}",
    ].join("\n");

    const userPrompt = `Student: ${session.name}. Target Exam: ${goalCfg.examLevel} (${targetExam}). Days left: ${daysRemaining}. Daily study budget: ${dailyHours} hrs/day. Subjects: ${subjectList}. ${
      weakFocus ? `Priority weak area: ${weakFocus}.` : ""
    } Create 7 concrete daily milestones (m1 to m7). Return strict JSON.`;

    const { data: parsed, model } = await callCloudAiJson<RoadmapPlan>({
      system: systemPrompt,
      user: userPrompt,
      task: "REASONING",
      maxTokens: 1550,
      temperature: 0.25,
      validate: (d) => Array.isArray(d?.milestones) && d.milestones.length >= 3,
    });

    return NextResponse.json({
      success: true,
      model,
      plan: {
        strategyHeadline:
          parsed.strategyHeadline || `Focused ${daysRemaining}-day sprint for ${targetExam}`,
        dailySplitSummary:
          parsed.dailySplitSummary || `${dailyHours} hrs/day balanced across theory and active recall`,
        milestones: parsed.milestones.map((m, idx) => ({
          id: m.id || `m-${idx + 1}`,
          dayLabel: m.dayLabel || `Day ${idx + 1}`,
          subject: m.subject || subjects[0] || "Core",
          title: m.title,
          durationMins: Number(m.durationMins) || 45,
          priority: (["HIGH", "MEDIUM", "REVISION"].includes(m.priority) ? m.priority : "HIGH") as
            | "HIGH"
            | "MEDIUM"
            | "REVISION",
          aiPrompt: m.aiPrompt || `Teach me ${m.title} in ${m.subject} with key exam points.`,
        })),
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to generate roadmap" }, { status: 500 });
  }
}
