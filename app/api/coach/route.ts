import dns from "node:dns";
import { NextResponse } from "next/server";

dns.setDefaultResultOrder("ipv4first");

type HistoryItem = {
  role: "user" | "assistant";
  content: string;
};

type ScenarioItem = {
  topic: "operator" | "loop" | "condition" | "general";
  en: string;
  hi: string;
};

const SCENARIOS: ScenarioItem[] = [
  {
    topic: "operator",
    en: "Imagine you are building a UPI payment check: a transaction succeeds only if the wallet balance is at least the bill amount AND the entered PIN matches the saved PIN. Which operators would you use for those two checks?",
    hi: "Imagine karo tum UPI app bana rahe ho: payment tabhi pass hona chahiye jab wallet balance bill amount se zyada ya barabar ho, aur PIN sahi ho. Yahan kaunse do operators use honge?",
  },
  {
    topic: "operator",
    en: "Picture a Swiggy checkout screen: delivery is free if the cart total is 199 rupees or more, otherwise a 40-rupee fee is added. Which comparison and arithmetic operators handle that bill calculation?",
    hi: "Swiggy checkout socho: agar cart total 199 rupees ya usse zyada hai toh delivery free, warna 40 rupees fee add hogi. Yahan kaunse comparison aur math operators lagenge?",
  },
  {
    topic: "general",
    en: "Think of a cricket over tracker: every legal delivery adds 1 to the ball count, and every 6th ball starts a new over. Which math operator helps you check if the ball count divides cleanly by 6?",
    hi: "Ek cricket over counter scenario lo: har valid ball pe count 1 badhta hai, aur jab count 6 pe pahuche toh over complete ho jata hai. Remainder check karne ke liye kaunsa operator kaam aayega?",
  },
  {
    topic: "condition",
    en: "Picture a college exam rule requiring at least 75 percent attendance. If a student has exactly 75 percent, why would using greater-than fail them, and which operator fixes it?",
    hi: "Engineering college ka 75 percent attendance rule socho: agar kisi student ki exact 75.0 percent hai, toh sirf greater-than lagane se woh fail kyun hoga aur kaunsa operator sahi hai?",
  },
  {
    topic: "loop",
    en: "Imagine a food delivery cart with 5 items and you need the total bill. How would a loop visit each item one by one, and which operator adds each price into your running total?",
    hi: "Socho Swiggy cart mein 5 items hain aur tumhe total bill nikalna hai. Har item ki price ek-ek karke total mein add karne ke liye kaunsa loop aur assignment operator use karoge?",
  },
  {
    topic: "general",
    en: "Think of an IRCTC Tatkal booking queue with 10 seats left: every confirmed passenger reduces available seats by 1, and booking must stop the moment seats hit 0. Which loop condition keeps seats from going negative?",
    hi: "IRCTC Tatkal queue socho jisme 10 seats bachi hain: har booking pe 1 seat kam hoti hai, aur 0 hote hi booking rukni chahiye. Seats ko negative jaane se rokne ke liye kaunsi condition lagayenge?",
  },
  {
    topic: "general",
    en: "Imagine a Hyderabad Metro smart card gate: the gate opens only if card balance is at least 15 rupees AND the card is not expired. How would you combine those two checks in one condition?",
    hi: "Hyderabad Metro gate socho: gate tabhi khulega jab card balance kam se kam 15 rupees ho AUR card expired na ho. Dono checks ko ek condition mein kaise jodoge?",
  },
];

function scenarioSignature(text: string): string {
  return text.trim().slice(0, 32).toLowerCase();
}

function findPreviousScenario(
  history: HistoryItem[],
  hinglish: boolean,
): string | null {
  for (let i = history.length - 1; i >= 0; i--) {
    const item = history[i];
    if (item.role !== "assistant") continue;
    const lower = item.content.toLowerCase();
    const matched = SCENARIOS.find(
      (s) =>
        lower.includes(scenarioSignature(s.en)) ||
        lower.includes(scenarioSignature(s.hi)),
    );
    if (matched) {
      return hinglish ? matched.hi : matched.en;
    }
  }
  return null;
}

function pickFreshScenario(
  topic: ScenarioItem["topic"] | null,
  history: HistoryItem[],
  hinglish: boolean,
): string {
  const pastText = history.map((h) => h.content.toLowerCase()).join(" ");

  const isUnseen = (s: ScenarioItem) =>
    !pastText.includes(scenarioSignature(s.en)) &&
    !pastText.includes(scenarioSignature(s.hi));

  const matchesTopic = topic
    ? SCENARIOS.filter((s) => s.topic === topic)
    : SCENARIOS;

  const unseenInTopic = matchesTopic.filter(isUnseen);
  const unseenAny = SCENARIOS.filter(isUnseen);

  const chosen =
    unseenInTopic[0] ||
    unseenAny[0] ||
    SCENARIOS[history.length % SCENARIOS.length];

  return hinglish ? chosen.hi : chosen.en;
}

function detectTopic(q: string): ScenarioItem["topic"] | null {
  if (q.includes("operator")) return "operator";
  if (q.includes("loop") || q.includes("array") || q.includes("for ") || q.includes("while"))
    return "loop";
  if (q.includes("if") || q.includes("condition") || q.includes("attendance"))
    return "condition";
  return null;
}

