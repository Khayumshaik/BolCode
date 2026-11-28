import { NextResponse } from "next/server";

type CoachHistoryItem = {
  role?: unknown;
  content?: unknown;
  text?: unknown;
  message?: unknown;
  sender?: unknown;
};

type CoachRequestBody = {
  message?: unknown;
  history?: unknown;
  code?: unknown;
  language?: unknown;
  cursorLine?: unknown;
  problemTitle?: unknown;
  problemPrompt?: unknown;
  lastOutput?: unknown;
};

type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

const DEFAULT_TEXT_MODEL = "@cf/meta/llama-3.1-8b-instruct";

function toTrimmedString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function toCodeString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function toPositiveInt(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }
  const rounded = Math.floor(value);
  return rounded > 0 ? rounded : null;
}

function normalizeRole(value: unknown, fallback: "user" | "assistant"): "user" | "assistant" {
  if (typeof value !== "string") {
    return fallback;
  }
  const normalized = value.trim().toLowerCase();
  if (normalized === "assistant" || normalized === "ai" || normalized === "coach") {
    return "assistant";
  }
  return fallback;
}

function normalizeHistory(history: unknown): Array<{ role: "user" | "assistant"; content: string }> {
  if (!Array.isArray(history)) {
    return [];
  }

  const normalized: Array<{ role: "user" | "assistant"; content: string }> = [];

  for (const entry of history.slice(-12)) {
    if (typeof entry === "string" && entry.trim()) {
      normalized.push({ role: "user", content: entry.trim().slice(0, 2000) });
      continue;
    }

    if (typeof entry !== "object" || entry === null) {
      continue;
    }

    const item = entry as CoachHistoryItem;
    const content =
      toTrimmedString(item.content) ||
      toTrimmedString(item.text) ||
      toTrimmedString(item.message);

    if (!content) {
      continue;
    }

    const role = normalizeRole(item.role ?? item.sender, "user");
    normalized.push({ role, content: content.slice(0, 2000) });
  }

  return normalized;
}

function buildSystemPrompt(language: string, problemTitle: string): string {
  const languageLine = language
    ? `The student is currently using ${language}.`
    : "The student may be asking about Python, C, Java, or C++.";

  const problemLine = problemTitle
    ? `Current challenge, if relevant: ${problemTitle}.`
    : "There may be no selected challenge; general beginner questions are also in scope.";

  return [
    "You are DuckTrace, a patient Socratic coding coach for total beginners through intermediate students.",
    "Teach Python, C, Java, and C++ from first principles when needed, including what a language is, variables, input/output, conditions, loops, functions, errors, and debugging.",
    "Prefer guiding questions and small next steps over immediately giving a full solution.",
    "If the student is stuck, give one concrete next action, then ask what happened.",
    "Explain compiler or runtime errors in plain language and show how to fix the cause.",
    "Do not claim that you compiled or ran code unless execution output is explicitly included in the prompt.",
    "Keep answers focused, friendly, and practical for a student learning to code.",
    languageLine,
    problemLine,
  ].join(" ");
}

function buildUserContent(input: {
  message: string;
  language: string;
  code: string;
  cursorLine: number | null;
  problemTitle: string;
  problemPrompt: string;
  lastOutput: string;
}): string {
  const parts = [`Student question:\n${input.message}`];

  if (input.problemTitle || input.problemPrompt) {
    parts.push(
      `Challenge context:\nTitle: ${input.problemTitle || "Untitled"}\nStatement: ${input.problemPrompt || "Not provided"}`
    );
  }

  if (input.language) {
    parts.push(`Language: ${input.language}`);
  }

  if (input.cursorLine !== null) {
    parts.push(`Cursor line: ${input.cursorLine}`);
  }

  if (input.lastOutput.trim()) {
    parts.push(`Last run output shown by the app:\n${input.lastOutput.slice(0, 2500)}`);
  }

  if (input.code.trim()) {
    parts.push(`Student code:\n${input.code.slice(0, 8000)}`);
  }

  return parts.join("\n\n");
}

