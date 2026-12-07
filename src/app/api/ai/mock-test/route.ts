import { getStudyGoalConfig } from "@/lib/study-goals";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-guard";
import {
  callCloudAiText,
  enforceAiRateLimit,
  extractJsonFromModel,
} from "@/lib/guruai-engine";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export interface GeneratedMcq {
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  shortcut: string;
  topicTag: string;
}

export async function GET() {
  try {
    const session = await requireAuth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [regs, profile] = await Promise.all([
      prisma.registration.findMany({
        where: { studentId: session.userId },
        include: { subject: { select: { id: true, name: true } } },
      }),
      prisma.studentProfile.findUnique({
        where: { userId: session.userId },
        select: { targetExam: true, academicLevel: true },
      }),
    ]);

    const subjectIds = regs.map((r) => r.subjectId);
    const subjectMap = Object.fromEntries(regs.map((r) => [r.subjectId, r.subject.name]));

    const facultyQuizzes = subjectIds.length
      ? await prisma.academicQuiz.findMany({
          where: { subjectId: { in: subjectIds } },
          orderBy: { createdAt: "desc" },
          include: {
            questions: true,
            attempts: { where: { studentId: session.userId } },
          },
        })
      : [];

    return NextResponse.json({
      targetExam: profile?.targetExam || profile?.academicLevel || "Boards / JEE / B.Tech",
      subjects: regs.map((r) => ({ id: r.subjectId, name: r.subject.name })),
      facultyQuizzes: facultyQuizzes.map((q) => ({
        id: q.id,
        title: q.title,
        description: q.description,
        subjectName: subjectMap[q.subjectId] || "Subject",
        questionCount: q.questions.length,
        attempted: q.attempts.length > 0,
        lastScore: q.attempts[0]
          ? { score: q.attempts[0].score, maxScore: q.attempts[0].maxScore }
          : null,
        questions: q.questions.map((qq) => {
          let opts: string[] = [];
          try {
            opts = JSON.parse(qq.options);
          } catch {}
          return {
            question: qq.questionText,
            options: opts.slice(0, 4),
            correctIndex: qq.correctIndex,
            explanation: `Correct answer: ${opts[qq.correctIndex] || "See faculty notes"}`,
            shortcut: "Review your chapter notes for this concept.",
            topicTag: q.title,
          };
        }),
      })),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load mock lab" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    if (!session) {
      return NextResponse.json({ error: "Please sign in to generate mock tests." }, { status: 401 });
    }

    const allowed = await enforceAiRateLimit(`mock:${session.userId}`, 10, 60000);
    if (!allowed) {
      return NextResponse.json(
        { error: "Please wait a moment before generating another test." },
        { status: 429 }
      );
    }

    const {
      subject = "Physics",
      topic = "Core Concepts",
      examLevel = "JEE / Boards",
      difficulty = "Medium",
      count = 5,
    } = (await req.json()) as {
      subject?: string;
      topic?: string;
      examLevel?: string;
      difficulty?: "Easy" | "Medium" | "Hard";
      count?: number;
    };

    const safeCount = Math.min(12, Math.max(3, Number(count) || 5));

    const stuProf = await prisma.studentProfile.findUnique({ where: { userId: session.userId }, select: { targetExam: true } }).catch(() => null);
    const goalCfg = getStudyGoalConfig(stuProf?.targetExam || examLevel);
    const systemPrompt = [
      goalCfg.aiDirective,
      "You are an expert Indian exam paper setter creating high-precision multiple-choice questions for GuruCool.",
      "Every question MUST have exactly 4 distinct options, 1 unambiguous correctIndex (0-3), a crisp 1-sentence explanation, and a short 1-line exam shortcut. Use plain Unicode math symbols (Δ, θ, √, ², →) instead of LaTeX backslashes.",
      "Return ONLY a valid JSON object matching this exact schema (no markdown fences, no intro):",
      "{",
      '  "title": "Short crisp test title",',
      '  "questions": [',
      "    {",
      '      "question": "Clear question text",',
      '      "options": ["Option A", "Option B", "Option C", "Option D"],',
      '      "correctIndex": 0,',
      '      "explanation": "Clear 2-line explanation of why this option is right",',
      '      "shortcut": "1-line formula or memory trick",',
      '      "topicTag": "Sub-topic name"',
      "    }",
      "  ]",
      "}",
    ].join("\n");

    const userPrompt = `Create ${safeCount} ${difficulty}-difficulty MCQs for Subject: "${subject}", Topic: "${topic}", Target Level: "${examLevel}". Ensure mathematical accuracy and zero duplicate options. Return strict JSON.`;

    const { content } = await callCloudAiText({
      system: systemPrompt,
      user: userPrompt,
      maxTokens: Math.min(2000, safeCount * 190 + 220),
      temperature: 0.3,
    });

    const parsed = extractJsonFromModel<{ title?: string; questions?: GeneratedMcq[] }>(content);
    const validQuestions = (parsed?.questions || []).filter(
      (q) =>
        q &&
        typeof q.question === "string" &&
        Array.isArray(q.options) &&
        q.options.length === 4 &&
        typeof q.correctIndex === "number" &&
        q.correctIndex >= 0 &&
        q.correctIndex <= 3
    );

    if (validQuestions.length === 0) {
      return NextResponse.json(
        { error: "AI returned an incomplete question set. Tap Generate again." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      title: parsed?.title || `${subject}: ${topic} Sprint`,
      subject,
      topic,
      difficulty,
      questions: validQuestions,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to generate mock test." },
      { status: 500 }
    );
  }
}
