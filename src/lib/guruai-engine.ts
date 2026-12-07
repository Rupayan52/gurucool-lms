import { prisma } from "@/lib/prisma";

export const GURUAI_PEDAGOGY_CORE = [
  "ACADEMIC EXCELLENCE PROTOCOL (GuruCool Cloud Brain):",
  "1. Verify every calculation, algebraic sign, chemical balance, and SI unit silently before writing the final answer.",
  "2. Never pad with generic textbook filler. Teach like an elite Indian IIT/AIIMS/University mentor: core intuition first, crisp logical steps, exact exam keywords, and the #1 mistake to avoid.",
  "3. Support English and Hinglish naturally. Use clean Unicode math symbols (Δ, θ, √, ², ³, π, →, ≤, ≥, ≈) instead of raw LaTeX backslashes inside JSON.",
].join("\n");

let llama32LicenseAgreed = false;

export async function enforceAiRateLimit(
  key: string,
  maxRequests = 20,
  windowMs = 60000
): Promise<boolean> {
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

function tryParseJson<T>(text: string): T | null {
  try {
    return JSON.parse(text) as T;
  } catch {
    try {
      const repaired = text
        .replace(/\\(?!["\\/bfnrtu])/g, "\\\\")
        .replace(/,\s*([}\]])/g, "$1");
      return JSON.parse(repaired) as T;
    } catch {
      return null;
    }
  }
}

export function extractJsonFromModel<T>(raw: string): T | null {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();

  const direct = tryParseJson<T>(cleaned);
  if (direct !== null) return direct;

  const startObj = cleaned.indexOf("{");
  const endObj = cleaned.lastIndexOf("}");
  if (startObj !== -1 && endObj > startObj) {
    const slice = tryParseJson<T>(cleaned.slice(startObj, endObj + 1));
    if (slice !== null) return slice;
  }

  const startArr = cleaned.indexOf("[");
  const endArr = cleaned.lastIndexOf("]");
  if (startArr !== -1 && endArr > startArr) {
    const slice = tryParseJson<T>(cleaned.slice(startArr, endArr + 1));
    if (slice !== null) return slice;
  }

  return null;
}

export async function callCloudAiText(params: {
  system: string;
  user: string;
  maxTokens?: number;
  temperature?: number;
  task?: "JSON" | "TUTOR" | "REASONING";
  models?: string[];
}): Promise<{ content: string; model: string }> {
  const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const cfToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!cfAccountId || !cfToken) {
    throw new Error("Cloudflare Workers AI credentials are not configured in Vercel.");
  }

  const url = `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/ai/v1/chat/completions`;

  // MoE + FP8-Fast routing: 109B Llama 4 Scout & 70B FP8-Fast give frontier accuracy at low latency
  const defaultLadder =
    params.task === "TUTOR" || params.task === "REASONING"
      ? [
          "@cf/meta/llama-4-scout-17b-16e-instruct",
          "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
          "@cf/qwen/qwen3-30b-a3b-fp8",
          "@cf/mistralai/mistral-small-3.1-24b-instruct",
        ]
      : [
          "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
          "@cf/meta/llama-4-scout-17b-16e-instruct",
          "@cf/qwen/qwen3-30b-a3b-fp8",
          "@cf/mistralai/mistral-small-3.1-24b-instruct",
        ];

  const modelLadder = params.models || defaultLadder;
  const timeouts = [11000, 10000, 9000, 8000];
  let lastError = "AI engine unavailable";

  const enrichedSystem = `${GURUAI_PEDAGOGY_CORE}\n\n${params.system}`;

  for (let i = 0; i < modelLadder.length; i++) {
    const model = modelLadder[i];
    const timeoutMs = timeouts[i] ?? 9000;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfToken}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: enrichedSystem },
            { role: "user", content: params.user },
          ],
          temperature: params.temperature ?? 0.25,
          max_tokens: params.maxTokens ?? 1200,
          stream: false,
        }),
      });
      clearTimeout(timer);

      if (res.ok) {
        const data = await res.json();
        const rawContent =
          data?.choices?.[0]?.message?.content || data?.result?.response || "";
        const content =
          typeof rawContent === "string"
            ? rawContent.replace(/<think>[\s\S]*?<\/think>/gi, "").trim()
            : "";
        if (content) {
          return { content, model };
        }
        lastError = `empty response from ${model}`;
      } else {
        const errBody = await res.text().catch(() => "");
        lastError = `HTTP ${res.status} (${errBody.slice(0, 90)})`;
      }
    } catch (err: any) {
      clearTimeout(timer);
      lastError =
        err?.name === "AbortError"
          ? `timeout (${timeoutMs}ms)`
          : err?.message || "network error";
    }
  }

  throw new Error(`GuruAI Cloud temporarily busy (${lastError}). Please tap retry.`);
}