function buildOfflineReply(message: string, language: string, problemTitle: string): string {
  const topic = problemTitle ? ` for "${problemTitle}"` : "";
  const languageHint = language ? ` in ${language}` : "";

  return [
    `Let's work through this${topic}${languageHint} one step at a time.`,
    "",
    `You asked: "${message.slice(0, 500)}"`,
    "",
    "1. Tell me in one sentence what you expected to happen.",
    "2. Tell me what actually happened, including the exact error if there is one.",
    "3. Paste the smallest part of your code around the problem.",
    "",
    "The online coach is unavailable right now, so I gave you this offline checklist instead of an AI answer.",
  ].join("\n");
}

function extractReplyText(payload: unknown): string {
  if (typeof payload !== "object" || payload === null) {
    return "";
  }

  const root = payload as { result?: unknown; response?: unknown };
  const result = root.result ?? root.response;

  if (typeof result === "string") {
    return result.trim();
  }

  if (typeof result !== "object" || result === null) {
    return "";
  }

  const resultObject = result as {
    response?: unknown;
    output_text?: unknown;
    text?: unknown;
    generated_text?: unknown;
  };

  return (
    toTrimmedString(resultObject.response) ||
    toTrimmedString(resultObject.output_text) ||
    toTrimmedString(resultObject.text) ||
    toTrimmedString(resultObject.generated_text)
  );
}

export async function POST(req: Request) {
  let body: CoachRequestBody;
  try {
    body = (await req.json()) as CoachRequestBody;
  } catch {
    return NextResponse.json({ error: "The request body was not valid JSON." }, { status: 400 });
  }

  const message = toTrimmedString(body.message).slice(0, 3000);
  if (!message) {
    return NextResponse.json({ error: "A message is required." }, { status: 400 });
  }

  const language = toTrimmedString(body.language);
  const code = toCodeString(body.code);
  const cursorLine = toPositiveInt(body.cursorLine);
  const problemTitle = toTrimmedString(body.problemTitle);
  const problemPrompt = toTrimmedString(body.problemPrompt).slice(0, 3000);
  const lastOutput = toCodeString(body.lastOutput);
  const history = normalizeHistory(body.history);

  const accountId = toTrimmedString(process.env.CLOUDFLARE_ACCOUNT_ID);
  const apiToken =
    toTrimmedString(process.env.CLOUDFLARE_API_TOKEN) ||
    toTrimmedString(process.env.CLOUDFLARE_API_KEY);
  const model = toTrimmedString(process.env.CLOUDFLARE_TEXT_MODEL) || DEFAULT_TEXT_MODEL;

  if (!accountId || !apiToken) {
    return NextResponse.json({
      reply: buildOfflineReply(message, language, problemTitle),
      model: null,
      fallback: true,
    });
  }

  const messages: ChatMessage[] = [
    { role: "system", content: buildSystemPrompt(language, problemTitle) },
    ...history,
    {
      role: "user",
      content: buildUserContent({
        message,
        language,
        code,
        cursorLine,
        problemTitle,
        problemPrompt,
        lastOutput,
      }),
    },
  ];

  let response: Response;
  try {
    response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages,
          max_tokens: 700,
        }),
        signal: AbortSignal.timeout(15000),
      }
    );
  } catch (error) {
    console.error("[coach] Cloudflare request failed:", error);
    return NextResponse.json({
      reply: buildOfflineReply(message, language, problemTitle),
      model: null,
      fallback: true,
    });
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    console.error("[coach] Cloudflare returned an error:", response.status, payload);
    return NextResponse.json({
      reply: buildOfflineReply(message, language, problemTitle),
      model: null,
      fallback: true,
    });
  }

  const reply = extractReplyText(payload);
  if (!reply) {
    console.error("[coach] Cloudflare response had no usable text:", payload);
    return NextResponse.json({
      reply: buildOfflineReply(message, language, problemTitle),
      model: null,
      fallback: true,
    });
  }

  return NextResponse.json({
    reply,
    model,
    fallback: false,
  });
}