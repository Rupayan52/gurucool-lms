import { getSubjectRecipientIds, sendPersonalizedNotifications } from "@/lib/notifications";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-guard";
import {
  callCloudAiJson,
  enforceAiRateLimit,
} from "@/lib/guruai-engine";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

interface DraftQuestion {
  questionText: string;
  options: string[];
  correctIndex: number;
  points: number;
}

export async function GET() {
  try {
    const session = await requireAuth(["TEACHER", "ADMIN"], "TEACHER");
    if (!session) {
      return NextResponse.json({ error: "Faculty authorization required." }, { status: 403 });
    }

    const [regs, modules, recentQuizzes] = await Promise.all([
      prisma.teacherRegistration.findMany({
        where: { teacherId: session.userId },
        include: { subject: { select: { id: true, name: true } } },
      }),
      prisma.curriculumModule.findMany({
        where: { teacherId: session.userId },
        select: { id: true, title: true, subjectId: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.academicQuiz.findMany({
        where: { teacherId: session.userId },
        include: { _count: { select: { questions: true, attempts: true } } },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
    ]);

    const subjMap = Object.fromEntries(regs.map((r) => [r.subjectId, r.subject.name]));

    return NextResponse.json({
      subjects: regs.map((r) => ({ id: r.subjectId, name: r.subject.name })),
      modules,
      recentQuizzes: recentQuizzes.map((q) => ({
        id: q.id,
        title: q.title,
        subjectName: subjMap[q.subjectId] || "Subject",
        questionCount: q._count.questions,
        attemptCount: q._count.attempts,
        createdAt: q.createdAt,
      })),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load quiz builder" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAuth(["TEACHER", "ADMIN"], "TEACHER");
    if (!session) {
      return NextResponse.json({ error: "Faculty authorization required." }, { status: 403 });
    }

    const body = await req.json();
    const action = body?.action as "GENERATE" | "PUBLISH";

    if (action === "PUBLISH") {
      const { subjectId, moduleId, title, description, questions } = body as {
        subjectId?: string;
        moduleId?: string | null;
        title?: string;
        description?: string;
        questions?: DraftQuestion[];
      };

      if (!subjectId || !title?.trim() || !Array.isArray(questions) || questions.length === 0) {
        return NextResponse.json(
          { error: "Subject, title, and at least one question are required." },
          { status: 400 }
        );
      }

      if (session.role !== "ADMIN") {
        const ownsSubject = await prisma.teacherRegistration.findUnique({
          where: { teacherId_subjectId: { teacherId: session.userId, subjectId } },
        });
        if (!ownsSubject) {
          return NextResponse.json({ error: "You are not registered to teach this subject." }, { status: 403 });
        }
      }

      const sanitized = questions
        .filter((q) => q.questionText?.trim() && Array.isArray(q.options) && q.options.length >= 2)
        .map((q) => {
          const opts = q.options.map((o) => String(o || "").trim());
          const safeIdx = Math.min(opts.length - 1, Math.max(0, Number(q.correctIndex) || 0));
          return {
            questionText: q.questionText.trim(),
            options: JSON.stringify(opts),
            correctIndex: safeIdx,
            points: Math.max(1, Number(q.points) || 1),
          };
        });

      if (sanitized.length === 0) {
        return NextResponse.json({ error: "No valid questions to publish." }, { status: 400 });
      }

      const created = await prisma.academicQuiz.create({
        data: {
          subjectId,
          teacherId: session.userId,
          moduleId: moduleId || null,
          title: title.trim(),
          description: description?.trim() || "Published via GuruCool AI Quiz Builder",
          questions: { create: sanitized },
        },
        include: { _count: { select: { questions: true } } },
      });

      const [recipients, subj] = await Promise.all([
        getSubjectRecipientIds(subjectId),
        prisma.subject.findUnique({ where: { id: subjectId }, select: { name: true } }),
      ]);
      await sendPersonalizedNotifications({
        recipientIds: recipients,
        role: "STUDENT",
        category: "QUIZ",
        priority: "NORMAL",
        href: "/dashboard/mock-lab",
        actionLabel: "Attempt Quiz",
        dedupeKey: `quiz_new:${created.id}`,
        buildMessage: (r) => ({
          title: `New Practice Quiz • ${subj?.name || "Course"}`,
          body: `Hi ${r.firstName}, "${created.title}" (${created._count.questions} Qs) is ready for your ${r.goalShort} practice.`,
        }),
      });

      return NextResponse.json({
        success: true,
        quizId: created.id,
        questionCount: created._count.questions,
      });
    }

    const allowed = await enforceAiRateLimit(`teacher_quiz:${session.userId}`, 15, 60000);
    if (!allowed) {
      return NextResponse.json({ error: "Please wait a moment before generating another quiz." }, { status: 429 });
    }

    const {
      subjectId,
      moduleId,
      subjectName = "Science",
      topic = "Core Concepts",
      sourceNotes = "",
      difficulty = "Medium",
      count = 6,
      pointsPerQuestion = 1,
    } = body as {
      subjectId?: string;
      moduleId?: string;
      subjectName?: string;
      topic?: string;
      sourceNotes?: string;
      difficulty?: string;
      count?: number;
      pointsPerQuestion?: number;
    };

    const safeCount = Math.min(15, Math.max(3, Number(count) || 6));
    const safePoints = Math.max(1, Number(pointsPerQuestion) || 1);

    // Auto-ground against the teacher's existing uploaded notes if sourceNotes wasn't pasted
    let syllabusContext = sourceNotes.trim().slice(0, 2400);
    if (!syllabusContext && (moduleId || subjectId)) {
      const targetTopics = moduleId
        ? await prisma.topicContent.findMany({ where: { moduleId }, take: 5 }).catch(() => [])
        : subjectId
        ? await prisma.topicContent
            .findMany({
              where: { module: { subjectId, teacherId: session.userId } },
              take: 4,
              orderBy: { createdAt: "desc" },
            })
            .catch(() => [])
        : [];
      syllabusContext = targetTopics
        .filter((t) => t.bodyText?.trim())
        .map((t) => `[${t.title}]: ${t.bodyText!.slice(0, 450)}`)
        .join("\n")
        .slice(0, 1800);
    }

    const systemPrompt = [
      "You are an expert Indian university and board faculty assessment designer.",
      "Generate rigorous, unambiguous MCQs with 4 distinct options (strong conceptual distractors, no 'All of the above') and 1 verified correctIndex (0-3).",
      "Verify all arithmetic and scientific facts silently so every answer key is 100% accurate.",
      "JSON schema:",
      "{",
      '  "title": "Crisp quiz title",',
      '  "description": "1-sentence assessment scope",',
      '  "questions": [',
      "    {",
      '      "questionText": "Clear question text",',
      '      "options": ["Option A", "Option B", "Option C", "Option D"],',
      '      "correctIndex": 0,',
      `      "points": ${safePoints}`,
      "    }",
      "  ]",
      "}",
    ].join("\n");

    const userPrompt = [
      `Create ${safeCount} ${difficulty}-level MCQs for Subject: "${subjectName}", Chapter/Topic: "${topic}".`,
      syllabusContext ? `Ground questions directly in these faculty lecture notes:\n"""${syllabusContext}"""` : "",
      "Return strict JSON.",
    ]
      .filter(Boolean)
      .join("\n\n");

    const { data: parsed, model } = await callCloudAiJson<{
      title?: string;
      description?: string;
      questions?: DraftQuestion[];
    }>({
      system: systemPrompt,
      user: userPrompt,
      task: "REASONING",
      maxTokens: safeCount > 8 ? 2800 : 1900,
      temperature: 0.22,
      validate: (d) =>
        Array.isArray(d?.questions) &&
        d.questions.some(
          (q) =>
            typeof q?.questionText === "string" &&
            Array.isArray(q?.options) &&
            q.options.length === 4 &&
            typeof q?.correctIndex === "number"
        ),
    });

    const validQuestions = (parsed.questions || []).filter(
      (q) =>
        q &&
        typeof q.questionText === "string" &&
        Array.isArray(q.options) &&
        q.options.length === 4 &&
        typeof q.correctIndex === "number"
    );

    return NextResponse.json({
      success: true,
      model,
      draft: {
        title: parsed.title || `${subjectName}: ${topic} Quiz`,
        description: parsed.description || `${difficulty}-level assessment covering ${topic}.`,
        questions: validQuestions.map((q) => ({
          questionText: q.questionText,
          options: q.options.slice(0, 4),
          correctIndex: Math.min(3, Math.max(0, q.correctIndex)),
          points: Number(q.points) || safePoints,
        })),
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Quiz builder error" }, { status: 500 });
  }
}
