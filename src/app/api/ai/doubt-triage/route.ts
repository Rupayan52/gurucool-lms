import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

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
  return raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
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
      stream = false,
    } = body as {
      question?: string;
      subjectId?: string;
      mode?: "CONCEPT" | "EXAM_TRICK" | "FACULTY";
      history?: { sender: "ai" | "user"; text: string }[];
      stream?: boolean;
    };

    if (!question || typeof question !== "string" || !question.trim()) {
      return NextResponse.json({ error: "Question is required" }, { status: 400 });
    }

    const cleanQuestion = question.trim();

    const userRecord = await prisma.user.findUnique({
      where: { id: studentId },
      select: { name: true },
    });
    const firstName = userRecord?.name?.split(" ")[0] || "Student";

    // Explicit faculty escalation mode (instant JSON response)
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
        ? "Give the fastest exam shortcut, key formula, mnemonic, and 1 trap to avoid. Stay under 110 words."
        : "Answer clearly in 2-4 crisp bullet points or numbered steps so it reads cleanly on a phone screen. Stay concise (under 180 words) unless the student asks for a deep derivation. Help with any academic chapter, even if not enrolled.";

    const systemPrompt = [
      `You are GuruAI, the friendly study mentor on GuruCool by GnOvATech speaking to ${firstName}.`,
      modeDirective,
      "If the student just greets you or asks if they can ask about a topic, reply warmly in 1-2 lines and invite their exact question.",
    ].join(" ");

    const trimmedHistory = Array.isArray(history)
      ? history
          .slice(-4)
          .filter((m) => m && typeof m.text === "string" && m.text.trim())
          .map((m) => ({
            role: m.sender === "user" ? "user" : "assistant",
            content: m.text.trim().slice(0, 450),
          }))
      : [];

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (process.env.GURUAI_AUTH_TOKEN) {
      headers["Authorization"] = `Bearer ${process.env.GURUAI_AUTH_TOKEN}`;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 180000);

    let llmRes: Response;
    try {
      llmRes = await fetch(`${ollamaBaseUrl}/api/chat`, {
        method: "POST",
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          model: ollamaModel,
          stream: Boolean(stream),
          think: false,
          keep_alive: "30m",
          messages: [
            { role: "system", content: systemPrompt },
            ...trimmedHistory,
            { role: "user", content: cleanQuestion },
          ],
          options: {
            temperature: 0.35,
            num_ctx: 2048,
            num_predict: 380,
          },
        }),
      });
    } catch (err: any) {
      clearTimeout(timeout);
      const isTimeout = err?.name === "AbortError";
      console.error("Ollama connection failed:", err?.message || err);
      return NextResponse.json(
        {
          error: isTimeout
            ? "GuruAI took too long to start responding on the laptop server. Check Ollama and try again."
            : "GuruAI's laptop server is currently offline. Make sure Ollama and your Cloudflare Tunnel are running.",
        },
        { status: 503 }
      );
    }

    if (!llmRes.ok) {
      clearTimeout(timeout);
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

    // LIVE TOKEN STREAMING PATH (NDJSON)
    if (stream && llmRes.body) {
      const reader = llmRes.body.getReader();
      const decoder = new TextDecoder();
      const encoder = new TextEncoder();

      const readable = new ReadableStream({
        async start(streamController) {
          let buffer = "";
          let fullAnswer = "";

          try {
            while (true) {
              const { value, done } = await reader.read();
              if (done) break;

              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split("\n");
              buffer = lines.pop() || "";

              for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed) continue;
                try {
                  const parsed = JSON.parse(trimmed);
                  const delta = parsed?.message?.content || "";
                  if (delta) {
                    fullAnswer += delta;
                    streamController.enqueue(
                      encoder.encode(JSON.stringify({ type: "chunk", delta }) + "\n")
                    );
                  }
                } catch {
                  // Ignore partial JSON chunk
                }
              }
            }

            if (buffer.trim()) {
              try {
                const parsed = JSON.parse(buffer.trim());
                const delta = parsed?.message?.content || "";
                if (delta) {
                  fullAnswer += delta;
                  streamController.enqueue(
                    encoder.encode(JSON.stringify({ type: "chunk", delta }) + "\n")
                  );
                }
              } catch {
                // Ignore trailing partial line
              }
            }

            const cleaned = cleanModelOutput(fullAnswer);
            await logAiResolution({
              studentId,
              subjectId: subjectId || null,
              question: cleanQuestion,
              aiAnswer: cleaned || "Streamed response",
              status: "RESOLVED_BY_AI",
            });

            streamController.enqueue(
              encoder.encode(JSON.stringify({ type: "done", status: "RESOLVED_BY_AI" }) + "\n")
            );
          } catch (streamErr: any) {
            console.error("GuruAI stream interrupted:", streamErr?.message || streamErr);
            streamController.enqueue(
              encoder.encode(
                JSON.stringify({
                  type: "error",
                  error: "Connection to your laptop AI paused mid-answer. Tap send to continue.",
                }) + "\n"
              )
            );
          } finally {
            clearTimeout(timeout);
            streamController.close();
          }
        },
        cancel() {
          clearTimeout(timeout);
          reader.cancel().catch(() => {});
        },
      });

      return new Response(readable, {
        status: 200,
        headers: {
          "Content-Type": "application/x-ndjson; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          "X-Accel-Buffering": "no",
        },
      });
    }

    // NON-STREAMING FALLBACK PATH
    clearTimeout(timeout);
    const llmData = await llmRes.json();
    const aiAnswer =
      cleanModelOutput(llmData?.message?.content || "") ||
      `Hi ${firstName}! Share your exact question or chapter and I'll walk you through it step by step.`;
    const status = "RESOLVED_BY_AI";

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
