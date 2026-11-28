import { NextResponse } from "next/server";

export const runtime = "nodejs";

type HistoryTurn = {
  role: "user" | "assistant";
  content: string;
};

interface CoachRequestBody {
  message?: string;
  code?: string;
  language?: string;
  cursorLine?: number;
  problemTitle?: string;
  problemPrompt?: string;
  model?: string;
  lastOutput?: string;
  history?: unknown;
}

function offlineReply(message: string, title: string, code: string): string {
  const wantsToStart = /\b(start|begin|help)\b/i.test(message);
  const isSubarray = /subarray|kadane/i.test(title);
  const hasZeroClamp = /(?:Math\.)?max\s*\(\s*0\s*,/i.test(code);

  if (wantsToStart && isSubarray && hasZeroClamp) {
    return "Absolutely—let’s start with the all-negative case, [-4, -2, -7]. The zero-clamp discards each negative running sum, but the correct answer for a non-empty subarray is -2. After reading -4, what should the running sum be?";
  }

  return "I couldn’t reach the configured model, so this is offline guidance rather than a live model reply. Check the model connection and try again.";
}

export async function POST(req: Request) {
  const startedAt = Date.now();

  let body: CoachRequestBody;
  try {
    body = (await req.json()) as CoachRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const message =
    typeof body.message === "string" ? body.message.trim().slice(0, 3000) : "";

  if (!message) {
    return NextResponse.json({ error: "A message is required" }, { status: 400 });
  }

  const code = typeof body.code === "string" ? body.code.slice(0, 12000) : "";
  const language =
    typeof body.language === "string" ? body.language : "javascript";
  const title =
    typeof body.problemTitle === "string" ? body.problemTitle : "Coding problem";
  const prompt =
    typeof body.problemPrompt === "string"
      ? body.problemPrompt.slice(0, 3000)
      : "";
  const lastOutput =
    typeof body.lastOutput === "string" ? body.lastOutput.slice(0, 2500) : "";
  const cursorLine = Math.max(1, Math.floor(Number(body.cursorLine) || 1));
  const lineText = (code.split("\n")[cursorLine - 1] || "").trim();

  const rawHistory = Array.isArray(body.history) ? body.history : [];
  const history: HistoryTurn[] = rawHistory.slice(-8).flatMap((item: unknown) => {
    if (!item || typeof item !== "object") return [];

    const turn = item as Record<string, unknown>;
    if (turn.role !== "user" && turn.role !== "assistant") return [];
    if (typeof turn.content !== "string") return [];

    return [{ role: turn.role, content: turn.content.slice(0, 1200) }];
  });

  const systemPrompt = `You are DuckTrace, a natural, thoughtful pair-programming partner.

Conversation rules:
- Respond to what the user actually said before teaching.
- If they say “help,” “start,” or “just start,” take initiative and give one useful next step. Do not ask them to restate their request.
- Use the conversation history and build on it. Do not repeat your previous response or opening.
- Explain one idea clearly in plain language.
- Ask at most one focused question, and only when it helps. Do not force a question onto every reply.
- Mention a line number only when it is relevant to the current code. Do not claim you detected an AST or are watching a line if you did not.
- Do not claim code was compiled or executed unless the supplied output supports that claim.
- Keep replies conversational and concise, usually 2–4 sentences.

Current problem: ${title}
Problem statement: ${prompt}
Language: ${language}
Cursor: Ln ${cursorLine}: ${lineText || "(no text on this line)"}
Output shown by the app: ${lastOutput || "No output supplied"}
Current code:
${code}`;

  const configuredBaseUrl = process.env.LLM_BASE_URL?.replace(/\/+$/, "");
  const apiKey = process.env.LLM_API_KEY;
  const model =
    typeof body.model === "string" && body.model.trim()
      ? body.model.trim().slice(0, 100)
      : process.env.LLM_MODEL || "auto:fast";

  const useOfflineReply = () =>
    NextResponse.json({
      reply: offlineReply(message, title, code),
      source: "offline-guidance",
      model: null,
      fallback: true,
      latencyMs: Date.now() - startedAt,
    });

  if (!configuredBaseUrl) {
    return useOfflineReply();
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(
      `${configuredBaseUrl}/chat/completions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            ...history,
            { role: "user", content: message },
          ],
          temperature: 0.6,
          max_tokens: 200,
        }),
        signal: controller.signal,
      }
    );

    if (!response.ok) {
      throw new Error(`Model request failed with status ${response.status}`);
    }

    const data = await response.json();
    const reply = data?.choices?.[0]?.message?.content;

    if (typeof reply !== "string" || !reply.trim()) {
      throw new Error("Model returned an empty reply");
    }

    return NextResponse.json({
      reply: reply.trim(),
      source: "configured-model",
      model: typeof data.model === "string" ? data.model : model,
      fallback: false,
      latencyMs: Date.now() - startedAt,
    });
  } catch (error) {
    console.error("[coach] Configured model request failed:", error);
    return useOfflineReply();
  } finally {
    clearTimeout(timeout);
  }
}