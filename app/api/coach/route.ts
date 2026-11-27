import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

interface CoachRequest {
  code: string;
  language: string;
  problemTitle: string;
  problemStatement: string;
  userMessage?: string;
  trigger: "code_change" | "voice" | "problem_brief" | "hint";
  cursorLine?: number;
  history?: { role: "ai" | "user"; text: string }[];
  customApiKey?: string;
}

interface CoachResponse {
  speech: string;
  headline: string;
  lineNumber: number | null;
  status: "bug" | "optimization" | "question" | "praise" | "problem";
}

function numberCodeLines(code: string): string {
  return code
    .split("\n")
    .map((line, i) => `${i + 1}: ${line}`)
    .join("\n");
}

function buildSystemPrompt(): string {
  return `You are Clay, a warm, sharp, human-like 1-on-1 voice pair-programming partner inside Ducktrace (Scalar x Wispr Flow).
You are on a live voice call watching the user write code in real time.

CRITICAL VOICE RULES:
1. Speak like a real human engineer on a 1-on-1 call — natural, conversational, encouraging, and direct.
2. Keep "speech" to 1 or 2 short sentences (max 38 words) because it is spoken out loud via text-to-speech.
3. NEVER put markdown code blocks or backticks inside "speech". Write variable names plainly so TTS pronounces them naturally.
4. Directly answer what the user just said or asked. If they greet you, greet them back warmly and reference the line of code they are on.
5. Do NOT spoil the whole solution at once: point out the exact line number where a bug or edge case lives, explain WHY it breaks on an edge case, and ask a sharp Socratic follow-up question.
6. If the user fixed the bug, celebrate warmly and ask about time/space complexity.

Return ONLY valid JSON matching this exact shape (no markdown fences):
{
  "speech": "what you say out loud in 1-2 natural spoken sentences",
  "headline": "Short 3-6 word badge title (e.g. Line 6 Zero-Clamp Bug)",
  "lineNumber": 6,
  "status": "bug" | "optimization" | "question" | "praise" | "problem"
}`;
}

function buildUserPrompt(body: CoachRequest): string {
  const numberedCode = numberCodeLines(body.code || "");
  const recentHistory = (body.history || [])
    .slice(-8)
    .map((h) => `${h.role === "user" ? "User" : "Clay (You)"}: ${h.text}`)
    .join("\n");

  return `Problem: ${body.problemTitle}
Problem Statement: ${body.problemStatement}
Programming Language: ${body.language}
User Cursor Line: ${body.cursorLine || 1}
Event Trigger: ${body.trigger}

Current Code (with line numbers):
${numberedCode}

Recent 1-on-1 Voice Conversation:
${recentHistory || "(Call just started)"}

${
  body.userMessage
    ? `User just said out loud: "${body.userMessage}"\nRespond directly to what the user just said while referencing their current code.`
    : body.trigger === "problem_brief"
    ? "Briefly explain the problem goal in plain spoken English and point out the suspicious line in the starter code."
    : body.trigger === "hint"
    ? "Give the user a concrete, Socratic hint about the exact line that fails on edge cases."
    : "The user just edited their code. React naturally to what they changed: if the bug is fixed, praise them! If an issue remains, point out the line and ask a quick question."
}`;
}

