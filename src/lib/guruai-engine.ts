import { prisma } from "@/lib/prisma";

export const GURUAI_PEDAGOGY_CORE = [
  "ACADEMIC EXCELLENCE PROTOCOL (GuruCool Cloud Brain):",
  "1. Verify every calculation, algebraic sign, chemical balance, and SI unit silently before writing the final answer.",
  "2. Never pad with generic textbook filler. Teach like an elite Indian IIT/AIIMS/University mentor: core intuition first, crisp logical steps, exact exam keywords, and the #1 mistake to avoid.",
  "3. Support English and Hinglish naturally. Use clean Unicode math symbols (Δ, θ, √, ², ³, π, →, ≤, ≥, ≈) instead of raw LaTeX backslashes inside JSON.",
].join("\n");

// Active Cloudflare Workers AI high-intelligence ladders (post Nov-2026 catalog refresh)
export const CLOUD_REASONING_LADDER = [
  "@cf/meta/llama-4-scout-17b-16e-instruct",     // 109B total / 17B active MoE (131K ctx)
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast",    // 70B FP8-Fast (native JSON mode)
  "@cf/google/gemma-4-26b-a4b-it",               // 26B total / 4B active MoE (256K ctx)
  "@cf/mistralai/mistral-small-3.1-24b-instruct", // 24B dense fallback
] as const;

export const CLOUD_FAST_JSON_LADDER = [
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  "@cf/meta/llama-4-scout-17b-16e-instruct",
  "@cf/google/gemma-4-26b-a4b-it",
  "@cf/mistralai/mistral-small-3.1-24b-instruct",
] as const;

let llama32LicenseAgreed = false;

export async function enforceAiRateLimit(
  key: string,
  maxRequests = 25,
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

function getCloudflareConfig() {
  const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const cfToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!cfAccountId || !cfToken) {
    throw new Error("Cloudflare Workers AI credentials are not configured in Vercel.");
  }
  return {
    cfAccountId,
    cfToken,
    url: `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/ai/v1/chat/completions`,
  };
}

