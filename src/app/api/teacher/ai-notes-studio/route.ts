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

      const [recipients, subj] = await Promise.all([
        getSubjectRecipientIds(subjectId),
        prisma.subject.findUnique({ where: { id: subjectId }, select: { name: true } }),
      ]);
      await sendPersonalizedNotifications({
        recipientIds: recipients,
        role: "STUDENT",
        category: "NOTES",
        priority: "NORMAL",
        href: "/dashboard/curriculum",
        actionLabel: "Open Notes",
        dedupeKey: `note_new:${topic.id}`,
        buildMessage: (r) => ({
          title: `New Lecture Notes • ${subj?.name || "Course"}`,
          body: `Hi ${r.firstName}, "${topic.title}" has been published—tap to revise or generate flashcards.`,
        }),
      });

      return NextResponse.json({
        success: true,
        moduleId: targetModuleId,
        topicId: topic.id,
      });
    }

    const allowed = await enforceAiRateLimit(`teacher_notes:${session.userId}`, 15, 60000);
    if (!allowed) {
      return NextResponse.json({ error: "Please wait a moment before generating more notes." }, { status: 429 });
    }

    const {
      subjectId,
      subjectName = "Science",
      chapterTitle = "Core Topic",
      targetLevel = "Boards / B.Tech / Competitive",
      keyPoints = "",
    } = body as {
      subjectId?: string;
      subjectName?: string;
      chapterTitle?: string;
      targetLevel?: string;
      keyPoints?: string;
    };

    const existingMods = subjectId
      ? await prisma.curriculumModule
          .findMany({
            where: { subjectId, teacherId: session.userId },
            select: { title: true },
            take: 8,
          })
          .catch(() => [])
      : [];

    const systemPrompt = [
      "You are an elite Indian academic professor authoring crystal-clear, student-ready lecture notes for GuruCool.",
      "Produce complete, deeply structured study notes students can revise directly from—including intuitive hook, core concepts, clean Unicode formulas with units, 1–2 worked numerical/conceptual examples, common exam traps, and 3 self-check review questions.",
      existingMods.length
        ? `Existing curriculum modules already in this course: ${existingMods.map((m) => m.title).join(", ")}. Maintain consistent academic progression.`
        : "",
      "JSON schema:",
      "{",
      '  "moduleTitle": "Suggested Curriculum Module Name",',
      '  "topicTitle": "Crisp Lecture Note Title",',
      '  "bodyText": "Complete structured Markdown lecture notes"',
      "}",
    ]
      .filter(Boolean)
      .join("\n");

    const userPrompt = `Write comprehensive lecture notes for Subject: "${subjectName}", Topic: "${chapterTitle}", Level: "${targetLevel}". ${
      keyPoints.trim() ? `Must emphasize: ${keyPoints.trim()}.` : ""
    } Return strict JSON.`;

    const { data: parsed, model } = await callCloudAiJson<{
      moduleTitle?: string;
      topicTitle?: string;
      bodyText?: string;
    }>({
      system: systemPrompt,
      user: userPrompt,
      task: "TUTOR",
      maxTokens: 2400,
      temperature: 0.28,
      validate: (d) => typeof d?.bodyText === "string" && d.bodyText.trim().length > 40,
    });

    return NextResponse.json({
      success: true,
      model,
      draft: {
        moduleTitle: parsed.moduleTitle || chapterTitle,
        topicTitle: parsed.topicTitle || `${chapterTitle} — Lecture Notes`,
        bodyText: parsed.bodyText || "",
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to generate lecture notes" }, { status: 500 });
  }
}
