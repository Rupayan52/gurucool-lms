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
      m.topics.map((t: any) => ({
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

    const allowed = await enforceAiRateLimit(`vault:${session.userId}`, 12, 60000);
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

    const stuProf = await prisma.studentProfile.findUnique({ where: { userId: session.userId }, select: { targetExam: true } }).catch(() => null);
    const goalCfg = getStudyGoalConfig(stuProf?.targetExam);
    const systemPrompt = [
      goalCfg.aiDirective,
      "You are GuruCool's Formula Vault & Flashcard Architect.",
      "Generate a crisp Formula Cheat Sheet (4-6 key formulas/laws) AND 6 high-yield active-recall flashcards for the requested chapter.",
      "Return ONLY valid JSON (no markdown fences):",
      "{",
      '  "deckTitle": "Chapter Formula & Recall Deck",',
      '  "formulas": [',
      '    { "name": "Formula or Law Name", "expression": "Clean equation or rule", "whenToUse": "1-line condition / units" }',
      "  ],",
      '  "flashcards": [',
      '    { "front": "Crisp recall question", "back": "Clear direct answer", "examTip": "1-line memory hook" }',
      "  ]",
      "}",
    ].join("\n");

    const userPrompt = `Subject: "${subject}". Chapter: "${chapter}". ${
      notesContext ? `Professor's syllabus notes: "${notesContext}". ` : ""
    }Generate formulas and flashcards in strict JSON.`;

    const { content } = await callCloudAiText({
      system: systemPrompt,
      user: userPrompt,
      maxTokens: 1400,
      temperature: 0.25,
    });

    const parsed = extractJsonFromModel<VaultDeck>(content);
    if (!parsed?.flashcards?.length) {
      return NextResponse.json({ error: "Could not generate deck. Please retry." }, { status: 502 });
    }

    return NextResponse.json({
      success: true,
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
