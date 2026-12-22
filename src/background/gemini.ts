import {
  DAILY_LIMIT,
  getStorage,
  getTodayDate,
  setStorage,
  type Level,
  type Mode,
} from "../lib/storage";

// Current stable Flash-Lite model with a free tier in Google's Gemini API docs.
export const GEMINI_MODEL = "gemini-3.5-flash-lite";
const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const RETRY_DELAY_MS = 1000;

export type TestKeyStatus = "ok" | "wrongKey" | "rateLimited" | "network";

export type PromptHint = {
  label: string;
  hint: string;
  why: string;
  insert: string;
};

export type PromptAnalysis = {
  verdict: "good" | "needs_work";
  hints: PromptHint[];
};

export type AnalyzePromptInput = {
  draft: string;
  level: Level | null;
  mode: Mode;
  site?: string;
};

export type AnalyzePromptError =
  | "wrongKey"
  | "rateLimited"
  | "network"
  | "limitReached"
  | "invalidResponse";

export type AnalyzePromptResult =
  | {
      ok: true;
      result: PromptAnalysis;
      usage: { date: string; count: number; limit: number };
    }
  | {
      ok: false;
      error: AnalyzePromptError;
      usage?: { date: string; count: number; limit: number };
    };

const ANALYSIS_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    verdict: {
      type: "string",
      enum: ["good", "needs_work"],
    },
    hints: {
      type: "array",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          hint: { type: "string" },
          why: { type: "string" },
          insert: { type: "string" },
        },
        required: ["label", "hint", "why", "insert"],
      },
    },
  },
  required: ["verdict", "hints"],
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRateLimitRetry(
  url: string,
  init: RequestInit,
): Promise<{ response: Response } | { error: "network" | "rateLimited" }> {
  try {
    let response = await fetch(url, init);
    if (response.status === 429) {
      await sleep(RETRY_DELAY_MS);
      response = await fetch(url, init);
      if (response.status === 429) {
        return { error: "rateLimited" };
      }
    }
    return { response };
  } catch {
    return { error: "network" };
  }
}

function isWrongKeyStatus(status: number): boolean {
  return status === 400 || status === 401 || status === 403;
}

function buildSystemPrompt(mode: Mode, level: Level | null): string {
  const promptMode = mode === "rewrite" ? "do_it_for_me" : "coach";
  const promptLevel =
    level === "getting-there" ? "getting_there" : level === "confident" ? "confident" : "new";

  return [
    "You are a prompt-writing coach. The user is drafting a prompt for an AI chatbot. Do NOT rewrite the prompt. Find what is missing and give short hints so the user learns to do it themselves.",
    `Mode: ${promptMode}`,
    `User level: ${promptLevel}`,
    "- new: up to 3 hints, each with a short example",
    "- getting_there: up to 2 hints, no examples",
    "- confident: at most 1 hint, only if something important is missing; otherwise return no hints",
    "Check for: the goal, the audience, the format, the length, the tone and any constraints. For design tasks also check layout, colors, style and aspect ratio.",
    'In coach mode, each hint is a question or a labeled blank for the user to fill in (for example "Audience: ___"). In do_it_for_me mode, each hint also includes suggested text to add.',
    "Give each hint a one-line reason.",
    'Reply only in JSON: {"verdict":"good" or "needs_work","hints":[{"label":"...","hint":"...","why":"...","insert":"..."}]}',
  ].join("\n");
}

