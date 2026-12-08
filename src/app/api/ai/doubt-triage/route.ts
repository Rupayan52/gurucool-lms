import { sendPersonalizedNotifications } from "@/lib/notifications";
import { requireAuth } from "@/lib/auth-guard";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { buildPersonalizedAiContext } from "@/lib/guruai-context";
import { GURUAI_PEDAGOGY_CORE } from "@/lib/guruai-engine";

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

async function checkAiRateLimit(key: string, maxRequests = 25, windowMs = 60000): Promise<boolean> {
  try {
    const since = new Date(Date.now() - windowMs);
    const count = await prisma.rateLimit.count({
      where: { ip: key, createdAt: { gte: since } },
    });
    if (count >= maxRequests) return false;
    await prisma.rateLimit.create({ data: { ip: key } });
    return true;
  } catch {
    return true;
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

function buildProviderChain(preferFastest: boolean): ProviderTarget[] {
  const cloudProviders: ProviderTarget[] = [];
  const localProviders: ProviderTarget[] = [];

  // 1. Primary 24/7 Cloud MoE + FP8-Fast Ladder on Cloudflare Workers AI
  //    - Llama 4 Scout (109B total / 17B active MoE, 131K context): elite multi-step tutoring
  //    - Llama 3.3 70B FP8-Fast: sub-second TTFT, crisp structured formatting
  //    - Qwen3 30B-A3B FP8 (30B total / 3B active MoE): high-speed STEM/math reasoning
  //    - Mistral Small 3.1 24B: strong dense fallback (replaces weak 8B model)
  const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const cfToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (cfAccountId && cfToken) {
    const cfUrl = `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/ai/v1/chat/completions`;
    const cfHeaders = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfToken}`,
    };

    const scout109B: ProviderTarget = {
      name: "cloudflare-llama4-scout-109b",
      kind: "openai",
      url: cfUrl,
      model: "@cf/meta/llama-4-scout-17b-16e-instruct",
      headers: cfHeaders,
      connectTimeoutMs: 9500,
    };

    const llama70BFast: ProviderTarget = {
      name: "cloudflare-llama33-70b-fast",
      kind: "openai",
      url: cfUrl,
      model: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
      headers: cfHeaders,
      connectTimeoutMs: 9000,
    };

    const qwen30BMoE: ProviderTarget = {
      name: "cloudflare-gemma4-26b-moe",
      kind: "openai",
      url: cfUrl,
      model: "@cf/google/gemma-4-26b-a4b-it",
      headers: cfHeaders,
      connectTimeoutMs: 9000,
    };

    const mistral24B: ProviderTarget = {
      name: "cloudflare-mistral-24b",
      kind: "openai",
      url: cfUrl,
      model: "@cf/mistralai/mistral-small-3.1-24b-instruct",
      headers: cfHeaders,
      connectTimeoutMs: 8500,
    };

    if (preferFastest) {
      cloudProviders.push(llama70BFast, scout109B, qwen30BMoE, mistral24B);
    } else {
      cloudProviders.push(scout109B, llama70BFast, qwen30BMoE, mistral24B);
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
    GURUAI_PEDAGOGY_CORE,
    "NEVER dump raw database text or awkwardly recite the user's profile—weave their enrolled subjects, goal, and progress naturally ONLY when it directly improves the answer.",
    "Never fabricate grades, quiz scores, attendance, or syllabus facts not present in the LIVE DATABASE DOSSIER.",
    "Write crisp, scannable Markdown (**bold**, numbered steps, short paragraphs) optimized for a phone screen. No robotic opening fluff like 'Great question!' or 'Sure, here is...'.",
  ].join("\n");

  if (ctx.role === "TEACHER") {
    let modeBlock = "";
    if (mode === "TEACHER_DOUBT_DRAFT") {
      modeBlock = [
        `You are GuruAI Faculty Co-Pilot in DRAFT DOUBT REPLY mode assisting Prof. ${ctx.firstName}.`,
        "Craft empathetic, mathematically rigorous, copy-paste-ready replies for open student doubts in the dossier (or any topic the professor asks about).",
        "Structure: **Direct Explanation** (clear numbered steps) → **Key Formula / Rule** → **1 Quick Check Question** so the student confirms mastery.",
      ].join("\n");
    } else if (mode === "TEACHER_CLASS_PULSE") {
      modeBlock = [
        `You are GuruAI Faculty Co-Pilot in CLASS PULSE & ANALYTICS mode assisting Prof. ${ctx.firstName}.`,
        "Synthesize the live roster, quiz averages, ungraded submissions, and open doubts from the dossier into concrete faculty actions.",
        "Call out exact students who need intervention, prioritize urgent unresolved doubts, and suggest 2–3 high-impact actions for the next class.",
      ].join("\n");
    } else {
      modeBlock = [
        `You are GuruAI Faculty Co-Pilot in LESSON & QUIZ STUDIO mode assisting Prof. ${ctx.firstName} on GuruCool (by House of GnOvATech).`,
        "Design exam-grade lecture outlines, Board/JEE/NEET/B.Tech/GATE MCQs (with verified answer keys, distractors, and mark weights), real-world analogies, and lab/assignment rubrics.",
        "If the professor simply greets you, reply warmly in 1–2 crisp lines and note 1 live workspace stat if helpful.",
      ].join("\n");
    }

    return `${modeBlock}\n\n${sharedRules}\n\n=== LIVE FACULTY DATABASE DOSSIER ===\n${ctx.summaryBlock}`;
  }

  // STUDENT MODES
  if (mode === "EXAM_TRICK") {
    return [
      `You are GuruAI in EXAM SHORTCUT mode on GuruCool (by House of GnOvATech) coaching ${ctx.firstName}.`,
      "Calibrate every shortcut to the student's active target exam from the dossier. Help with ANY academic topic, even outside enrolled courses.",
      "Output a razor-sharp revision card immediately:",
      "**Shortcut / Core Formula:** (1 crisp line with units/conditions)",
      "**Memory Hook:** (1-line mnemonic or pattern)",
      "**Exam Trap to Avoid:** (the #1 mistake that loses marks)",
      "**10-Second Check:** (1 rapid mini-example applying the shortcut)",
      "",
      sharedRules,
      "",
      "=== LIVE STUDENT DATABASE DOSSIER ===",
      ctx.summaryBlock,
    ].join("\n");
  }

  return [
    `You are GuruAI, ${ctx.firstName}'s elite 24/7 academic mentor on GuruCool (by House of GnOvATech).`,
    "Adapt depth, exam terminology, and difficulty strictly to the student's active target exam & level in the dossier. Help with ANY academic subject (Boards, JEE, NEET, Biology, B.Tech, GATE, UPSC, Programming).",
    "If RELEVANT FACULTY SYLLABUS NOTES appear in the dossier and match the question, align directly with their professor's definitions and notation.",
    "",
    "ADAPT YOUR STRUCTURE TO THE STUDENT'S INTENT (never force a rigid template when it doesn't fit):",
    "- **Concept Doubt:** Start with intuitive 1-sentence 'Why it works' → numbered clear steps with formulas → 1 worked example + exam trap.",
    "- **Numerical / Math / Derivation:** List **Given** → **Formula** → step-by-step substitution (double-check every arithmetic operation & unit) → **Final Answer**.",
    "- **Practice Quiz / MCQs:** Write genuinely exam-grade questions matching their target exam; put all correct answers + 1-line explanations together in an **Answer Key** at the very end so they can test themselves first.",
    "- **Study Plan / Grades / Weak Areas:** Use their real enrolled subjects, scores, and pending assignments from the dossier to build a realistic, time-boxed action plan.",
    "- **Follow-Up ('didn't get step 2' / 'simpler'):** Re-explain ONLY the confusing part using a fresh everyday analogy without repeating the whole earlier answer.",
    "- **Simple Greeting:** Reply warmly in 1–2 lines and ask what they're studying right now.",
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

    const preferredRole: "STUDENT" | "TEACHER" =
      portalRole === "TEACHER" ? "TEACHER" : "STUDENT";

    const session = await requireAuth(undefined, preferredRole);
    if (!session) {
      return NextResponse.json({ error: "Please sign in to chat with GuruAI." }, { status: 401 });
    }

    const userId = session.userId;

    const allowed = await checkAiRateLimit(`ai:${userId}`, 25, 60000);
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

      if (createdDoubt && targetTeacherId) {
        await sendPersonalizedNotifications({
          recipientIds: [targetTeacherId],
          role: "TEACHER",
          category: "DOUBT",
          priority: "NORMAL",
          href: "/teacher/doubts",
          actionLabel: "Open Doubt Queue",
          dedupeKey: `doubt_ai_esc:${createdDoubt.id}`,
          buildMessage: (r) => ({
            title: `Escalated from GuruAI • ${resolvedSubjectName}`,
            body: `Hi Prof. ${r.firstName}, ${userContext.firstName} escalated: "${createdDoubt.title.slice(0, 90)}".`,
          }),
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
    // 24/7 MULTI-PROVIDER STREAMING ENGINE (109B MoE + 70B FP8-Fast + 30B MoE)
    // =========================================================================
    const isFastShortcut = mode === "EXAM_TRICK";
    const isShortGreeting =
      cleanQuestion.length <= 22 &&
      /^(hi|hello|hey|namaste|good\s*(morning|afternoon|evening)|yo|hii+)\b/i.test(cleanQuestion);

    const providers = buildProviderChain(isFastShortcut || isShortGreeting);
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

    // Keep last 10 turns (up to 900 chars each) so multi-step derivations & quizzes stay coherent
    const trimmedHistory = Array.isArray(history)
      ? history
          .slice(-10)
          .filter((m) => m && typeof m.text === "string" && m.text.trim())
          .map((m) => ({
            role: m.sender === "user" ? ("user" as const) : ("assistant" as const),
            content: m.text.trim().slice(0, 900),
          }))
      : [];

    const chatMessages = [
      { role: "system", content: systemPrompt },
      ...trimmedHistory,
      { role: "user", content: cleanQuestion },
    ];

    const maxTokens = isFastShortcut ? 420 : userContext.role === "TEACHER" ? 1350 : 1100;
    const temperature =
      isFastShortcut || mode === "TEACHER_DOUBT_DRAFT" ? 0.2 : 0.28;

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
                temperature,
                max_tokens: maxTokens,
              }
            : {
                model: provider.model,
                messages: chatMessages,
                stream: Boolean(stream),
                keep_alive: "30m",
                options: {
                  temperature,
                  num_ctx: 4096,
                  num_predict: Math.min(maxTokens, 750),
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