export async function callCloudAiText(params: {
  system: string;
  user: string;
  maxTokens?: number;
  temperature?: number;
  task?: "JSON" | "TUTOR" | "REASONING";
  jsonMode?: boolean;
  models?: string[];
}): Promise<{ content: string; model: string }> {
  const { cfToken, url } = getCloudflareConfig();

  const modelLadder: readonly string[] =
    params.models ||
    (params.task === "JSON" ? CLOUD_FAST_JSON_LADDER : CLOUD_REASONING_LADDER);

  const timeouts = [12000, 10500, 9500, 8500];
  let lastError = "AI engine unavailable";

  const enrichedSystem = `${GURUAI_PEDAGOGY_CORE}\n\n${params.system}`;

  for (let i = 0; i < modelLadder.length; i++) {
    const model = modelLadder[i];
    const timeoutMs = timeouts[i] ?? 18000;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const payload: Record<string, any> = {
        model,
        messages: [
          { role: "system", content: enrichedSystem },
          { role: "user", content: params.user },
        ],
        temperature: params.temperature ?? 0.25,
        max_tokens: params.maxTokens ?? 1400,
        stream: false,
      };

      // Enable native Workers AI JSON mode on confirmed supported models
      if (params.jsonMode && model.includes("llama-3.3-70b")) {
        payload.response_format = { type: "json_object" };
      }

      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfToken}`,
        },
        signal: controller.signal,
        body: JSON.stringify(payload),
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
        lastError = `HTTP ${res.status} (${model.split("/").pop()} ${errBody.slice(0, 70)})`;
      }
    } catch (err: any) {
      clearTimeout(timer);
      lastError =
        err?.name === "AbortError"
          ? `timeout (${timeoutMs}ms on ${model.split("/").pop()})`
          : err?.message || "network error";
    }
  }

  throw new Error(`GuruAI Cloud temporarily busy (${lastError}). Please tap retry.`);
}

/**
 * Self-healing structured JSON helper:
 * Tries 109B MoE -> 70B FP8-Fast (native json_object) -> 26B Gemma 4 MoE -> 24B Mistral.
 * Automatically falls through to the next model if JSON parsing or validation fails.
 */
export async function callCloudAiJson<T>(params: {
  system: string;
  user: string;
  maxTokens?: number;
  temperature?: number;
  task?: "JSON" | "TUTOR" | "REASONING";
  validate?: (data: T) => boolean;
}): Promise<{ data: T; model: string }> {
  const { cfToken, url } = getCloudflareConfig();
  const modelLadder: readonly string[] =
    params.task === "JSON" ? CLOUD_FAST_JSON_LADDER : CLOUD_REASONING_LADDER;

  const timeouts = [24000, 21000, 18000, 16000];
  let lastError = "Could not parse structured AI output";
  const enrichedSystem = `${GURUAI_PEDAGOGY_CORE}\n\n${params.system}\n\nSTRICT OUTPUT RULE: Return ONLY raw, valid JSON. Do not include markdown fences, preamble, or commentary.`;

  for (let i = 0; i < modelLadder.length; i++) {
    const model = modelLadder[i];
    const timeoutMs = timeouts[i] ?? 9500;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const payload: Record<string, any> = {
        model,
        messages: [
          { role: "system", content: enrichedSystem },
          { role: "user", content: params.user },
        ],
        temperature: params.temperature ?? 0.22,
        max_tokens: params.maxTokens ?? 1500,
        stream: false,
      };

      if (model.includes("llama-3.3-70b")) {
        payload.response_format = { type: "json_object" };
      }

      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfToken}`,
        },
        signal: controller.signal,
        body: JSON.stringify(payload),
      });
      clearTimeout(timer);

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        lastError = `HTTP ${res.status} (${model.split("/").pop()} ${errBody.slice(0, 60)})`;
        continue;
      }

      const body = await res.json();
      const rawContent =
        body?.choices?.[0]?.message?.content || body?.result?.response || "";
      if (typeof rawContent !== "string" || !rawContent.trim()) {
        lastError = `empty response from ${model.split("/").pop()}`;
        continue;
      }

      const parsed = extractJsonFromModel<T>(rawContent);
      if (parsed && (!params.validate || params.validate(parsed))) {
        return { data: parsed, model };
      }
      lastError = `invalid JSON shape from ${model.split("/").pop()}`;
    } catch (err: any) {
      clearTimeout(timer);
      lastError =
        err?.name === "AbortError"
          ? `timeout (${timeoutMs}ms on ${model.split("/").pop()})`
          : err?.message || "network error";
    }
  }

  console.error("[GuruAI Structured Generation]", lastError);
  throw new Error("GuruAI took a moment longer than usual. Tap retry to generate your plan.");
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
  const { cfAccountId, cfToken, url } = getCloudflareConfig();

  // 109B MoE Vision (fast 11s cap) -> 24B Mistral Vision (reliable 6-8s) -> 11B Llama 3.2 Vision
  const visionModels = [
    "@cf/meta/llama-4-scout-17b-16e-instruct",
    "@cf/mistralai/mistral-small-3.1-24b-instruct",
    "@cf/meta/llama-3.2-11b-vision-instruct",
  ];
  const timeouts = [11000, 11000, 10000];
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
          max_tokens: params.maxTokens ?? 820,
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
    const timeoutMs = timeouts[i] ?? 10500;

    try {
      let res = await runVisionRequest(model, timeoutMs);

      if (res.status === 403 && model.includes("llama-3.2-11b-vision")) {
        const bodyTxt = await res.text().catch(() => "");
        if (bodyTxt.toLowerCase().includes("agreement")) {
          const accepted = await acceptLlama32VisionLicense(cfAccountId, cfToken);
          if (accepted) {
            res = await runVisionRequest(model, timeoutMs);
          } else {
            lastError = `HTTP 403 license pending on ${model}`;
            continue;
          }
        } else {
          lastError = `HTTP 403 ${bodyTxt.slice(0, 70)}`;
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
        lastError = `empty vision response from ${model.split("/").pop()}`;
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
