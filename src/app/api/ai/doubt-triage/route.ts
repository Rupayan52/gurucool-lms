import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";

export const maxDuration = 60;

const FALLBACK_SECRET = "gurucool_super_secret_key_2026";

function verifySessionToken(token: string): { userId: string; role?: string } | null {
  const secrets = [process.env.JWT_SECRET, FALLBACK_SECRET].filter(Boolean) as string[];
  for (const secret of secrets) {
    try {
      const decoded: any = jwt.verify(token, secret);
      const userId = decoded?.userId || decoded?.id;
      if (userId) return { userId: String(userId), role: decoded?.role };
    } catch {
      // Try next secret
    }
  }
  return null;
}

function cleanModelOutput(raw: string): string {
  return raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .trim();
}

async function logAiResolution(data: {
  studentId: string;
  subjectId: string | null;
  question: string;
  aiAnswer: string;
  status: string;
}) {
  try {
    return await prisma.aiDoubtResolution.create({ data });
  } catch (dbErr) {
    console.error("Non-fatal AiDoubtResolution log error:", dbErr);
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    const token =
      cookieStore.get("token_student")?.value ||
      cookieStore.get("auth_token")?.value ||
      cookieStore.get("token_teacher")?.value ||
      cookieStore.get("token")?.value ||
      cookieStore.get("student_token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Please sign in to chat with GuruAI." }, { status: 401 });
    }

    const session = verifySessionToken(token);
    if (!session) {
      return NextResponse.json({ error: "Session expired. Please sign in again." }, { status: 401 });
    }

    const studentId = session.userId;
    const body = await req.json();
    const {
      question,
      subjectId,
      mode = "CONCEPT",
      history = [],
    } = body as {
      question?: string;
      subjectId?: string;
      mode?: "CONCEPT" | "EXAM_TRICK" | "FACULTY";
      history?: { sender: "ai" | "user"; text: string }[];
    };

    if (!question || typeof question !== "string" || !question.trim()) {
      return NextResponse.json({ error: "Question is required" }, { status: 400 });
    }

    const cleanQuestion = question.trim();

    // Fetch student's first name for warm personalization
    const userRecord = await prisma.user.findUnique({
      where: { id: studentId },
      select: { name: true },
    });
    const firstName = userRecord?.name?.split(" ")[0] || "Student";

    // Explicit faculty escalation mode
    if (mode === "FACULTY") {
      const aiAnswer = `Got it, ${firstName}. I've flagged "${cleanQuestion}" for your Faculty Resolution Queue so your subject teacher can review it personally. You can also attach a photo of your notebook in the Doubt Desk for an even faster reply.`;
      const status = "ESCALATED_TO_FACULTY";

      const record = await logAiResolution({
        studentId,
        subjectId: subjectId || null,
        question: cleanQuestion,
        aiAnswer,
        status,
      });

      return NextResponse.json({ success: true, record, aiAnswer, status });
    }

    const ollamaBaseUrl = (
      process.env.GURUAI_OLLAMA_URL || "http://127.0.0.1:11434"
    ).replace(/\/+$/, "");
    const ollamaModel = process.env.GURUAI_MODEL || "gurucool-mentor";

    const modeDirective =
      mode === "EXAM_TRICK"
        ? "Focus on the fastest exam-hall shortcut, mnemonic, formula, and common mistake to avoid. Keep it under 120 words."
        : "Explain clearly in 2-4 simple numbered steps with an everyday intuition and key formula. Keep it mobile-friendly.";

    const systemPrompt = [
      `You are GuruAI, the friendly study mentor on GuruCool by GnOvATech speaking to ${firstName}.`,
      modeDirective,
      "If the student just greets you (like 'hi' or 'hello'), reply warmly in 1-2 lines and ask what subject or chapter they want to tackle today.",
    ].join(" ");

    // Keep last 6 turns for lightweight multi-turn context on 16GB RAM
    const trimmedHistory = Array.isArray(history)
      ? history
          .slice(-6)
          .filter((m) => m && typeof m.text === "string" && m.text.trim())
          .map((m) => ({
            role: m.sender === "user" ? "user" : "assistant",
            content: m.text.trim().slice(0, 600),
          }))
      : [];

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (process.env.GURUAI_AUTH_TOKEN) {
      headers["Authorization"] = `Bearer ${process.env.GURUAI_AUTH_TOKEN}`;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45000);

    let aiAnswer = "";
    const status = "RESOLVED_BY_AI";

    try {
      const llmRes = await fetch(`${ollamaBaseUrl}/api/chat`, {
        method: "POST",
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          model: ollamaModel,
          stream: false,
          think: false,
          keep_alive: "30m",
          messages: [
            { role: "system", content: systemPrompt },
            ...trimmedHistory,
            { role: "user", content: cleanQuestion },
          ],
          options: {
            temperature: 0.35,
            num_ctx: 4096,
            num_predict: 500,
          },
        }),
      });

      clearTimeout(timeout);

      if (!llmRes.ok) {
        const errBody = await llmRes.text().catch(() => "");
        console.error("Ollama HTTP error:", llmRes.status, errBody);
        return NextResponse.json(
          {
            error:
              "GuruAI laptop engine returned an error. Make sure Ollama is running and the tunnel is active.",
          },
          { status: 503 }
        );
      }

      const llmData = await llmRes.json();
      aiAnswer = cleanModelOutput(llmData?.message?.content || "");

      if (!aiAnswer) {
        aiAnswer = `Hi ${firstName}! Could you rephrase that slightly or share the chapter name so I can walk you through it step by step?`;
      }
    } catch (err: any) {
      clearTimeout(timeout);
      const isTimeout = err?.name === "AbortError";
      console.error("Ollama connection failed:", err?.message || err);
      return NextResponse.json(
        {
          error: isTimeout
            ? "GuruAI took too long to respond on the laptop server. Try a shorter question or check Ollama."
            : "GuruAI's laptop server is currently offline. Start Ollama + your Cloudflare Tunnel on your laptop to wake GuruAI up.",
        },
        { status: 503 }
      );
    }

    const record = await logAiResolution({
        studentId,
        subjectId: subjectId || null,
        question: cleanQuestion,
        aiAnswer,
        status,
      });

    return NextResponse.json({ success: true, record, aiAnswer, status });
  } catch (error: any) {
    console.error("AI Triage Error:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
