import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

const FALLBACK_SECRETS = ["gurucool_super_secret_key_2026", "fallback_secret"];

interface ProviderTarget {
  name: string;
  kind: "openai" | "ollama";
  url: string;
  model: string;
  headers: Record<string, string>;
  connectTimeoutMs: number;
}

function verifySessionToken(token: string): { userId: string; role?: string } | null {
  const secrets = [process.env.JWT_SECRET, ...FALLBACK_SECRETS].filter(Boolean) as string[];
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

class ThinkStreamFilter {
  private inThink = false;
  private carry = "";

  push(chunk: string): string {
    let text = this.carry + chunk;
    this.carry = "";
    let out = "";

    while (text.length > 0) {
      if (this.inThink) {
        const endIdx = text.toLowerCase().indexOf("</think>");
        if (endIdx === -1) {
          this.carry = text.slice(-8);
          return out;
        }
        text = text.slice(endIdx + 8);
        this.inThink = false;
      } else {
        const startIdx = text.toLowerCase().indexOf("<think>");
        if (startIdx === -1) {
          const lastLt = text.lastIndexOf("<");
          if (lastLt !== -1 && text.length - lastLt < 7) {
            out += text.slice(0, lastLt);
            this.carry = text.slice(lastLt);
          } else {
            out += text;
          }
          return out;
        }
        out += text.slice(0, startIdx);
        text = text.slice(startIdx + 7);
        this.inThink = true;
      }
    }
    return out;
  }

  flush(): string {
    if (this.inThink) return "";
    const rem = this.carry;
    this.carry = "";
    return rem;
  }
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

function buildProviderChain(): ProviderTarget[] {
  const providers: ProviderTarget[] = [];

  // 1. Primary 24/7 Cloud GPU: Cloudflare Workers AI (FP8-Fast 70B + 8B instant backup)
  const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const cfToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (cfAccountId && cfToken) {
    const cfUrl = `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/ai/v1/chat/completions`;
    const cfPrimaryModel =
      process.env.CLOUDFLARE_AI_MODEL?.trim() || "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
    const cfFallbackModel = "@cf/meta/llama-3.1-8b-instruct-fast";

    providers.push({
      name: "cloudflare-primary",
      kind: "openai",
      url: cfUrl,
      model: cfPrimaryModel,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfToken}`,
      },
      connectTimeoutMs: 15000,
    });

    if (cfPrimaryModel !== cfFallbackModel) {
      providers.push({
        name: "cloudflare-fast",
        kind: "openai",
        url: cfUrl,
        model: cfFallbackModel,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfToken}`,
        },
        connectTimeoutMs: 12000,
      });
    }
  }

  // 2. Groq Cloud Failover (if configured)
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    providers.push({
      name: "groq",
      kind: "openai",
      url: "https://api.groq.com/openai/v1/chat/completions",
      model: process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${groqKey}`,
      },
      connectTimeoutMs: 12000,
    });
  }

  // 3. OpenRouter Failover (if configured)
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  if (openRouterKey) {
    providers.push({
      name: "openrouter",
      kind: "openai",
      url: "https://openrouter.ai/api/v1/chat/completions",
      model: process.env.OPENROUTER_MODEL?.trim() || "openrouter/free",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openRouterKey}`,
        "HTTP-Referer": "https://gurucool-lms.vercel.app",
        "X-Title": "GuruCool GuruAI",
      },
      connectTimeoutMs: 15000,
    });
  }

  // 4. Optional Custom Self-Hosted GPU Server
  const customBaseUrl = process.env.GURUAI_BASE_URL?.trim();
  if (customBaseUrl) {
    const cleanBase = customBaseUrl.replace(/\/+$/, "");
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (process.env.GURUAI_API_KEY?.trim()) {
      headers["Authorization"] = `Bearer ${process.env.GURUAI_API_KEY.trim()}`;
    }
    providers.push({
      name: "custom-gpu",
      kind: "openai",
      url: cleanBase.endsWith("/chat/completions") ? cleanBase : `${cleanBase}/chat/completions`,
      model: process.env.GURUAI_CUSTOM_MODEL?.trim() || "gurucool-mentor",
      headers,
      connectTimeoutMs: 18000,
    });
  }

  // 5. Optional Local Laptop Ollama Tunnel
  const ollamaBaseUrl = process.env.GURUAI_OLLAMA_URL?.trim();
  if (ollamaBaseUrl) {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (process.env.GURUAI_AUTH_TOKEN?.trim()) {
      headers["Authorization"] = `Bearer ${process.env.GURUAI_AUTH_TOKEN.trim()}`;
    }
    providers.push({
      name: "ollama-local",
      kind: "ollama",
      url: `${ollamaBaseUrl.replace(/\/+$/, "")}/api/chat`,
      model: process.env.GURUAI_MODEL?.trim() || "gurucool-mentor",
      headers,
      connectTimeoutMs: 20000,
    });
  }

  return providers;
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
      title,
      subjectId,
      teacherId,
      aiContext,
      mode = "CONCEPT",
      history = [],
      stream = true,
    } = body as {
      question?: string;
      title?: string;
      subjectId?: string;
      teacherId?: string;
      aiContext?: string;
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

    // =========================================================================
    // MODE 3: REAL FACULTY ESCALATION -> CREATES NATIVE AcademicDoubt TICKET
    // =========================================================================
    if (mode === "FACULTY") {
      let createdDoubt: any = null;
      let resolvedTeacherName = "your assigned faculty";
      let resolvedSubjectName = "your course";

      let targetSubjectId = subjectId || null;
      let targetTeacherId = teacherId || null;

      if (!targetSubjectId || !targetTeacherId) {
        const reg = await prisma.registration.findFirst({
          where: { studentId },
          include: {
            subject: {
              include: {
                teacherRegistrations: {
                  take: 1,
                  include: { teacher: { select: { id: true, name: true } } },
                },
              },
            },
          },
        });
        if (reg?.subject?.teacherRegistrations?.[0]) {
          targetSubjectId = reg.subject.id;
          targetTeacherId = reg.subject.teacherRegistrations[0].teacher.id;
        }
      }

      if (targetSubjectId && targetTeacherId) {
        const [subj, teach] = await Promise.all([
          prisma.subject.findUnique({ where: { id: targetSubjectId }, select: { name: true } }),
          prisma.user.findUnique({ where: { id: targetTeacherId }, select: { name: true } }),
        ]);
        if (subj?.name) resolvedSubjectName = subj.name;
        if (teach?.name) resolvedTeacherName = `Prof. ${teach.name}`;

        const ticketTitle = (title && title.trim() ? title.trim() : cleanQuestion).slice(0, 110);
        const ticketDesc = aiContext?.trim()
          ? `${cleanQuestion}\n\n[Escalated from GuruAI — Prior AI Context]:\n${aiContext.trim().slice(0, 500)}`
          : `${cleanQuestion}\n\n[Escalated directly from GuruAI Mentor]`;

        createdDoubt = await prisma.academicDoubt.create({
          data: {
            studentId,
            subjectId: targetSubjectId,
            teacherId: targetTeacherId,
            title: ticketTitle,
            description: ticketDesc,
            status: "OPEN",
          },
        });
      }

      const aiAnswer = createdDoubt
        ? `Done, ${firstName}! I've sent your doubt **"${createdDoubt.title}"** directly to **${resolvedTeacherName}** (${resolvedSubjectName}).\n\n- **Status:** Open in Faculty Doubt Desk\n- **Next Step:** Track their solution or 1-on-1 video link inside your Doubt Desk.`
        : `Hi ${firstName}, I logged your escalation request, but you don't have an enrolled subject with an assigned teacher yet. Enroll in a course from the **Course Catalog** to route doubts directly to faculty.`;

      const status = "ESCALATED_TO_FACULTY";
      await logAiResolution({
        studentId,
        subjectId: targetSubjectId,
        question: cleanQuestion,
        aiAnswer,
        status,
      });

      return NextResponse.json({
        success: true,
        doubt: createdDoubt,
        teacherName: resolvedTeacherName,
        subjectName: resolvedSubjectName,
        aiAnswer,
        status,
        mode: "FACULTY",
      });
    }

    // =========================================================================
    // MODE 1 (CONCEPT) & MODE 2 (EXAM_TRICK) -> 24/7 MULTI-PROVIDER FAILOVER
    // =========================================================================
    const providers = buildProviderChain();
    if (providers.length === 0) {
      return NextResponse.json(
        {
          error:
            "GuruAI cloud keys are not configured yet. Add CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN in Vercel Environment Variables.",
        },
        { status: 503 }
      );
    }

    const isExamTrick = mode === "EXAM_TRICK";

    const systemPrompt = isExamTrick
      ? [
          `You are GuruAI in EXAM SHORTCUT mode on GuruCool (by House of GnOvATech) helping ${firstName}.`,
          "Help with any Indian Boards, JEE, NEET, Biology, B.Tech, or GATE chapter—even if not enrolled.",
          "Skip filler intros. Format strictly as a crisp mobile cheat card:",
          "**Shortcut / Formula:** (1 crisp line)",
          "**Memory Trick:** (1-line mnemonic or mental pattern)",
          "**Exam Trap to Avoid:** (1 common mistake students make)",
          "Match the student's language (English or Hinglish). Stay under 110 words.",
        ].join("\n")
      : [
          `You are GuruAI in ACADEMIC CONCEPT mode on GuruCool (by House of GnOvATech) helping ${firstName}.`,
          "Help with any Indian Boards, JEE, NEET, Biology, B.Tech, or GATE chapter—even if not enrolled.",
          "Skip long filler intros. Format clearly for a mobile screen:",
          "**Core Idea:** (1 clear sentence)",
          "**Key Steps / Formula:** (2-4 crisp bullet points)",
          "**Quick Example:** (1 concise solved example)",
          "If the student just greets you, reply warmly in 1-2 lines and offer a starter problem. Match their language (English or Hinglish).",
        ].join("\n");

    const trimmedHistory = Array.isArray(history)
      ? history
          .slice(-6)
          .filter((m) => m && typeof m.text === "string" && m.text.trim())
          .map((m) => ({
            role: m.sender === "user" ? ("user" as const) : ("assistant" as const),
            content: m.text.trim().slice(0, 500),
          }))
      : [];

    const chatMessages = [
      { role: "system", content: systemPrompt },
      ...trimmedHistory,
      { role: "user", content: cleanQuestion },
    ];

    let activeProvider: ProviderTarget | null = null;
    let activeResponse: Response | null = null;
    let activeController: AbortController | null = null;

    for (const provider of providers) {
      const controller = new AbortController();
      const connectTimer = setTimeout(() => controller.abort(), provider.connectTimeoutMs);

      try {
        const requestBody =
          provider.kind === "openai"
            ? {
                model: provider.model,
                messages: chatMessages,
                stream: Boolean(stream),
                temperature: isExamTrick ? 0.25 : 0.35,
                max_tokens: isExamTrick ? 260 : 480,
              }
            : {
                model: provider.model,
                messages: chatMessages,
                stream: Boolean(stream),
                keep_alive: "30m",
                options: {
                  temperature: isExamTrick ? 0.25 : 0.35,
                  num_ctx: 2048,
                  num_predict: isExamTrick ? 200 : 320,
                },
              };

        const res = await fetch(provider.url, {
          method: "POST",
          headers: provider.headers,
          signal: controller.signal,
          body: JSON.stringify(requestBody),
        });

        // Clear the connect timeout immediately once HTTP headers arrive
        clearTimeout(connectTimer);

        if (res.ok && (!stream || res.body)) {
          activeProvider = provider;
          activeResponse = res;
          activeController = controller;
          break;
        }

        const errSnippet = await res.text().catch(() => "");
        console.warn(
          `GuruAI failover: ${provider.name} returned HTTP ${res.status}`,
          errSnippet.slice(0, 180)
        );
      } catch (err: any) {
        clearTimeout(connectTimer);
        console.warn(`GuruAI failover: ${provider.name} failed ->`, err?.message || err);
      }
    }

    if (!activeProvider || !activeResponse) {
      return NextResponse.json(
        {
          error:
            "All configured GuruAI cloud engines are temporarily busy. Please try again in a few seconds or tap Escalate to Teacher.",
        },
        { status: 503 }
      );
    }

    // =========================================================================
    // LIVE NDJSON TOKEN STREAM WITH SLIDING IDLE WATCHDOG (Never cuts off mid-reply)
    // =========================================================================
    if (stream && activeResponse.body) {
      const providerRef = activeProvider;
      const controllerRef = activeController;
      const reader = activeResponse.body.getReader();
      const decoder = new TextDecoder();
      const encoder = new TextEncoder();
      const thinkFilter = new ThinkStreamFilter();

      const readable = new ReadableStream({
        async start(streamController) {
          let buffer = "";
          let fullAnswer = "";
          let idleTimer: ReturnType<typeof setTimeout> | null = null;

          const resetIdleTimer = () => {
            if (idleTimer) clearTimeout(idleTimer);
            idleTimer = setTimeout(() => {
              controllerRef?.abort();
            }, 30000);
          };

          const emitRawDelta = (rawDelta: string) => {
            if (!rawDelta) return;
            const visible = thinkFilter.push(rawDelta);
            if (visible) {
              fullAnswer += visible;
              streamController.enqueue(
                encoder.encode(JSON.stringify({ type: "chunk", delta: visible }) + "\n")
              );
            }
          };

          const processLine = (rawLine: string) => {
            const line = rawLine.trim();
            if (!line) return;

            if (providerRef.kind === "openai") {
              if (!line.startsWith("data:")) return;
              const payload = line.slice(5).trim();
              if (!payload || payload === "[DONE]") return;
              try {
                const parsed = JSON.parse(payload);
                const delta =
                  parsed?.choices?.[0]?.delta?.content ??
                  parsed?.choices?.[0]?.message?.content ??
                  parsed?.response ??
                  "";
                if (typeof delta === "string" && delta) {
                  emitRawDelta(delta);
                }
              } catch {
                // Ignore non-JSON SSE keepalives
              }
            } else {
              try {
                const parsed = JSON.parse(line);
                const delta = parsed?.message?.content || "";
                if (typeof delta === "string" && delta) {
                  emitRawDelta(delta);
                }
              } catch {
                // Ignore partial line
              }
            }
          };

          resetIdleTimer();

          try {
            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              resetIdleTimer();

              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split("\n");
              buffer = lines.pop() || "";

              for (const line of lines) {
                processLine(line);
              }
            }

            if (buffer.trim()) {
              processLine(buffer);
            }

            const tail = thinkFilter.flush();
            if (tail) {
              fullAnswer += tail;
              streamController.enqueue(
                encoder.encode(JSON.stringify({ type: "chunk", delta: tail }) + "\n")
              );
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
              encoder.encode(
                JSON.stringify({
                  type: "done",
                  status: "RESOLVED_BY_AI",
                  mode,
                  provider: providerRef.name,
                }) + "\n"
              )
            );
          } catch (streamErr: any) {
            console.error("GuruAI stream interrupted:", streamErr?.message || streamErr);
            streamController.enqueue(
              encoder.encode(
                JSON.stringify({
                  type: "error",
                  error: "Connection paused mid-reply. Tap send to retry.",
                }) + "\n"
              )
            );
          } finally {
            if (idleTimer) clearTimeout(idleTimer);
            streamController.close();
          }
        },
        cancel() {
          controllerRef?.abort();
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

    // NON-STREAMING FALLBACK
    const data = await activeResponse.json();
    const rawContent =
      activeProvider.kind === "openai"
        ? data?.choices?.[0]?.message?.content || data?.response || ""
        : data?.message?.content || "";
    const aiAnswer =
      cleanModelOutput(rawContent) ||
      `Hi ${firstName}! Share your exact question or chapter and I'll break it down step by step.`;

    await logAiResolution({
      studentId,
      subjectId: subjectId || null,
      question: cleanQuestion,
      aiAnswer,
      status: "RESOLVED_BY_AI",
    });

    return NextResponse.json({
      success: true,
      aiAnswer,
      status: "RESOLVED_BY_AI",
      mode,
      provider: activeProvider.name,
    });
  } catch (error: any) {
    console.error("AI Triage Error:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