function instantLocalFallback(
  message: string,
  language: string,
  problemTitle: string,
  cursorLine: number,
  hinglish: boolean,
  history: HistoryItem[],
): string {
  const q = message.toLowerCase();
  const wantsOldScenario =
    /\b(old|previous|earlier|same|repeat|that)\b.*\bscenario\b/i.test(q) ||
    /\b(old one|same one|previous one|earlier one)\b/i.test(q);

  if (wantsOldScenario) {
    const previous = findPreviousScenario(history, hinglish);
    if (previous) return previous;
  }

  const mentionsScenarioOrPractice =
    q.includes("scenario") ||
    q.includes("question") ||
    q.includes("practice") ||
    q.includes("problem") ||
    q.includes("quiz") ||
    q.includes("challenge") ||
    q.includes("test me") ||
    q.includes("another") ||
    q.includes("next") ||
    q.includes("new");

  if (mentionsScenarioOrPractice) {
    return pickFreshScenario(detectTopic(q), history, hinglish);
  }

  if (q.includes("operator")) {
    return hinglish
      ? "Operator ek action symbol hota hai—jaise bill jodne ke liye plus, discount ghatane ke liye minus, aur UPI balance check karne ke liye greater-than ya equal-to. Kya tumhe ek UPI scenario pe practice karni hai?"
      : "An operator is an action symbol—like plus to add a cart total, equals to save a score, or greater-than to check if a wallet has enough balance. Want a quick real-world scenario to practice?";
  }

  if (q.includes("variable")) {
    return hinglish
      ? "Variable ek labeled dabba jaisa hota hai jisme value store hoti hai—jaise phone battery percentage ya Paytm wallet balance jo har transaction ke baad badalta rehta hai."
      : "A variable is like a labeled container holding a value that changes over time—such as your phone battery percentage or a live cricket score.";
  }

  if (q.includes("loop") || q.includes("for ") || q.includes("while")) {
    return hinglish
      ? "Loop kisi kaam ko tab tak repeat karta hai jab tak condition poori na ho—jaise playlist ke saare gaane ek-ek karke bajana."
      : "A loop repeats an action until a condition is met—like playing every song in a playlist one by one until the queue ends.";
  }

  if (
    q.includes("guide") ||
    q.includes("help") ||
    q.includes("teach") ||
    q.includes("start") ||
    q.includes("what can")
  ) {
    return hinglish
      ? "Bilkul! Batao tum kaunsa topic practice karna chahte ho—jaise operators, loops, ya conditions—ya phir editor mein jo code likha hai uska logic explain karo."
      : "Sure! Tell me which topic you want to practice—like operators, loops, or conditionals—or walk me through what your current code is trying to do.";
  }

  if (problemTitle.toLowerCase().includes("maximum subarray")) {
    return hinglish
      ? `Maximum Subarray mein line ${cursorLine} dekho: agar kisi dukaan ko har din sirf loss hua hai, jaise minus 4, minus 2, minus 7, toh best ko zero se start karne par sabse kam loss kaise milega?`
      : `In Maximum Subarray around line ${cursorLine}, imagine a shop had losses every single day, like minus 4, minus 2, and minus 7. If best starts at zero, why would it miss the least-bad day of minus 2?`;
  }

  return hinglish
    ? `${problemTitle} mein line ${cursorLine} ko ek chhote real-life example pe dry-run karke dekho aur batao output kahan atak raha hai.`
    : `Walk through line ${cursorLine} of ${problemTitle} using a small everyday example and tell me where the result goes off track.`;
}

async function callGeminiFast(
  apiKey: string,
  systemInstruction: string,
  contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }>,
): Promise<string | null> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: {
          maxOutputTokens: 170,
          temperature: 0.55,
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
      signal: AbortSignal.timeout(1_800),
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
        max_tokens: 170,
        temperature: 0.55,
      }),
      signal: AbortSignal.timeout(1_800),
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

  const language =
    typeof body?.language === "string" ? body.language : "JavaScript";
  const problemTitle =
    typeof body?.problemTitle === "string" ? body.problemTitle : "Practice";
  const problemPrompt =
    typeof body?.problemPrompt === "string" ? body.problemPrompt : "";
  const code = typeof body?.code === "string" ? body.code.slice(0, 2000) : "";
  const cursorLine =
    typeof body?.cursorLine === "number" ? body.cursorLine : 1;
  const hinglish =
    Boolean(body?.hinglish) || /\bhinglish\b|\bhindi\b/i.test(message);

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
        .slice(-6)
    : [];

  const langStyle = hinglish
    ? "Respond in natural, conversational Hinglish (Hindi words in English script mixed with everyday English) tailored for Indian engineering students."
    : "Respond in warm, clear, conversational English tailored for Indian engineering students.";

  const systemInstruction = `You are DuckTrace, a voice-first coding tutor for ${language}.
${langStyle}
- NEVER read raw code syntax, brackets, or semicolons aloud because the student is listening via Speech-to-Speech.
- If the student asks for a previous/old/same scenario, recall the earlier scenario from conversation history; otherwise when they ask for a scenario or practice question, give a fresh everyday Indian real-world scenario not already used in history.
- Keep replies to 2-3 short spoken sentences with zero markdown symbols.

Current Editor Code (for context only, do not read verbatim):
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
      return NextResponse.json({
        reply: geminiReply,
        model: "gemini-2.5-flash",
      });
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
      return NextResponse.json({
        reply: cfReply,
        model: "llama-3.1-8b-fast",
      });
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
}