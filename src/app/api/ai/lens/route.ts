import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, validateUpload } from "@/lib/auth-guard";
import { getStudyGoalConfig } from "@/lib/study-goals";
import {
  callCloudAiVision,
  enforceAiRateLimit,
  extractJsonFromModel,
} from "@/lib/guruai-engine";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

interface LensSolution {
  mode: "SOLVE" | "EXPLAIN_DIAGRAM" | "CHECK_WORK";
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

    const allowed = await enforceAiRateLimit(`lens:${session.userId}`, 15, 60000);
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
      return NextResponse.json(
        { error: "Please capture or upload a clear photo first." },
        { status: 400 }
      );
    }

    const uploadCheck = validateUpload(imageDataUrl, null, 4 * 1024 * 1024);
    if (!uploadCheck.ok) {
      return NextResponse.json({ error: uploadCheck.error }, { status: 400 });
    }

    const safeMode: "SOLVE" | "EXPLAIN_DIAGRAM" | "CHECK_WORK" =
      mode === "CHECK_WORK" || mode === "EXPLAIN_DIAGRAM" ? mode : "SOLVE";

    const stuProf = await prisma.studentProfile
      .findUnique({ where: { userId: session.userId }, select: { targetExam: true } })
      .catch(() => null);
    const goalCfg = getStudyGoalConfig(stuProf?.targetExam);

    const modeDirective =
      safeMode === "CHECK_WORK"
        ? "MODE = CHECK MY WORK: Inspect the student's work, notes, code, or attempt visible in the image. State what is correct, pinpoint the exact first error or gap (if any), and show the corrected steps cleanly. Never leave steps empty even if no handwritten math is present—audit whatever content is shown."
        : safeMode === "EXPLAIN_DIAGRAM"
        ? "MODE = DIAGRAM / VISUAL BREAKDOWN: Break down every visible diagram, table, UI, flow, circuit, or labeled component in the image. Explain how the parts connect and what exam/practical questions can be asked from it."
        : "MODE = SOLVE PROBLEM: Transcribe the question or problem seen in the image accurately and solve it step-by-step from first principles to the verified final answer.";

    const systemPrompt = [
      goalCfg.aiDirective,
      "You are GuruLens, GuruCool's ultra-fast visual academic solver.",
      modeDirective,
      "Keep each step crisp (1–2 sentences) so the response returns fast. Return ONLY valid JSON with no markdown code fences:",
      "{",
      '  "detectedSubject": "Physics | Chemistry | Mathematics | Biology | Engineering | Computer Science | General",',
      '  "detectedTopic": "Specific chapter or topic name",',
      '  "transcribedQuestion": "What is visible in the image in 1-2 crisp lines",',
      '  "coreConcept": "1-2 clear sentences explaining the core principle or overall verdict",',
      '  "steps": ["Point 1 ...", "Point 2 ...", "Point 3 ..."],',
      '  "finalAnswer": "Crisp final answer, verdict, or key takeaway",',
      '  "examShortcut": "1-line rapid shortcut or memory trick",',
      '  "commonTrap": "1 common mistake students make here"',
      "}",
    ].join("\n");

    const userPrompt = hint.trim()
      ? `Analyze this image in ${safeMode} mode with student note: "${hint.trim()}". Output strict JSON only.`
      : `Analyze this image in ${safeMode} mode and output strict JSON only.`;

    const { content, model } = await callCloudAiVision({
      system: systemPrompt,
      prompt: userPrompt,
      imageDataUrl,
      maxTokens: 760,
    });

    const parsed = extractJsonFromModel<Omit<LensSolution, "mode">>(content);

    const solution: LensSolution = parsed?.steps?.length
      ? {
          mode: safeMode,
          detectedSubject: parsed.detectedSubject || "Academics",
          detectedTopic: parsed.detectedTopic || "Visual Analysis",
          transcribedQuestion: parsed.transcribedQuestion || "Scanned content from photo",
          coreConcept: parsed.coreConcept || "",
          steps: parsed.steps.map(String),
          finalAnswer: parsed.finalAnswer || "",
          examShortcut: parsed.examShortcut || "",
          commonTrap: parsed.commonTrap || "",
        }
      : {
          mode: safeMode,
          detectedSubject: "Academics",
          detectedTopic:
            safeMode === "CHECK_WORK"
              ? "Work Audit"
              : safeMode === "EXPLAIN_DIAGRAM"
              ? "Visual Breakdown"
              : "Scanned Problem",
          transcribedQuestion: hint.trim() || "Visual content analyzed by GuruLens",
          coreConcept: "Here is the structured visual analysis of your photo.",
          steps: content
            .split("\n")
            .map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim())
            .filter(Boolean)
            .slice(0, 7),
          finalAnswer: "Review the points above.",
          examShortcut: "Double-check units, labels, and signs before finalizing your answer.",
          commonTrap: "Skipping intermediate checks.",
        };

    await prisma.aiDoubtResolution
      .create({
        data: {
          studentId: session.userId,
          subjectId: null,
          question: `[GuruLens:${safeMode}] ${solution.transcribedQuestion.slice(0, 400)}`,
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
