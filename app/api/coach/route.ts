import { NextResponse } from "next/server";

type HistoryTurn = {
  role: "user" | "assistant";
  content: string;
};

type CoachRequest = {
  message?: string;
  language?: string;
  problemTitle?: string;
  cursorLine?: number;
  hinglish?: boolean;
  history?: HistoryTurn[];
};

const FREE_MODELS = [
  "gemini-3.8-flash",
  "gemini-4-hydrogen",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemma-4-31b-it",
] as const;

async function callGeminiModel(
  apiKey: string,
  modelId: string,
  systemInstruction: string,
  contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }>,
): Promise<string | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  const isGemma = modelId.startsWith("gemma-");
  const normalizedContents = isGemma
    ? [
        {
          role: "user" as const,
          parts: [
            {
              text: `[Coach Instructions]\n${systemInstruction}\n\n[Student Question]\n${contents[0]?.parts?.[0]?.text ?? ""}`,
            },
          ],
        },
        ...contents.slice(1),
      ]
    : contents;

  const payload: Record<string, unknown> = {
    contents: normalizedContents,
    generationConfig: {
      temperature: 0.5,
      maxOutputTokens: 220,
    },
  };

  if (!isGemma) {
    payload.systemInstruction = { parts: [{ text: systemInstruction }] };
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify(payload),
      },
    );

    if (!res.ok) return null;
    const data = await res.json();
    const text =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text ?? "")
        .join("")
        .trim() ?? "";

    return text || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function instantLocalFallback(
  message: string,
  language: string,
  problemTitle: string,
  cursorLine: number,
  hinglish: boolean,
  history: HistoryTurn[],
): string {
  const q = message.toLowerCase().trim();

  if (q.includes("function")) {
    return hinglish
      ? "Function ek reusable code block hota hai jo inputs (parameters) leta hai, logic run karta hai, aur value return karta hai—jaise `checkBalance(500, 350)` balance aur amount lekar `true` return karta hai. Khud ek chhota function try karoge?"
      : "A function is a reusable block of code that takes inputs, runs logic, and returns a result—just like `checkBalance(500, 350)` takes balance and amount and returns `true`. Want to try writing a small function?";
  }

  if (q.includes("data type") || q.includes("datatype") || /\btypes?\b/.test(q)) {
    const isValueCheck =
      /\bis\b.*\b(data type|datatype|number|string|boolean|float|int)\b/.test(q) ||
      /\b(a|an)\s+(number|string|boolean|float|int)\b/.test(q);

    if (isValueCheck && /\b\d+\b/.test(q)) {
      return hinglish
        ? "Haan! 8 ek number (integer) data type hai. Agar quotes mein '8' likhoge toh woh string ban jayega. Number aur string mein kya farak hota hai?"
        : "Yes! 8 is a number (integer) data type. Wrapped in quotes as '8', it becomes a string instead. What happens if you add '8' + 2?";
    }

    return hinglish
      ? "Data type batata hai ki value kis tarah ki hai—jaise number (500), string ('Hyderabad'), ya boolean (true/false). Kaunse data type ka example test karna chahoge?"
      : "A data type tells the program what kind of value it holds—like a number (500), a string of text ('Hyderabad'), or a boolean (true or false). Which one should we test?";
  }

  if (q.includes("variable") || q.includes("let ") || q.includes("const ")) {
    return hinglish
      ? "Variable ek labeled box jaisa hota hai jo memory mein value store karta hai—jaise `const balance = 500`. `const` aur `let` mein kab kaunsa use karna chahiye?"
      : "A variable is a labeled container in memory that holds a value—like `const balance = 500`. When would you pick `let` instead of `const`?";
  }

  if (q.includes("operator") || q.includes(">=") || q.includes("===")) {
    return hinglish
      ? "Scenario: Ek UPI wallet mein ₹500 hain aur ₹500 ka payment karna hai. Agar `balance > amount` use karein vs `balance >= amount`, toh dono cases mein kya output aayega?"
      : "Scenario: A UPI wallet has ₹500 and you pay ₹500. If you check `balance > amount` instead of `balance >= amount`, what happens on that exact boundary?";
  }

  if (q.includes("loop") || q.includes("for ") || q.includes("while ")) {
    return hinglish
      ? "Scenario: Tumhe 1 se 5 tak numbers print karne hain, par `i < 5` likhne par 5 miss ho jaata hai. Off-by-one bug fix karne ke liye condition kya honi chahiye?"
      : "Scenario: You want to print numbers 1 through 5, but writing `i < 5` stops at 4. How would you adjust the loop condition to include 5?";
  }

  if (q.includes("array") || q.includes("list")) {
    return hinglish
      ? "Array ek ordered list hoti hai jisme index 0 se start hota hai—jaise `marks[0]` pehla element deta hai. Agar array mein 4 items hain toh last item ka index kya hoga?"
      : "An array is an ordered list where indexing starts at 0—so `items[0]` is the first element. If an array has 4 items, what index gives the last one?";
  }

  const lastAssistant = [...history].reverse().find((t) => t.role === "assistant")?.content ?? "";
  if (lastAssistant.includes(`line ${cursorLine}`)) {
    return hinglish
      ? `Chalo step-by-step trace karte hain: ${language} mein input values ke saath pehle step ka output kya aayega?`
      : `Let's trace it step by step: with sample input values in ${language}, what value does the first expression evaluate to?`;
  }

  return hinglish
    ? `Achha sawal hai! ${language} mein line ${cursorLine} ke around tumhare hisaab se code ko kya return karna chahiye, aur actual output kya aa raha hai?`
    : `Good question! Around line ${cursorLine} in ${language}, what do you expect the code to return versus what it actually outputs?`;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as CoachRequest;
    const message = (body.message ?? "").trim();

    if (!message) {
      return NextResponse.json(
        { error: "Message is required." },
        { status: 400 },
      );
    }

    const language = (body.language ?? "javascript").trim();
    const problemTitle = (body.problemTitle ?? "Live Voice Scratchpad").trim();
    const cursorLine = Number.isFinite(body.cursorLine)
      ? Number(body.cursorLine)
      : 1;
    const hinglish = Boolean(body.hinglish);
    const rawHistory = Array.isArray(body.history)
      ? body.history.slice(-8)
      : [];

    const systemInstruction = [
      "You are DuckTrace, a warm, voice-first Socratic pair-programming coach for Indian engineering students.",
      "Keep replies concise (2 to 3 short spoken sentences max) so they sound natural when read aloud.",
      "Never dump full copy-paste solutions; guide the student with a concrete everyday analogy or a targeted debugging question.",
      `Current language: ${language}. Workspace: ${problemTitle}. Active line: ${cursorLine}.`,
      hinglish
        ? "Respond in natural conversational Hinglish (Hindi + English mix written in Latin script)."
        : "Respond in clear, encouraging English.",
    ].join(" ");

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

      for (const modelId of FREE_MODELS) {
        const reply = await callGeminiModel(
          geminiKey,
          modelId,
          systemInstruction,
          contents,
        );
        if (reply) {
          return NextResponse.json({ reply, model: modelId });
        }
      }
    }

    const fallbackReply = instantLocalFallback(
      message,
      language,
      problemTitle,
      cursorLine,
      hinglish,
      rawHistory,
    );

    return NextResponse.json({
      reply: fallbackReply,
      model: "DuckTrace Instant Tutor",
    });
  } catch {
    return NextResponse.json(
      {
        reply:
          "Let's take it one line at a time—what input are you passing in, and what output did you expect?",
        model: "DuckTrace Instant Tutor",
      },
      { status: 200 },
    );
  }
}