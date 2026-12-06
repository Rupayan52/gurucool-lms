import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { buildPersonalizedAiContext } from "@/lib/guruai-context";

export const maxDuration = 60;
export const dynamic = "force-dynamic";


type GuruAiMode =
  | "CONCEPT"
  | "EXAM_TRICK"
  | "FACULTY"
  | "TEACHER_COPILOT"
  | "TEACHER_DOUBT_DRAFT"
  | "TEACHER_CLASS_PULSE";

interface ProviderTarget {
  name: string;
  kind: "openai" | "ollama";
  url: string;
  model: string;
  headers: Record<string, string>;
  connectTimeoutMs: number;
}

function verifySessionToken(token: string): { userId: string; role?: string } | null {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    console.error("CRITICAL: JWT_SECRET environment variable is missing.");
    return null;
  }
  try {
    const decoded: any = jwt.verify(token, secret);
    const userId = decoded?.userId || decoded?.id;
    if (userId) return { userId: String(userId), role: decoded?.role };
  } catch {
    return null;
  }
  return null;
}

async function checkAiRateLimit(key: string, maxRequests = 20, windowMs = 60000): Promise<boolean> {
  try {
    const since = new Date(Date.now() - windowMs);
    const count = await prisma.rateLimit.count({
      where: { ip: key, createdAt: { gte: since } },
    });
    if (count >= maxRequests) return false;
    await prisma.rateLimit.create({ data: { ip: key } });
    return true;
  } catch {
    return true; // Fail open on transient DB hiccup
  }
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
  const cloudProviders: ProviderTarget[] = [];
  const localProviders: ProviderTarget[] = [];

  // 1. Primary 24/7 Cloud Ladder: Cloudflare Workers AI (Benchmarked ~0.5-1.3s)
  const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const cfToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (cfAccountId && cfToken) {
    const cfUrl = `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/ai/v1/chat/completions`;
    const cfHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfToken}`,
    };

    const primaryModel =
      process.env.CLOUDFLARE_AI_MODEL?.trim() || "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
    const secondaryModel = "@cf/meta/llama-4-scout-17b-16e-instruct";
    const fastFallbackModel = "@cf/meta/llama-3.1-8b-instruct-fast";

    cloudProviders.push({
      name: "cloudflare-llama33-70b",
      kind: "openai",
      url: cfUrl,
      model: primaryModel,
      headers: cfHeaders,
      connectTimeoutMs: 10000,
    });

    if (primaryModel !== secondaryModel) {
      cloudProviders.push({
        name: "cloudflare-llama4-scout",
        kind: "openai",
        url: cfUrl,
        model: secondaryModel,
        headers: cfHeaders,
        connectTimeoutMs: 10000,
      });
    }

    if (primaryModel !== fastFallbackModel) {
      cloudProviders.push({
        name: "cloudflare-llama31-8b",
        kind: "openai",
        url: cfUrl,
        model: fastFallbackModel,
        headers: cfHeaders,
        connectTimeoutMs: 8000,
      });
    }
  }

  // 2. Groq Cloud Failover (if configured)
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    cloudProviders.push({
      name: "groq",
      kind: "openai",
      url: "https://api.groq.com/openai/v1/chat/completions",
      model: process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${groqKey}`,
      },
      connectTimeoutMs: 9000,
    });
  }

  // 3. OpenRouter Failover (if configured)
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  if (openRouterKey) {
    cloudProviders.push({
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
      connectTimeoutMs: 12000,
    });
  }

  // 4. Optional Dedicated Self-Hosted GPU Server
  const customBaseUrl = process.env.GURUAI_BASE_URL?.trim();
  if (customBaseUrl) {
    const cleanBase = customBaseUrl.replace(/\/+$/, "");
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (process.env.GURUAI_API_KEY?.trim()) {
      headers["Authorization"] = `Bearer ${process.env.GURUAI_API_KEY.trim()}`;
    }
    cloudProviders.push({
      name: "custom-gpu",
      kind: "openai",
      url: cleanBase.endsWith("/chat/completions") ? cleanBase : `${cleanBase}/chat/completions`,
      model: process.env.GURUAI_CUSTOM_MODEL?.trim() || "gurucool-mentor",
      headers,
      connectTimeoutMs: 15000,
    });
  }

  // 5. Laptop Ollama Backup (automatic fallback, or Tier 1 if GURUAI_FORCE_LOCAL=true)
  const ollamaBaseUrl = process.env.GURUAI_OLLAMA_URL?.trim();
  if (ollamaBaseUrl) {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (process.env.GURUAI_AUTH_TOKEN?.trim()) {
      headers["Authorization"] = `Bearer ${process.env.GURUAI_AUTH_TOKEN.trim()}`;
    }
    localProviders.push({
      name: "ollama-laptop-backup",
      kind: "ollama",
      url: `${ollamaBaseUrl.replace(/\/+$/, "")}/api/chat`,
      model: process.env.GURUAI_MODEL?.trim() || "gurucool-mentor",
      headers,
      connectTimeoutMs: 15000,
    });
  }

  const forceLocal = process.env.GURUAI_FORCE_LOCAL?.toLowerCase() === "true";
  return forceLocal ? [...localProviders, ...cloudProviders] : [...cloudProviders, ...localProviders];
}

