import dns from "node:dns";
import { NextResponse } from "next/server";

dns.setDefaultResultOrder("ipv4first");

type HistoryItem = {
  role: "user" | "assistant";
  content: string;
};

function instantLocalFallback(
  message: string,
  language: string,
  problemTitle: string,
  cursorLine: number,
): string {
  const q = message.toLowerCase();

  if (q.includes("variable")) {
    if (language === "Python") {
      return "A variable is a labeled box in memory that stores a value you can reuse or change later. In Python, you create one with an equals sign, like score = 10 or name = 'Alex'.";
    }
    if (language === "Java") {
      return "A variable is a named container in memory that holds a specific type of value. In Java, you declare its type first, like int score = 10; or String name = \"Alex\";.";
    }
    return `A variable is a named container in memory that stores a value your program can read or update. In ${language}, you give it a type and a name, like int score = 10;.`;
  }

  if (q.includes("what is python") || q.includes("what's python")) {
    return "Python is a beginner-friendly programming language known for clean, readable syntax that looks close to plain English. You use it to write step-by-step instructions, work with data, and test ideas quickly without extra boilerplate.";
  }

  if (q.includes("loop") || q.includes("for ") || q.includes("while")) {
    return `A loop repeats a block of code multiple times without you having to rewrite it. In ${language}, a for loop is great when you want to visit each item in a list or array one by one.`;
  }

  if (q.includes("array") || q.includes("list")) {
    return `An array or list stores multiple values in order under a single variable name, starting at index 0. In ${problemTitle}, check how your code accesses each element using its index.`;
  }

  return `Let's look at ${problemTitle} in ${language} around line ${cursorLine}. Try running your current code with the Run button first, then tell me which output differs from the expected test case.`;
}

async function callGeminiFast(
  apiKey: string,
  systemInstruction: string,
  contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }>,
): Promise<string | null> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: {
          maxOutputTokens: 160,
          temperature: 0.3,
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
      signal: AbortSignal.timeout(6_000),
    },
  ).catch(() => null);

  if (!res || !res.ok) return null;
  const data = await res.json().catch(() => null);
  return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
}

async function callCloudflareFast(
  accountId: string,
  apiToken: string,
  systemInstruction: string,
  history: HistoryItem[],
  message: string,
): Promise<string | null> {
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/meta/llama-3.1-8b-instruct-fast`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          { role: "system", content: systemInstruction },
          ...history.slice(-4),
          { role: "user", content: message },
        ],
        max_tokens: 160,
        temperature: 0.3,
      }),
      signal: AbortSignal.timeout(6_000),
    },
  ).catch(() => null);

  if (!res || !res.ok) return null;
  const data = await res.json().catch(() => null);
  return typeof data?.result?.response === "string"
    ? data.result.response.trim()
    : null;
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message) {
    return NextResponse.json({ error: "Message is required." }, { status: 400 });
  }

  const language = typeof body?.language === "string" ? body.language : "Python";
  const problemTitle =
    typeof body?.problemTitle === "string" ? body.problemTitle : "Practice";
  const problemPrompt =
    typeof body?.problemPrompt === "string" ? body.problemPrompt : "";
  const code = typeof body?.code === "string" ? body.code.slice(0, 2000) : "";
  const cursorLine =
    typeof body?.cursorLine === "number" ? body.cursorLine : 1;

  const rawHistory: HistoryItem[] = Array.isArray(body?.history)
    ? body.history
        .filter(
          (item: unknown): item is HistoryItem =>
            typeof item === "object" &&
            item !== null &&
            ((item as HistoryItem).role === "user" ||
              (item as HistoryItem).role === "assistant") &&
            typeof (item as HistoryItem).content === "string",
        )
        .slice(-4)
    : [];

  const systemInstruction = `You are DuckTrace, a patient beginner-first coding tutor for Python, C, Java, and C++.
- If the student asks a basic concept question (like "What's a variable?" or "What is Python?"), explain it simply in 2 short sentences with one tiny ${language} example.
- If they ask about the problem (${problemTitle}: ${problemPrompt}), give one Socratic hint for their ${language} code around line ${cursorLine} without giving away the full answer.
- Keep replies to 2-3 short sentences with no markdown symbols so voice reads cleanly.

Code:
${code}`;

  const geminiKey = (process.env.GEMINI_API_KEY ?? "")
    .replace(/^["']|["']$/g, "")
    .trim();

  if (geminiKey) {
    const contents = [
      ...rawHistory.map((turn) => ({
        role: turn.role === "assistant" ? ("model" as const) : ("user" as const),
        parts: [{ text: turn.content }],
      })),
      { role: "user" as const, parts: [{ text: message }] },
    ];

    const geminiReply = await callGeminiFast(
      geminiKey,
      systemInstruction,
      contents,
    );
    if (geminiReply) {
      return NextResponse.json({ reply: geminiReply, model: "gemini-3.8-flash" });
    }
  }

  const cfAccount = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() ?? "";
  const cfToken =
    process.env.CLOUDFLARE_API_TOKEN?.trim() ||
    process.env.CLOUDFLARE_API_KEY?.trim() ||
    "";

  if (cfAccount && cfToken) {
    const cfReply = await callCloudflareFast(
      cfAccount,
      cfToken,
      systemInstruction,
      rawHistory,
      message,
    );
    if (cfReply) {
      return NextResponse.json({ reply: cfReply, model: "llama-3.1-8b-fast" });
    }
  }

  // Instant zero-latency fallback if network/API is unreachable
  const fallbackReply = instantLocalFallback(
    message,
    language,
    problemTitle,
    cursorLine,
  );
  return NextResponse.json({
    reply: fallbackReply,
    model: "DuckTrace Instant Tutor",
  });
}