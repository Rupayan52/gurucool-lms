import { prisma } from "@/lib/prisma";
import { getStudyGoalConfig } from "@/lib/study-goals";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-guard";
import {
  callCloudAiText,
  enforceAiRateLimit,
  extractJsonFromModel,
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

    const stuProf = await prisma.studentProfile.findUnique({ where: { userId: session.userId }, select: { targetExam: true } }).catch(() => null);
    const goalCfg = getStudyGoalConfig(stuProf?.targetExam);
    const convoContext = history
      .slice(-6)
      .map((h) => `${h.role === "user" ? "Student" : "GuruAI"}: ${h.text}`)
      .join("\n");

    if (mode === "VIVA") {
      const isStart = !message.trim() || questionNumber <= 1 && history.length === 0;
      const isFinal = questionNumber >= 4 && !isStart;

      const systemPrompt = [
      goalCfg.aiDirective,
        "You are GuruTalk Viva Examiner, a warm yet rigorous Indian oral-exam professor.",
        `Conduct a 4-question oral viva on Subject: "${subject}", Topic: "${topic}".`,
        "Keep spoken text natural, encouraging, and concise (under 75 words total so text-to-speech sounds crisp).",
        "Return ONLY valid JSON (no markdown fences):",
        "{",
        '  "reply": "Spoken response combining brief evaluation of their previous answer + the next question (or final summary)",',
        '  "score": 8,',
        '  "feedback": "1-sentence precision feedback on their previous answer (or empty string on Q1)",',
        '  "nextQuestion": "The exact viva question being asked now (or empty string if completed)",',
        '  "completed": false',
        "}",
      ].join("\n");

      const userPrompt = isStart
        ? `Start the Oral Viva now. Greet ${session.name.split(" ")[0]} briefly and ask Viva Question 1 of 4 on "${topic}" (${subject}). Set score to null and completed to false.`
        : isFinal
        ? `Conversation so far:\n${convoContext}\n\nStudent's answer to Question 4: "${message}". Score this answer (0-10), give warm closing viva remarks, set nextQuestion to "", and set completed to true.`
        : `Conversation so far:\n${convoContext}\n\nStudent's answer to Question ${questionNumber - 1}: "${message}". Score that answer (0-10) in "score" and "feedback", then ask Viva Question ${questionNumber} of 4 in "reply" and "nextQuestion". Set completed to false.`;

      const { content } = await callCloudAiText({
        system: systemPrompt,
        user: userPrompt,
        maxTokens: 550,
        temperature: 0.35,
      });

      const parsed = extractJsonFromModel<VivaTurnResponse>(content);
      const safeTurn: VivaTurnResponse = parsed?.reply
        ? {
            reply: parsed.reply,
            score: typeof parsed.score === "number" ? Math.min(10, Math.max(0, parsed.score)) : null,
            feedback: parsed.feedback || "",
            nextQuestion: parsed.nextQuestion || "",
            completed: Boolean(parsed.completed || isFinal),
          }
        : {
            reply: content.replace(/[*#`]/g, ""),
            score: isStart ? null : 7,
            feedback: isStart ? "" : "Good attempt—keep key definitions crisp.",
            nextQuestion: isFinal ? "" : content.replace(/[*#`]/g, ""),
            completed: isFinal,
          };

      return NextResponse.json({ success: true, mode: "VIVA", turn: safeTurn });
    }

    // Standard Hands-Free Voice Tutor Mode
    if (!message.trim()) {
      return NextResponse.json({ error: "Speak or type a question first." }, { status: 400 });
    }

    const systemPrompt = [
      goalCfg.aiDirective,
      `You are GuruTalk, ${session.name}'s personal voice mentor on GuruCool.`,
      "Respond in clear, conversational spoken language (plain sentences, NO markdown symbols like **, ##, or code blocks because your response will be read aloud by speech synthesis).",
      "Keep answers structured, warm, and under 95 words unless a step-by-step derivation is requested. Support English and Hinglish naturally.",
    ].join("\n");

    const userPrompt = convoContext
      ? `Recent voice conversation:\n${convoContext}\n\nStudent now asks: "${message.trim()}"`
      : `Student (${subject}) asks: "${message.trim()}"`;

    const { content } = await callCloudAiText({
      system: systemPrompt,
      user: userPrompt,
      maxTokens: 450,
      temperature: 0.35,
    });

    const cleanSpeech = content.replace(/[*#`>_]/g, "").replace(/\s+/g, " ").trim();
    return NextResponse.json({
      success: true,
      mode: "TUTOR",
      reply: cleanSpeech,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "GuruTalk voice service unavailable." },
      { status: 500 }
    );
  }
}