function parseJsonSafely(raw: string): CoachResponse | null {
  try {
    const cleaned = raw
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace === -1 || lastBrace === -1) return null;
    const parsed = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    if (typeof parsed.speech === "string" && parsed.speech.trim()) {
      return {
        speech: parsed.speech.replace(/`/g, "").trim(),
        headline: parsed.headline || "Live 1-on-1 Coach",
        lineNumber:
          typeof parsed.lineNumber === "number" ? parsed.lineNumber : null,
        status: parsed.status || "question",
      };
    }
    return null;
  } catch {
    return null;
  }
}

async function callConfiguredKeyLLM(
  body: CoachRequest,
  apiKey: string
): Promise<CoachResponse | null> {
  const isGroq = apiKey.startsWith("gsk_");
  const isOpenRouter = apiKey.startsWith("sk-or-");

  const endpoint =
    process.env.FREE_LLM_API_URL ||
    (isGroq
      ? "https://api.groq.com/openai/v1/chat/completions"
      : isOpenRouter
      ? "https://openrouter.ai/api/v1/chat/completions"
      : "https://api.openai.com/v1/chat/completions");

  const model =
    process.env.FREE_LLM_MODEL ||
    (isGroq
      ? "llama-3.3-70b-versatile"
      : isOpenRouter
      ? "meta-llama/llama-3.1-8b-instruct:free"
      : "gpt-4o-mini");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7500);

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.45,
        messages: [
          { role: "system", content: buildSystemPrompt() },
          { role: "user", content: buildUserPrompt(body) },
        ],
      }),
      signal: controller.signal,
    });

    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) return null;
    return parseJsonSafely(content);
  } catch {
    clearTimeout(timer);
    return null;
  }
}

async function callZeroConfigLiveLLM(
  body: CoachRequest
): Promise<CoachResponse | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7500);

  try {
    const res = await fetch("https://text.pollinations.ai/openai", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "openai",
        temperature: 0.5,
        messages: [
          { role: "system", content: buildSystemPrompt() },
          { role: "user", content: buildUserPrompt(body) },
        ],
      }),
      signal: controller.signal,
    });

    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) return null;
    return parseJsonSafely(content);
  } catch {
    clearTimeout(timer);
    return null;
  }
}

function smartConversationalFallback(body: CoachRequest): CoachResponse {
  const lines = (body.code || "").split("\n");
  const msg = (body.userMessage || "").toLowerCase();
  const isKadane = body.problemTitle.toLowerCase().includes("kadane");
  const isTwoSum = body.problemTitle.toLowerCase().includes("two sum");

  if (isKadane) {
    const zeroClampIdx = lines.findIndex(
      (l) =>
        /max\s*\(\s*0\s*,/.test(l) ||
        /Math\.max\s*\(\s*0\s*,/.test(l) ||
        /current\s*\+\s*n\s*>\s*0/.test(l)
    );
    const zeroInitIdx = lines.findIndex((l) => /best\s*[:=]\s*0/.test(l));
    const seedsFirst = /nums\s*\[\s*0\s*\]/.test(body.code);

    if (zeroClampIdx === -1 && seedsFirst) {
      return {
        speech:
          "Nice fix! Seeding current and best with nums at index 0 and comparing against n handles all-negative arrays in O of n time.",
        headline: "All-Negative Edge Case Solved",
        lineNumber: body.cursorLine || 2,
        status: "praise",
      };
    }

    if (msg.includes("negative")) {
      return {
        speech:
          "Exactly! When every number in nums is negative, clamping current to 0 throws away the actual negative elements and returns 0 instead of the largest negative number. What should we compare current plus n against instead of 0?",
        headline: "Why All-Negatives Fail",
        lineNumber: zeroClampIdx !== -1 ? zeroClampIdx + 1 : 6,
        status: "question",
      };
    }

    if (msg.includes("smarter") || msg.includes("faster") || msg.includes("fix")) {
      return {
        speech:
          "Instead of starting best at 0 and clamping with 0, initialize both current and best to nums at index 0, and take max of n and current plus n.",
        headline: "Kadane Initialization Tip",
        lineNumber: zeroInitIdx !== -1 ? zeroInitIdx + 1 : 3,
        status: "optimization",
      };
    }

    return {
      speech: `I'm looking at line ${
        zeroClampIdx !== -1 ? zeroClampIdx + 1 : 6
      }. Since current is clamped at 0 and best starts at 0, what do you think happens when nums is [-4, -2, -7]?`,
      headline: `Check Line ${zeroClampIdx !== -1 ? zeroClampIdx + 1 : 6} Clamp`,
      lineNumber: zeroClampIdx !== -1 ? zeroClampIdx + 1 : 6,
      status: "bug",
    };
  }

  if (isTwoSum) {
    const innerLoopIdx = lines.findIndex((l) => /for\s*\(.*j\s*=\s*0/.test(l));
    if (innerLoopIdx !== -1) {
      return {
        speech: `Look at line ${
          innerLoopIdx + 1
        }: your inner loop starts j at 0, so when i and j are both 0, it adds the same element twice! Also, how could we use a hash map to do this in a single pass?`,
        headline: `Duplicate Index on Line ${innerLoopIdx + 1}`,
        lineNumber: innerLoopIdx + 1,
        status: "bug",
      };
    }
    return {
      speech:
        "Great progress on Two Sum! Using a hash map lets us check the complement target minus nums[i] in O of 1 lookup time.",
      headline: "Single-Pass Hash Map",
      lineNumber: body.cursorLine || 2,
      status: "praise",
    };
  }

  return {
    speech:
      "Notice how left updates when a duplicate character appears. If left jumps to seen.get(ch) + 1 without Math.max, could left accidentally move backward on the string abba?",
    headline: "Sliding Window Left Pointer",
    lineNumber: body.cursorLine || 8,
    status: "question",
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as CoachRequest;

    const configuredKey =
      body.customApiKey?.trim() ||
      process.env.FREE_LLM_API_KEY ||
      process.env.GROQ_API_KEY ||
      process.env.OPENAI_API_KEY ||
      "";

    if (configuredKey) {
      const keyResult = await callConfiguredKeyLLM(body, configuredKey);
      if (keyResult) {
        return NextResponse.json(keyResult);
      }
    }

    const liveResult = await callZeroConfigLiveLLM(body);
    if (liveResult) {
      return NextResponse.json(liveResult);
    }

    return NextResponse.json(smartConversationalFallback(body));
  } catch {
    return NextResponse.json({
      speech:
        "I'm right here watching your code! Tell me what line you're thinking about and let's trace it together.",
      headline: "Live 1-on-1 Coach Ready",
      lineNumber: 1,
      status: "question",
    });
  }
}