import { getStudyGoalConfig } from "@/lib/study-goals";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, validateUpload } from "@/lib/auth-guard";
import {
  callCloudAiVision,
  enforceAiRateLimit,
  extractJsonFromModel,
} from "@/lib/guruai-engine";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

interface LensSolution {
  detectedSubject: string;
  detectedTopic: string;
  transcribedQuestion: string;
  coreConcept: string;
  steps: string[];
  finalAnswer: string;
  examShortcut: string;
  commonTrap: string;
}

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    if (!session) {
      return NextResponse.json({ error: "Please sign in to use GuruLens." }, { status: 401 });
    }

    const allowed = await enforceAiRateLimit(`lens:${session.userId}`, 12, 60000);
    if (!allowed) {
      return NextResponse.json(
        { error: "Too many scans in a minute. Please wait a few seconds." },
        { status: 429 }
      );
    }

    const { imageDataUrl, hint = "", mode = "SOLVE" } = (await req.json()) as {
      imageDataUrl?: string;
      hint?: string;
      mode?: "SOLVE" | "EXPLAIN_DIAGRAM" | "CHECK_WORK";
    };

    if (!imageDataUrl || typeof imageDataUrl !== "string") {
      return NextResponse.json({ error: "Please capture or upload a clear photo first." }, { status: 400 });
    }

    const uploadCheck = validateUpload(imageDataUrl, null, 4 * 1024 * 1024);
    if (!uploadCheck.ok) {
      return NextResponse.json({ error: uploadCheck.error }, { status: 400 });
    }

    const modeDirective =
      mode === "CHECK_WORK"
        ? "Carefully inspect the student's handwritten attempt in the image. Identify where it is right or where the exact first mistake occurred, then show the corrected solution."
        : mode === "EXPLAIN_DIAGRAM"
        ? "Explain every labeled part, mechanism, or relationship shown in this diagram or page in crystal-clear exam-ready language."
        : "Read the problem or equation in the image accurately and solve it step-by-step from start to finish.";

    const stuProf = await prisma.studentProfile.findUnique({ where: { userId: session.userId }, select: { targetExam: true } }).catch(() => null);
    const goalCfg = getStudyGoalConfig(stuProf?.targetExam);
    const systemPrompt = [
      goalCfg.aiDirective,
      "You are GuruLens, GuruCool's elite visual academic solver for Indian Boards, JEE, NEET, Biology, B.Tech, and GATE students.",
      modeDirective,
      "Return ONLY valid JSON matching this exact shape (no markdown fences, no commentary):",
      "{",
      '  "detectedSubject": "Physics | Chemistry | Mathematics | Biology | Engineering | General",',
      '  "detectedTopic": "Specific chapter or topic name",',
      '  "transcribedQuestion": "Clean transcription of the question or diagram seen in the image",',
      '  "coreConcept": "1-2 clear sentences explaining the underlying principle",',
      '  "steps": ["Step 1 ...", "Step 2 ...", "Step 3 ..."],',
      '  "finalAnswer": "Crisp final numerical/conceptual answer",',
      '  "examShortcut": "1-line rapid shortcut or memory trick for exams",',
      '  "commonTrap": "1 common mistake students make on this exact type of problem"',
      "}",
    ].join("\n");

    const userPrompt = hint.trim()
      ? `Analyze this academic image and follow the student's specific request: "${hint.trim()}". Output strict JSON.`
      : "Analyze this academic image carefully and return the structured JSON solution.";

    const { content, model } = await callCloudAiVision({
      system: systemPrompt,
      prompt: userPrompt,
      imageDataUrl,
      maxTokens: 1200,
    });

    const parsed = extractJsonFromModel<LensSolution>(content);

    const solution: LensSolution = parsed?.steps?.length
      ? {
          detectedSubject: parsed.detectedSubject || "Academics",
          detectedTopic: parsed.detectedTopic || "Visual Doubt",
          transcribedQuestion: parsed.transcribedQuestion || "Scanned question from photo",
          coreConcept: parsed.coreConcept || "",
          steps: parsed.steps.map(String),
          finalAnswer: parsed.finalAnswer || "",
          examShortcut: parsed.examShortcut || "",
          commonTrap: parsed.commonTrap || "",
        }
      : {
          detectedSubject: "Academics",
          detectedTopic: "Scanned Problem",
          transcribedQuestion: hint.trim() || "Visual question analyzed by GuruLens",
          coreConcept: "Here is the complete visual breakdown from your scan.",
          steps: content
            .split("\n")
            .map((l) => l.trim())
            .filter(Boolean)
            .slice(0, 8),
          finalAnswer: "Review the steps above.",
          examShortcut: "Double-check units and signs before locking your final answer.",
          commonTrap: "Skipping intermediate unit conversions.",
        };

    await prisma.aiDoubtResolution
      .create({
        data: {
          studentId: session.userId,
          subjectId: null,
          question: `[GuruLens] ${solution.transcribedQuestion.slice(0, 400)}`,
          aiAnswer: `${solution.finalAnswer}\n${solution.steps.join("\n")}`.slice(0, 2000),
          status: "RESOLVED_BY_AI",
        },
      })
      .catch(() => {});

    return NextResponse.json({ success: true, model, solution });
  } catch (err: any) {
    console.error("GuruLens error:", err);
    return NextResponse.json(
      { error: err?.message || "Could not analyze image right now. Please try a clearer photo." },
      { status: 500 }
    );
  }
}
