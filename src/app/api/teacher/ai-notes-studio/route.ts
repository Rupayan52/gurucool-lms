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

export async function GET() {
  try {
    const session = await requireAuth(["TEACHER", "ADMIN"], "TEACHER");
    if (!session) {
      return NextResponse.json({ error: "Faculty authorization required." }, { status: 403 });
    }

    const [regs, modules] = await Promise.all([
      prisma.teacherRegistration.findMany({
        where: { teacherId: session.userId },
        include: { subject: { select: { id: true, name: true } } },
      }),
      prisma.curriculumModule.findMany({
        where: { teacherId: session.userId },
        include: { _count: { select: { topics: true } } },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return NextResponse.json({
      subjects: regs.map((r) => ({ id: r.subjectId, name: r.subject.name })),
      modules: modules.map((m) => ({
        id: m.id,
        subjectId: m.subjectId,
        title: m.title,
        topicCount: m._count.topics,
      })),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load notes studio" }, { status: 500 });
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
      const { subjectId, moduleId, newModuleTitle, topicTitle, bodyText } = body as {
        subjectId?: string;
        moduleId?: string;
        newModuleTitle?: string;
        topicTitle?: string;
        bodyText?: string;
      };

      if (!subjectId || !topicTitle?.trim() || !bodyText?.trim()) {
        return NextResponse.json(
          { error: "Subject, topic title, and note content are required." },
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

      let targetModuleId = moduleId?.trim() || "";
      if (targetModuleId) {
        const mod = await prisma.curriculumModule.findUnique({ where: { id: targetModuleId } });
        if (!mod || (mod.teacherId !== session.userId && session.role !== "ADMIN")) {
          return NextResponse.json({ error: "Selected module not found." }, { status: 404 });
        }
      } else {
        const createdMod = await prisma.curriculumModule.create({
          data: {
            subjectId,
            teacherId: session.userId,
            title: newModuleTitle?.trim() || topicTitle.trim(),
            description: "Created via AI Lecture Notes Studio",
          },
        });
        targetModuleId = createdMod.id;
      }

      const topic = await prisma.topicContent.create({
        data: {
          moduleId: targetModuleId,
          title: topicTitle.trim(),
          contentType: "NOTE",
          bodyText: bodyText.trim(),
        },
      });

      return NextResponse.json({
        success: true,
        moduleId: targetModuleId,
        topicId: topic.id,
      });
    }

    // Default: GENERATE
    const allowed = await enforceAiRateLimit(`teacher_notes:${session.userId}`, 12, 60000);
    if (!allowed) {
      return NextResponse.json({ error: "Please wait a moment before generating more notes." }, { status: 429 });
    }

    const {
      subjectName = "Science",
      chapterTitle = "Core Topic",
      targetLevel = "Boards / B.Tech / Competitive",
      keyPoints = "",
    } = body as {
      subjectName?: string;
      chapterTitle?: string;
      targetLevel?: string;
      keyPoints?: string;
    };

    const systemPrompt = [
      "You are an elite Indian academic professor authoring crystal-clear, student-friendly lecture notes for GuruCool.",
      "Produce comprehensive, well-organized study notes that students can revise from directly—including intuition, core definitions, key formulas/rules, 1 solved example, and exam takeaways.",
      "Return ONLY valid JSON (no markdown code fences):",
      "{",
      '  "moduleTitle": "Suggested Curriculum Module Name",',
      '  "topicTitle": "Crisp Lecture Note Title",',
      '  "bodyText": "Full cleanly structured Markdown lecture notes with headings, bullet points, formulas, solved example, and exam tips"',
      "}",
    ].join("\n");

    const userPrompt = `Write lecture notes for Subject: "${subjectName}", Topic: "${chapterTitle}", Level: "${targetLevel}". ${
      keyPoints.trim() ? `Must emphasize: ${keyPoints.trim()}.` : ""
    } Return strict JSON.`;

    const { content } = await callCloudAiText({
      system: systemPrompt,
      user: userPrompt,
      maxTokens: 2000,
      temperature: 0.3,
    });

    const parsed = extractJsonFromModel<{
      moduleTitle?: string;
      topicTitle?: string;
      bodyText?: string;
    }>(content);

    return NextResponse.json({
      success: true,
      draft: {
        moduleTitle: parsed?.moduleTitle || chapterTitle,
        topicTitle: parsed?.topicTitle || `${chapterTitle} — Lecture Notes`,
        bodyText: parsed?.bodyText || content,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to generate lecture notes" }, { status: 500 });
  }
}