function extractTextFromGenerateContent(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const candidates = (data as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return null;

  const first = candidates[0] as { content?: { parts?: unknown } } | undefined;
  const parts = first?.content?.parts;
  if (!Array.isArray(parts)) return null;

  const textParts: string[] = [];
  for (const part of parts) {
    if (!part || typeof part !== "object") continue;
    const typed = part as { text?: unknown; thought?: unknown };
    if (typed.thought === true) continue;
    if (typeof typed.text === "string") {
      textParts.push(typed.text);
    }
  }

  return textParts.length > 0 ? textParts.join("") : null;
}

function validateAnalysisJson(rawText: string, level: Level | null): PromptAnalysis | null {
  const trimmed = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "");

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const obj = parsed as { verdict?: unknown; hints?: unknown };
  if (obj.verdict !== "good" && obj.verdict !== "needs_work") return null;
  if (!Array.isArray(obj.hints)) return null;

  const maxHints = level === "confident" ? 1 : level === "getting-there" ? 2 : 3;
  const hints: PromptHint[] = [];

  for (const item of obj.hints) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const h = item as { label?: unknown; hint?: unknown; why?: unknown; insert?: unknown };
    if (
      typeof h.label !== "string" ||
      typeof h.hint !== "string" ||
      typeof h.why !== "string" ||
      (h.insert !== undefined && typeof h.insert !== "string")
    ) {
      return null;
    }
    hints.push({
      label: h.label,
      hint: h.hint,
      why: h.why,
      insert: h.insert ?? "",
    });
  }

  return {
    verdict: obj.verdict,
    hints: hints.slice(0, maxHints),
  };
}

// Verifies an API key using a minimal models.list request (never logs the key).
export async function testKey(key: string): Promise<TestKeyStatus> {
  const trimmed = key.trim();
  if (!trimmed) return "wrongKey";

  const attempt = await fetchWithRateLimitRetry(`${GEMINI_API_BASE}/models?pageSize=1`, {
    method: "GET",
    headers: {
      "x-goog-api-key": trimmed,
    },
  });

  if ("error" in attempt) return attempt.error;
  if (attempt.response.ok) return "ok";
  if (isWrongKeyStatus(attempt.response.status)) return "wrongKey";
  return "network";
}

// Analyzes a prompt draft using the stored API key (never logs the key or draft).
export async function analyzePrompt(input: AnalyzePromptInput): Promise<AnalyzePromptResult> {
  try {
    const today = getTodayDate();
    const { apiKey, usage } = await getStorage(["apiKey", "usage"]);
    const trimmedKey = apiKey.trim();

    if (!trimmedKey) {
      return { ok: false, error: "wrongKey" };
    }

    const currentCount = usage.date === today ? usage.count : 0;
    if (usage.date !== today) {
      await setStorage({ usage: { date: today, count: 0 } });
    }

    if (currentCount >= DAILY_LIMIT) {
      return {
        ok: false,
        error: "limitReached",
        usage: { date: today, count: currentCount, limit: DAILY_LIMIT },
      };
    }

    const userText = input.site
      ? `Site: ${input.site}\n\nUser draft:\n${input.draft}`
      : `User draft:\n${input.draft}`;

    const attempt = await fetchWithRateLimitRetry(
      `${GEMINI_API_BASE}/models/${GEMINI_MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": trimmedKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: buildSystemPrompt(input.mode, input.level) }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: userText }],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            responseJsonSchema: ANALYSIS_RESPONSE_SCHEMA,
          },
        }),
      },
    );

    if ("error" in attempt) {
      return { ok: false, error: attempt.error };
    }

    const { response } = attempt;
    if (!response.ok) {
      if (isWrongKeyStatus(response.status)) {
        return { ok: false, error: "wrongKey" };
      }
      return { ok: false, error: "network" };
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      return { ok: false, error: "invalidResponse" };
    }

    const responseText = extractTextFromGenerateContent(payload);
    if (!responseText) {
      return { ok: false, error: "invalidResponse" };
    }

    const analysis = validateAnalysisJson(responseText, input.level);
    if (!analysis) {
      return { ok: false, error: "invalidResponse" };
    }

    const nextCount = currentCount + 1;
    await setStorage({ usage: { date: today, count: nextCount } });

    return {
      ok: true,
      result: analysis,
      usage: { date: today, count: nextCount, limit: DAILY_LIMIT },
    };
  } catch {
    return { ok: false, error: "network" };
  }
}
