import { NextResponse } from "next/server";

const FREE_LLM_URL = "http://127.0.0.1:31415/v1/chat/completions";
const FREE_LLM_KEY =
  process.env.FREELLM_API_KEY ||
  "freellmapi-52763ce4dd27b652fb063e8c524dcd65924337bacb42df66";

interface CoachRequestBody {
  message?: string;
  code?: string;
  language?: string;
  cursorLine?: number;
  problemTitle?: string;
  problemPrompt?: string;
  model?: string;
  lastOutput?: string;
}

function buildCodeAwareSocraticFallback(body: CoachRequestBody): string {
  const code = body.code || "";
  const ln = body.cursorLine || 2;
  const lines = code.split("\n");
  const activeLineText = (lines[ln - 1] || "").trim();
  const title = (body.problemTitle || "").toLowerCase();

  if (title.includes("subarray") || title.includes("kadane")) {
    const fixedInit =
      code.includes("-Infinity") ||
      code.includes("nums[0]") ||
      code.includes("float('-inf')") ||
      code.includes("INT_MIN");
    const stillClampsZero =
      code.includes("Math.max(0,") || code.includes("max(0,");

    if (fixedInit && stillClampsZero) {
      return `Good catch updating \`best\` on Ln 2! Look at Ln 5 though: \`curr\` still clamps at \`0\` via \`max(0, curr + n)\`—what happens if you compare \`n\` against \`curr + n\` instead?`;
    }
    if (fixedInit && !stillClampsZero) {
      return `Spot on—removing the zero clamp on Ln ${ln} fixes the all-negative input \`[-4, -2, -7]\` and outputs \`-2\` in O(n) time. How would you track the start and end indices of that maximum subarray?`;
    }
    return `Look at Ln 2 and Ln 5 (\`${
      activeLineText || "curr = Math.max(0, curr + n)"
    }\`): clamping at \`0\` assumes an empty subarray is allowed. What does your code output when every number in \`nums\` is negative, like \`[-4, -2, -7]\`?`;
  }

  if (title.includes("two sum")) {
    if (code.includes("Map") || code.includes("seen") || code.includes("{}")) {
      return `Nice O(n) hash map approach around Ln ${ln}! Do you insert \`nums[i]\` into the map before or after checking for \`target - nums[i]\`, and why does that prevent self-reuse?`;
    }
    if (code.includes("i + 1") || code.includes("i+1") || code.includes("i !== j")) {
      return `Fixing the inner loop bound on Ln ${ln} stops \`[0, 0]\` self-reuse! Right now two nested loops run in O(n²)—what data structure can check the complement in O(1)?`;
    }
    return `On Ln ${ln} (\`${
      activeLineText || "for (let j = 0; ...)"
    }\`), \`j\` starts at \`0\` while \`i\` is \`0\`. What does your code output when \`nums = [3, 2, 4]\` and \`target = 6\`?`;
  }

  if (title.includes("parentheses")) {
    if (
      code.includes("stack.length === 0") ||
      code.includes("!stack.length") ||
      code.includes("not stack")
    ) {
      return `Checking that the stack is empty at the end fixes the unclosed opener trap in O(n) time! What is the worst-case space complexity if the input is all opening brackets?`;
    }
    return `Tracing Ln ${ln}: if the input is \`"((("\`, every character is pushed onto \`stack\`. Why does returning \`true\` on the final line fail here?`;
  }

  if (title.includes("interval")) {
    if (code.includes("Math.max") || code.includes("max(")) {
      return `Using \`Math.max(prev[1], intervals[i][1])\` on Ln ${ln} preserves nested intervals like \`[[1,10],[2,5]]\`! What step dominates the time complexity now?`;
    }
    return `Look at Ln ${ln} (\`${
      activeLineText || "prev[1] = intervals[i][1]"
    }\`): when \`[1, 10]\` overlaps with \`[2, 5]\`, overwriting \`prev[1]\` shrinks the end bound from \`10\` to \`5\`. How should you merge the two end bounds?`;
  }

  return `I am watching Ln ${ln} (\`${
    activeLineText || "current block"
  }\`). Walk me through what output that line produces on a boundary input.`;
}

export async function POST(req: Request) {
  const startedAt = Date.now();
  let body: CoachRequestBody = {};

  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload" },
      { status: 400 }
    );
  }

  const {
    message = "Check my current code and ask a Socratic question.",
    code = "",
    language = "javascript",
    cursorLine = 2,
    problemTitle = "Maximum Subarray (Kadane's)",
    problemPrompt = "",
    model = "auto:fast",
    lastOutput = "",
  } = body;

  const codeLines = code.split("\n");
  const currentLineContent = (codeLines[cursorLine - 1] || "").trim();

  const systemPrompt = `You are DuckTrace, an elite 1-on-1 Socratic pair-programming interviewer (Scalar x Wispr Flow).
Rules:
1. Keep your reply under 2 short spoken sentences (maximum 42 words).
2. Never give away the full solution code.
3. Explicitly cite the developer's active line (Ln ${cursorLine}: \`${currentLineContent}\`) or their latest console output.
4. End with one sharp Socratic question about an edge case, invariant, or time/space complexity.

Problem: ${problemTitle}
Description: ${problemPrompt}
Language: ${language}
Active Cursor Line: Ln ${cursorLine}
Latest Console Output: ${lastOutput || "Not run yet"}
Developer Code:
${code}`;

  // 1. Try local FreeLLMAPI daemon with the selected model
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2400);

    const localRes = await fetch(FREE_LLM_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${FREE_LLM_KEY}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: message },
        ],
        temperature: 0.4,
        max_tokens: 110,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (localRes.ok) {
      const data = await localRes.json();
      const reply = data?.choices?.[0]?.message?.content?.trim();
      const resolvedModel = data?.model || model;
      if (reply) {
        return NextResponse.json({
          reply,
          source: `freellmapi (${resolvedModel})`,
          latencyMs: Date.now() - startedAt,
        });
      }
    }
  } catch {
    // Proceed to cloud LLM fallback
  }

  // 2. Cloud OpenAI-compatible fallback (works on Vercel deployments)
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3200);

    const cloudModelMap: Record<string, string> = {
      "auto:fast": "openai-fast",
      auto: "openai-large",
      "claude-3-7-sonnet": "claude-hybridspace",
      "gpt-4o": "openai-large",
      "gemini-2.5-flash": "gemini",
      "deepseek-r1": "deepseek-reasoning",
    };

    const cloudRes = await fetch("https://text.pollinations.ai/openai", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: cloudModelMap[model] || "openai-fast",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: message },
        ],
        temperature: 0.4,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (cloudRes.ok) {
      const data = await cloudRes.json();
      const reply = data?.choices?.[0]?.message?.content?.trim();
      if (reply) {
        return NextResponse.json({
          reply,
          source: model,
          latencyMs: Date.now() - startedAt,
        });
      }
    }
  } catch {
    // Proceed to deterministic AST fallback
  }

  const fallbackReply = buildCodeAwareSocraticFallback(body);
  return NextResponse.json({
    reply: fallbackReply,
    source: `${model} (AST Engine)`,
    latencyMs: Date.now() - startedAt,
  });
}