async function acceptLlama32VisionLicense(cfAccountId: string, cfToken: string): Promise<boolean> {
  if (llama32LicenseAgreed) return true;
  try {
    const agreeUrl = `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/ai/run/@cf/meta/llama-3.2-11b-vision-instruct`;
    const res = await fetch(agreeUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfToken}`,
      },
      body: JSON.stringify({ prompt: "agree" }),
    });
    if (res.ok) {
      llama32LicenseAgreed = true;
      return true;
    }
  } catch {}
  return false;
}

export async function callCloudAiVision(params: {
  system: string;
  prompt: string;
  imageDataUrl: string;
  maxTokens?: number;
}): Promise<{ content: string; model: string }> {
  const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const cfToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!cfAccountId || !cfToken) {
    throw new Error("Cloudflare Workers AI credentials are not configured in Vercel.");
  }

  const url = `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/ai/v1/chat/completions`;
  // 109B MoE Vision -> 24B Dense Vision (no license wall) -> 11B Vision (auto-agree)
  const visionModels = [
    "@cf/meta/llama-4-scout-17b-16e-instruct",
    "@cf/mistralai/mistral-small-3.1-24b-instruct",
    "@cf/meta/llama-3.2-11b-vision-instruct",
  ];
  const timeouts = [14000, 12000, 10000];
  let lastError = "Vision engine unavailable";

  const enrichedSystem = `${GURUAI_PEDAGOGY_CORE}\n\n${params.system}`;

  const runVisionRequest = async (model: string, timeoutMs: number) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfToken}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: enrichedSystem },
            {
              role: "user",
              content: [
                { type: "text", text: params.prompt },
                { type: "image_url", image_url: { url: params.imageDataUrl } },
              ],
            },
          ],
          temperature: 0.2,
          max_tokens: params.maxTokens ?? 760,
          stream: false,
        }),
      });
      clearTimeout(timer);
      return res;
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
  };

  for (let i = 0; i < visionModels.length; i++) {
    const model = visionModels[i];
    const timeoutMs = timeouts[i] ?? 11000;

    try {
      let res = await runVisionRequest(model, timeoutMs);

      // Automatically accept Meta Llama 3.2 license once if Cloudflare returns 403 Model Agreement
      if (res.status === 403 && model.includes("llama-3.2-11b-vision")) {
        const bodyTxt = await res.text().catch(() => "");
        if (bodyTxt.toLowerCase().includes("agreement")) {
          const accepted = await acceptLlama32VisionLicense(cfAccountId, cfToken);
          if (accepted) {
            res = await runVisionRequest(model, timeoutMs);
          } else {
            lastError = `HTTP 403 license agreement pending on ${model}`;
            continue;
          }
        } else {
          lastError = `HTTP 403 ${bodyTxt.slice(0, 80)}`;
          continue;
        }
      }

      if (res.ok) {
        const data = await res.json();
        const content =
          data?.choices?.[0]?.message?.content || data?.result?.response || "";
        if (typeof content === "string" && content.trim()) {
          return { content: content.trim(), model };
        }
        lastError = `empty vision response from ${model}`;
      } else {
        const txt = await res.text().catch(() => "");
        lastError = `HTTP ${res.status} (${model.split("/").pop()}) ${txt.slice(0, 60)}`;
      }
    } catch (err: any) {
      lastError =
        err?.name === "AbortError"
          ? `timeout (${timeoutMs}ms on ${model.split("/").pop()})`
          : err?.message || "network error";
    }
  }

  throw new Error(`GuruLens vision busy (${lastError}). Please tap retry.`);
}
