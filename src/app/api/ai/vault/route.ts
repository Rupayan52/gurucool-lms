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

interface VaultDeck {
  deckTitle: string;
  formulas: { name: string; expression: string; whenToUse: string }[];
  flashcards: { front: string; back: string; examTip: string }[];
}

export async function GET() {
  try {
    const session = await requireAuth();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const regs = await prisma.registration.findMany({
      where: { studentId: session.userId },
      include: { subject: { select: { id: true, name: true } } },
    });

    const subjectIds = regs.map((r) => r.subjectId);
    const subjMap = Object.fromEntries(regs.map((r) => [r.subjectId, r.subject.name]));

    const modules = subjectIds.length
      ? await prisma.curriculumModule.findMany({
          where: { subjectId: { in: subjectIds } },
          include: { topics: { orderBy: { createdAt: "asc" } } },
          orderBy: { createdAt: "asc" },
        })
      : [];

    const syllabusTopics = modules.flatMap((m) =>
      m.topics.map((t) => ({
        id: t.id,
        subject: subjMap[m.subjectId] || "Subject",
        moduleTitle: m.title,
        topicTitle: t.title,
        notesSnippet: String(t.bodyText || "").slice(0, 700),
      }))
    );

    return NextResponse.json({
      subjects: regs.map((r) => ({ id: r.subjectId, name: r.subject.name })),
      syllabusTopics,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load vault" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    if (!session) {
      return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
    }

    const allowed = await enforceAiRateLimit(`vault:${session.userId}`, 15, 60000);
    if (!allowed) {
      return NextResponse.json({ error: "Too many requests. Please wait a few seconds." }, { status: 429 });
    }

    const {
      subject = "Physics",
      chapter = "Core Formulas & Definitions",
      notesContext = "",
    } = (await req.json()) as {
      subject?: string;
      chapter?: string;
      notesContext?: string;
    };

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

    const goalCfg = getStudyGoalConfig(stuProf?.targetExam);

    let groundedNotes = notesContext.trim();
    if (!groundedNotes && regs.length > 0) {
      const matched = regs.find(
        (r) =>
          r.subject.name.toLowerCase().includes(subject.toLowerCase()) ||
          subject.toLowerCase().includes(r.subject.name.toLowerCase())
      );
      if (matched) {
        const mods = await prisma.curriculumModule
          .findMany({
            where: { subjectId: matched.subjectId },
            include: { topics: { take: 4 } },
            take: 3,
          })
          .catch(() => []);
        groundedNotes = mods
          .flatMap((m) =>
            m.topics
              .filter((t) => t.bodyText?.trim())
              .map((t) => `${t.title}: ${t.bodyText!.slice(0, 320)}`)
          )
          .join("\n")
          .slice(0, 1000);
      }
    }

    const systemPrompt = [
      goalCfg.aiDirective,
      "You are GuruCool's Formula Vault & Active-Recall Flashcard Architect.",
      "Generate a crisp Formula Cheat Sheet (5-6 essential formulas/laws with exact units/conditions) AND 6 high-yield active-recall flashcards calibrated to the student's target exam.",
      "JSON schema:",
      "{",
      '  "deckTitle": "Chapter Formula & Recall Deck",',
      '  "formulas": [',
      '    { "name": "Formula or Law Name", "expression": "Clean Unicode equation or rule", "whenToUse": "1-line condition, limits & SI units" }',
      "  ],",
      '  "flashcards": [',
      '    { "front": "Sharp active-recall question", "back": "Direct verified answer", "examTip": "1-line memory hook or common trap" }',
      "  ]",
      "}",
    ].join("\n");

    const userPrompt = `Subject: "${subject}". Chapter: "${chapter}". Target Exam: "${goalCfg.examLevel}". ${
      groundedNotes ? `Professor's syllabus notes:\n${groundedNotes}\n` : ""
    }Generate formulas and flashcards in strict JSON.`;

    const { data: parsed, model } = await callCloudAiJson<VaultDeck>({
      system: systemPrompt,
      user: userPrompt,
      task: "REASONING",
      maxTokens: 1650,
      temperature: 0.22,
      validate: (d) => Array.isArray(d?.flashcards) && d.flashcards.length >= 3,
    });

    return NextResponse.json({
      success: true,
      model,
      deck: {
        deckTitle: parsed.deckTitle || `${subject}: ${chapter}`,
        formulas: Array.isArray(parsed.formulas) ? parsed.formulas : [],
        flashcards: parsed.flashcards,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to build vault deck" }, { status: 500 });
  }
}
