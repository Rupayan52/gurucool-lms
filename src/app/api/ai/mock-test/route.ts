import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-guard";
import { getStudyGoalConfig } from "@/lib/study-goals";
import {
  callCloudAiJson,
  enforceAiRateLimit,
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
      targetExam: profile?.targetExam || profile?.academicLevel || "Class 9-12 Boards",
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

    const allowed = await enforceAiRateLimit(`mock:${session.userId}`, 12, 60000);
    if (!allowed) {
      return NextResponse.json(
        { error: "Please wait a moment before generating another test." },
        { status: 429 }
      );
    }

    const {
      subject = "Physics",
      topic = "Core Concepts",
      examLevel = "Boards / JEE / NEET",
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

    // Pull student goal + matching faculty syllabus notes in parallel
    const [stuProf, regs] = await Promise.all([
      prisma.studentProfile
        .findUnique({ where: { userId: session.userId }, select: { targetExam: true } })
        .catch(() => null),
      prisma.registration
        .findMany({
          where: { studentId: session.userId },
          include: { subject: { select: { id: true, name: true } } },
        })
        .catch(() => []),
    ]);

    const goalCfg = getStudyGoalConfig(stuProf?.targetExam || examLevel);

    let syllabusNotesSnippet = "";
    const matchedReg = regs.find((r) =>
      r.subject.name.toLowerCase().includes(subject.trim().toLowerCase()) ||
      subject.trim().toLowerCase().includes(r.subject.name.toLowerCase())
    );
    if (matchedReg) {
      const mods = await prisma.curriculumModule
        .findMany({
          where: { subjectId: matchedReg.subjectId },
          include: { topics: { take: 4, orderBy: { createdAt: "desc" } } },
          take: 3,
          orderBy: { createdAt: "desc" },
        })
        .catch(() => []);
      syllabusNotesSnippet = mods
        .flatMap((m) =>
          m.topics
            .filter((t) => t.bodyText?.trim())
            .map((t) => `[${m.title} - ${t.title}]: ${t.bodyText!.slice(0, 320)}`)
        )
        .join("\n")
        .slice(0, 1100);
    }

    const systemPrompt = [
      goalCfg.aiDirective,
      "You are an elite Indian exam paper setter creating high-precision, zero-ambiguity MCQs for GuruCool.",
      "Every question MUST have 4 distinct plausible options (no 'All of the above' laziness), 1 verified correctIndex (0-3), a crisp 1-2 sentence explanation verifying the math/concept, and a 1-line exam shortcut.",
      "Double-check every numerical calculation and verify that options[correctIndex] matches your calculated result.",
      "JSON schema:",
      "{",
      '  "title": "Short crisp test title",',
      '  "questions": [',
      "    {",
      '      "question": "Clear exam-grade question",',
      '      "options": ["Option A", "Option B", "Option C", "Option D"],',
      '      "correctIndex": 0,',
      '      "explanation": "Concise verified explanation",',
      '      "shortcut": "1-line formula or elimination trick",',
      '      "topicTag": "Sub-topic name"',
      "    }",
      "  ]",
      "}",
    ].join("\n");

    const userPrompt = [
      `Create ${safeCount} ${difficulty}-difficulty MCQs for Subject: "${subject}", Topic: "${topic}", Exam Track: "${goalCfg.examLevel}".`,
      syllabusNotesSnippet
        ? `Align with these uploaded faculty syllabus notes where relevant:\n${syllabusNotesSnippet}`
        : "",
      "Return strict JSON only.",
    ]
      .filter(Boolean)
      .join("\n\n");

    const { data: parsed, model } = await callCloudAiJson<{
      title?: string;
      questions?: GeneratedMcq[];
    }>({
      system: systemPrompt,
      user: userPrompt,
      task: "REASONING",
      maxTokens: Math.min(2400, safeCount * 220 + 280),
      temperature: 0.25,
      validate: (d) =>
        Array.isArray(d?.questions) &&
        d.questions.some(
          (q) =>
            typeof q?.question === "string" &&
            Array.isArray(q?.options) &&
            q.options.length === 4 &&
            typeof q?.correctIndex === "number"
        ),
    });

    const validQuestions = (parsed.questions || []).filter(
      (q) =>
        q &&
        typeof q.question === "string" &&
        Array.isArray(q.options) &&
        q.options.length === 4 &&
        typeof q.correctIndex === "number" &&
        q.correctIndex >= 0 &&
        q.correctIndex <= 3
    );

    return NextResponse.json({
      success: true,
      model,
      title: parsed.title || `${subject}: ${topic} Sprint`,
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