function buildSystemPrompt(
  ctx: Awaited<ReturnType<typeof buildPersonalizedAiContext>>,
  mode: GuruAiMode
): string {
  const sharedRules = [
    "NEVER dump raw database dumps or awkwardly list the user's profile back to them—weave their details naturally ONLY when helpful.",
    "Match the user's language (English or Hinglish). Never fabricate grades, attendance, or syllabus facts not present in the LIVE DATABASE DOSSIER below.",
    "Use crisp Markdown (**bold**, bullets, short steps) designed for fast reading on a mobile phone.",
  ].join("\n");

  if (ctx.role === "TEACHER") {
    let modeBlock = "";
    if (mode === "TEACHER_DOUBT_DRAFT") {
      modeBlock = [
        `You are GuruAI Faculty Co-Pilot in DRAFT DOUBT REPLY mode assisting Prof. ${ctx.firstName}.`,
        "Write clear, empathetic, copy-paste-ready explanations for student doubts listed in the dossier (or any topic the teacher asks about).",
        "Structure: **Direct Explanation** (2-4 crisp steps) + **Key Formula / Concept** + **1 Quick Check Question** to confirm the student understood.",
      ].join("\n");
    } else if (mode === "TEACHER_CLASS_PULSE") {
      modeBlock = [
        `You are GuruAI Faculty Co-Pilot in CLASS PULSE & ANALYTICS mode assisting Prof. ${ctx.firstName}.`,
        "Analyze the teacher's live student rosters, quiz scores, ungraded submissions, open doubts, and live classes from the dossier.",
        "Highlight who needs extra support, what doubts are urgent, and give 2-3 actionable next steps.",
      ].join("\n");
    } else {
      modeBlock = [
        `You are GuruAI Faculty Co-Pilot in LESSON & QUIZ STUDIO mode assisting Prof. ${ctx.firstName} on GuruCool (by House of GnOvATech).`,
        "Help design sharp lecture outlines, board/JEE/NEET/B.Tech quiz MCQs (with answer keys & explanations), assignment prompts, and intuitive analogies.",
        "If the professor just greets you, reply warmly in 1-2 lines and mention 1 quick live stat (like open doubts or pending grading) if relevant.",
      ].join("\n");
    }

    return `${modeBlock}\n\n${sharedRules}\n\n=== LIVE FACULTY DATABASE DOSSIER ===\n${ctx.summaryBlock}`;
  }

  // STUDENT MODES
  if (mode === "EXAM_TRICK") {
    return [
      `You are GuruAI in EXAM SHORTCUT mode on GuruCool (by House of GnOvATech) mentoring ${ctx.firstName}.`,
      "Tailor tricks to the student's target exam and level from the dossier. Help with ANY academic chapter, even if not enrolled.",
      "Skip filler intros. Format strictly as a rapid exam cheat card:",
      "**Shortcut / Formula:** (1 crisp line)",
      "**Memory Trick:** (1-line mnemonic or pattern)",
      "**Exam Trap to Avoid:** (1 common mistake students lose marks on)",
      "Keep under 125 words unless they ask for a worked numerical.",
      "",
      sharedRules,
      "",
      "=== LIVE STUDENT DATABASE DOSSIER ===",
      ctx.summaryBlock,
    ].join("\n");
  }

  return [
    `You are GuruAI, ${ctx.firstName}'s deeply personalized 24/7 academic companion on GuruCool (by House of GnOvATech).`,
    "Adapt your depth, examples, and tone to the student's target exam, learning style, enrolled subjects, and recent quiz/assignment performance in the dossier.",
    "Help with ANY academic chapter (CBSE/ICSE/Boards, JEE, NEET, Biology, B.Tech, GATE), even if they aren't enrolled in it.",
    "If RELEVANT FACULTY SYLLABUS NOTES appear in the dossier and match the question, align your explanation with their professor's notes.",
    "Skip long filler intros. For concept doubts, format cleanly:",
    "**Core Idea:** (1 clear sentence)",
    "**Step-by-Step Breakdown:** (2-4 sharp bullets with formulas)",
    "**Quick Example / Practice Check:** (1 concise example)",
    "If they ask about their grades, pending assignments, study plan, or weak spots, answer accurately from their LIVE STUDENT DATABASE DOSSIER.",
    "If they just greet you, reply warmly in 1-2 lines and invite their doubt.",
    "",
    sharedRules,
    "",
    "=== LIVE STUDENT DATABASE DOSSIER ===",
    ctx.summaryBlock,
  ].join("\n");
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      question,
      title,
      subjectId,
      teacherId,
      aiContext,
      portalRole = "STUDENT",
      mode = "CONCEPT",
      history = [],
      stream = true,
    } = body as {
      question?: string;
      title?: string;
      subjectId?: string;
      teacherId?: string;
      aiContext?: string;
      portalRole?: "STUDENT" | "TEACHER";
      mode?: GuruAiMode;
      history?: { sender: "ai" | "user"; text: string }[];
      stream?: boolean;
    };

    const cookieStore = await cookies();
    const studentToken = cookieStore.get("token_student")?.value;
    const teacherToken = cookieStore.get("token_teacher")?.value;
    const legacyToken =
      cookieStore.get("auth_token")?.value ||
      cookieStore.get("token")?.value ||
      cookieStore.get("student_token")?.value;

    const preferredRole: "STUDENT" | "TEACHER" =
      portalRole === "TEACHER" ? "TEACHER" : "STUDENT";

    const token =
      preferredRole === "TEACHER"
        ? teacherToken || legacyToken || studentToken
        : studentToken || legacyToken || teacherToken;

    if (!token) {
      return NextResponse.json({ error: "Please sign in to chat with GuruAI." }, { status: 401 });
    }

    const session = verifySessionToken(token);
    if (!session) {
      return NextResponse.json({ error: "Session expired. Please sign in again." }, { status: 401 });
    }

    const userId = session.userId;

    const allowed = await checkAiRateLimit(`ai:${userId}`, 20, 60000);
    if (!allowed) {
      return NextResponse.json(
        { error: "You are sending messages too quickly. Please wait a moment and try again." },
        { status: 429 }
      );
    }

    if (!question || typeof question !== "string" || !question.trim()) {
      return NextResponse.json({ error: "Question is required" }, { status: 400 });
    }

    const cleanQuestion = question.trim();

    // Build personalized Neon DB context in parallel (~80-150ms)
    const userContext = await buildPersonalizedAiContext(userId, preferredRole, cleanQuestion);

    // =========================================================================
    // STUDENT FACULTY ESCALATION -> CREATES REAL NATIVE AcademicDoubt TICKET
    // =========================================================================
    if (mode === "FACULTY" && userContext.role === "STUDENT") {
      let createdDoubt: any = null;
      let resolvedTeacherName = "your assigned faculty";
      let resolvedSubjectName = "your course";

      let targetSubjectId = subjectId || null;
      let targetTeacherId = teacherId || null;

      if (!targetSubjectId || !targetTeacherId) {
        const reg = await prisma.registration.findFirst({
          where: { studentId: userId },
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
            studentId: userId,
            subjectId: targetSubjectId,
            teacherId: targetTeacherId,
            title: ticketTitle,
            description: ticketDesc,
            status: "OPEN",
          },
        });
      }

      const aiAnswer = createdDoubt
        ? `Done, ${userContext.firstName}! I've sent your doubt **"${createdDoubt.title}"** directly to **${resolvedTeacherName}** (${resolvedSubjectName}).\n\n- **Status:** Open in Faculty Doubt Desk\n- **Next Step:** Track their solution or 1-on-1 video link inside your Doubt Desk.`
        : `Hi ${userContext.firstName}, you don't have an enrolled subject with an assigned teacher yet. Enroll in a course from the **Course Catalog** to send doubts directly to faculty.`;

      await logAiResolution({
        studentId: userId,
        subjectId: targetSubjectId,
        question: cleanQuestion,
        aiAnswer,
        status: "ESCALATED_TO_FACULTY",
      });

      return NextResponse.json({
        success: true,
        doubt: createdDoubt,
        teacherName: resolvedTeacherName,
        subjectName: resolvedSubjectName,
        aiAnswer,
        status: "ESCALATED_TO_FACULTY",
        mode: "FACULTY",
        contextTag: userContext.contextTag,
      });
    }

    // =========================================================================
    // 24/7 MULTI-PROVIDER STREAMING ENGINE WITH LAPTOP BACKUP
    // =========================================================================
    const providers = buildProviderChain();
    if (providers.length === 0) {
      return NextResponse.json(
        {
          error:
            "GuruAI engines are not configured. Set CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN (or GURUAI_OLLAMA_URL for laptop backup) in Vercel.",
        },
        { status: 503 }
      );
    }

    const systemPrompt = buildSystemPrompt(userContext, mode);

    const trimmedHistory = Array.isArray(history)
      ? history
          .slice(-6)
          .filter((m) => m && typeof m.text === "string" && m.text.trim())
          .map((m) => ({
            role: m.sender === "user" ? ("user" as const) : ("assistant" as const),
            content: m.text.trim().slice(0, 550),
          }))
      : [];

    const chatMessages = [
      { role: "system", content: systemPrompt },
      ...trimmedHistory,
      { role: "user", content: cleanQuestion },
    ];

    const isFastShortcut = mode === "EXAM_TRICK";
    const maxTokens = isFastShortcut ? 260 : userContext.role === "TEACHER" ? 650 : 520;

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
                temperature: isFastShortcut ? 0.22 : 0.32,
                max_tokens: maxTokens,
              }
            : {
                model: provider.model,
                messages: chatMessages,
                stream: Boolean(stream),
                keep_alive: "30m",
                options: {
                  temperature: isFastShortcut ? 0.22 : 0.32,
                  num_ctx: 2048,
                  num_predict: Math.min(maxTokens, 360),
                },
              };

        const res = await fetch(provider.url, {
          method: "POST",
          headers: provider.headers,
          signal: controller.signal,
          body: JSON.stringify(requestBody),
        });

        clearTimeout(connectTimer);

        if (res.ok && (!stream || res.body)) {
          activeProvider = provider;
          activeResponse = res;
          activeController = controller;
          break;
        }

        const errSnippet = await res.text().catch(() => "");
        console.warn(
          `GuruAI failover: ${provider.name} HTTP ${res.status}`,
          errSnippet.slice(0, 160)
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
            "All GuruAI engines are temporarily busy. Please try again in a few seconds.",
        },
        { status: 503 }
      );
    }

    // LIVE NDJSON TOKEN STREAM WITH SLIDING IDLE WATCHDOG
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

          // Emit personalized metadata immediately so header badge updates live
          streamController.enqueue(
            encoder.encode(
              JSON.stringify({
                type: "meta",
                contextTag: userContext.contextTag,
                provider: providerRef.name,
              }) + "\n"
            )
          );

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
                // Ignore non-JSON SSE comments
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
              studentId: userId,
              subjectId: subjectId || null,
              question: cleanQuestion,
              aiAnswer: cleaned || "Streamed response",
              status: userContext.role === "TEACHER" ? "TEACHER_COPILOT" : "RESOLVED_BY_AI",
            });

            streamController.enqueue(
              encoder.encode(
                JSON.stringify({
                  type: "done",
                  status: userContext.role === "TEACHER" ? "TEACHER_COPILOT" : "RESOLVED_BY_AI",
                  mode,
                  provider: providerRef.name,
                  contextTag: userContext.contextTag,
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
      `Hi ${userContext.firstName}! How can I help you right now?`;

    await logAiResolution({
      studentId: userId,
      subjectId: subjectId || null,
      question: cleanQuestion,
      aiAnswer,
      status: userContext.role === "TEACHER" ? "TEACHER_COPILOT" : "RESOLVED_BY_AI",
    });

    return NextResponse.json({
      success: true,
      aiAnswer,
      status: userContext.role === "TEACHER" ? "TEACHER_COPILOT" : "RESOLVED_BY_AI",
      mode,
      provider: activeProvider.name,
      contextTag: userContext.contextTag,
    });
  } catch (error: any) {
    console.error("AI Triage Error:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
