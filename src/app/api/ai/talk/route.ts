import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-guard";
import { getStudyGoalConfig } from "@/lib/study-goals";
import { buildPersonalizedAiContext } from "@/lib/guruai-context";
import {
  callCloudAiJson,
  callCloudAiText,
  enforceAiRateLimit,
} from "@/lib/guruai-engine";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

interface VivaTurnResponse {
  reply: string;
  score: number | null;
  feedback: string;
  nextQuestion: string;
  completed: boolean;
}

export async function POST(req: Request) {
  try {
    const session = await requireAuth();
    if (!session) {
      return NextResponse.json({ error: "Please sign in to use GuruTalk." }, { status: 401 });
    }

    const allowed = await enforceAiRateLimit(`talk:${session.userId}`, 25, 60000);
    if (!allowed) {
      return NextResponse.json({ error: "Too many voice turns. Pause a few seconds." }, { status: 429 });
    }

    const {
      mode = "TUTOR",
      subject = "Science",
      topic = "General Concepts",
      message = "",
      history = [],
      questionNumber = 1,
    } = (await req.json()) as {
      mode?: "TUTOR" | "VIVA";
      subject?: string;
      topic?: string;
      message?: string;
      history?: { role: "user" | "assistant"; text: string }[];
      questionNumber?: number;
    };

    const [stuProf, userContext] = await Promise.all([
      prisma.studentProfile
        .findUnique({ where: { userId: session.userId }, select: { targetExam: true } })
        .catch(() => null),
      buildPersonalizedAiContext(
        session.userId,
        "STUDENT",
        `${subject} ${topic} ${message}`
      ).catch(() => null),
    ]);

    const goalCfg = getStudyGoalConfig(stuProf?.targetExam);
    const dossierSnippet = userContext?.summaryBlock
      ? `\n=== LIVE STUDENT CONTEXT ===\n${userContext.summaryBlock.slice(0, 1400)}`
      : "";

    const convoContext = history
      .slice(-8)
      .map((h) => `${h.role === "user" ? "Student" : "GuruAI"}: ${h.text}`)
      .join("\n");

    if (mode === "VIVA") {
      const isStart = !message.trim() || (questionNumber <= 1 && history.length === 0);
      const isFinal = questionNumber >= 4 && !isStart;

      const systemPrompt = [
        goalCfg.aiDirective,
        "You are GuruTalk Viva Examiner, an elite yet supportive Indian oral-exam professor.",
        `Conduct a sharp 4-question oral viva on Subject: "${subject}", Topic: "${topic}" calibrated to ${goalCfg.examLevel}.`,
        "Escalate difficulty slightly when the student answers strongly, or probe fundamentals gently if they miss a key point.",
        "Keep spoken text natural, crisp, and under 80 words (plain spoken sentences, zero markdown symbols) so text-to-speech sounds human.",
        dossierSnippet,
        "JSON schema:",
        "{",
        '  "reply": "Spoken evaluation of previous answer + next viva question (or closing viva summary)",',
        '  "score": 8,',
        '  "feedback": "1-sentence precision tip on their previous answer (empty string on Q1)",',
        '  "nextQuestion": "Exact question asked now (empty string if completed)",',
        '  "completed": false',
        "}",
      ].join("\n");

      const userPrompt = isStart
        ? `Start the Oral Viva now. Greet ${session.name.split(" ")[0]} briefly and ask Viva Question 1 of 4 on "${topic}" (${subject}). Set score to null and completed to false.`
        : isFinal
        ? `Conversation so far:\n${convoContext}\n\nStudent's answer to Question 4: "${message}". Score this answer (0-10), give motivating closing remarks highlighting 1 strength and 1 topic to revise, set nextQuestion to "", and completed to true.`
        : `Conversation so far:\n${convoContext}\n\nStudent's answer to Question ${questionNumber - 1}: "${message}". Score that answer accurately (0-10) in "score" and "feedback", then ask Viva Question ${questionNumber} of 4 in "reply" and "nextQuestion". Set completed to false.`;

      const { data: parsed, model } = await callCloudAiJson<VivaTurnResponse>({
        system: systemPrompt,
        user: userPrompt,
        task: "TUTOR",
        maxTokens: 600,
        temperature: 0.3,
        validate: (d) => typeof d?.reply === "string" && d.reply.trim().length > 0,
      });

      const safeTurn: VivaTurnResponse = {
        reply: parsed.reply.replace(/[*#`>_]/g, "").trim(),
        score:
          typeof parsed.score === "number"
            ? Math.min(10, Math.max(0, Math.round(parsed.score)))
            : isStart
            ? null
            : 7,
        feedback: parsed.feedback || "",
        nextQuestion: isFinal ? "" : parsed.nextQuestion || "",
        completed: Boolean(parsed.completed || isFinal),
      };

      return NextResponse.json({ success: true, mode: "VIVA", model, turn: safeTurn });
    }

    if (!message.trim()) {
      return NextResponse.json({ error: "Speak or type a question first." }, { status: 400 });
    }

    const systemPrompt = [
      goalCfg.aiDirective,
      `You are GuruTalk, ${session.name}'s intelligent hands-free voice mentor on GuruCool.`,
      "Respond in clear, conversational spoken language (plain sentences, NO markdown symbols like **, ##, or backticks because your reply is spoken aloud).",
      "Give high-clarity intuition and exact exam takeaways in under 105 words. Support English and Hinglish naturally.",
      dossierSnippet,
    ].join("\n");

    const userPrompt = convoContext
      ? `Recent voice conversation:\n${convoContext}\n\nStudent now asks: "${message.trim()}"`
      : `Student (${subject}) asks: "${message.trim()}"`;

    const { content, model } = await callCloudAiText({
      system: systemPrompt,
      user: userPrompt,
      task: "TUTOR",
      maxTokens: 500,
      temperature: 0.3,
    });

    const cleanSpeech = content.replace(/[*#`>_]/g, "").replace(/\s+/g, " ").trim();
    return NextResponse.json({
      success: true,
      mode: "TUTOR",
      model,
      reply: cleanSpeech,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "GuruTalk voice service unavailable." },
      { status: 500 }
    );
  }
}
