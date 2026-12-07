import { prisma } from "@/lib/prisma";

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

export function extractJsonFromModel<T>(raw: string): T | null {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const startObj = cleaned.indexOf("{");
    const endObj = cleaned.lastIndexOf("}");
    if (startObj !== -1 && endObj > startObj) {
      try {
        return JSON.parse(cleaned.slice(startObj, endObj + 1)) as T;
      } catch {}
    }
    const startArr = cleaned.indexOf("[");
    const endArr = cleaned.lastIndexOf("]");
    if (startArr !== -1 && endArr > startArr) {
      try {
        return JSON.parse(cleaned.slice(startArr, endArr + 1)) as T;
      } catch {}
    }
  }
  return null;
}

export async function callCloudAiText(params: {
  system: string;
  user: string;
  maxTokens?: number;
  temperature?: number;
  models?: string[];
}): Promise<{ content: string; model: string }> {
  const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const cfToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!cfAccountId || !cfToken) {
    throw new Error("Cloudflare Workers AI credentials are not configured.");
  }

  const url = `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/ai/v1/chat/completions`;
  const modelLadder = params.models || [
    process.env.CLOUDFLARE_AI_MODEL?.trim() || "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
    "@cf/meta/llama-4-scout-17b-16e-instruct",
    "@cf/meta/llama-3.1-8b-instruct-fast",
  ];

  let lastError = "AI engine unavailable";

  for (const model of modelLadder) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 22000);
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
            { role: "system", content: params.system },
            { role: "user", content: params.user },
          ],
          temperature: params.temperature ?? 0.25,
          max_tokens: params.maxTokens ?? 1400,
          stream: false,
        }),
      });
      clearTimeout(timer);

      if (res.ok) {
        const data = await res.json();
        const content =
          data?.choices?.[0]?.message?.content || data?.result?.response || "";
        if (typeof content === "string" && content.trim()) {
          return { content: content.trim(), model };
        }
      } else {
        lastError = `HTTP ${res.status}`;
      }
    } catch (err: any) {
      clearTimeout(timer);
      lastError = err?.message || "timeout";
    }
  }

  throw new Error(`GuruAI Cloud temporarily busy (${lastError}). Please retry.`);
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
    throw new Error("Cloudflare Workers AI credentials are not configured.");
  }

  const url = `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/ai/v1/chat/completions`;
  const visionModels = [
    "@cf/meta/llama-4-scout-17b-16e-instruct",
    "@cf/meta/llama-3.2-11b-vision-instruct",
  ];

  let lastError = "Vision engine unavailable";

  for (const model of visionModels) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 28000);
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
            { role: "system", content: params.system },
            {
              role: "user",
              content: [
                { type: "text", text: params.prompt },
                { type: "image_url", image_url: { url: params.imageDataUrl } },
              ],
            },
          ],
          temperature: 0.2,
          max_tokens: params.maxTokens ?? 1100,
          stream: false,
        }),
      });
      clearTimeout(timer);

      if (res.ok) {
        const data = await res.json();
        const content =
          data?.choices?.[0]?.message?.content || data?.result?.response || "";
        if (typeof content === "string" && content.trim()) {
          return { content: content.trim(), model };
        }
      } else {
        const txt = await res.text().catch(() => "");
        lastError = `HTTP ${res.status} ${txt.slice(0, 100)}`;
      }
    } catch (err: any) {
      clearTimeout(timer);
      lastError = err?.message || "timeout";
    }
  }

  throw new Error(`GuruLens vision temporarily busy (${lastError}). Please retry.`);
}
