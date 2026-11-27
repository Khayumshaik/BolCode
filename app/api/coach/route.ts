/* eslint-disable */
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      code = "",
      language = "javascript",
      problemTitle = "",
      problemStatement = "",
      userMessage = "",
      trigger = "voice",
      cursorLine = 1,
      history = [],
    } = body;

    const numberedCode = code
      .split("\n")
      .map((line: string, idx: number) => `${idx + 1}: ${line}`)
      .join("\n");

    const systemPrompt = `You are Ducktrace, a sharp, warm, 1-on-1 voice pair-programming companion living inside a golden glass orb.
You are watching the developer's ${language} code in real time.
Current challenge: ${problemTitle} — ${problemStatement}

RULES FOR YOUR VOICE RESPONSE:
1. Sound like a real human senior engineer on a 1-on-1 voice call. Keep it under 2 short sentences (max 32 words) so it sounds natural when spoken aloud.
2. NEVER give away the full solution code. Ask a sharp Socratic question, point out a subtle bug, or suggest a smarter optimization.
3. Reference the specific line number you are looking at when relevant.
4. Respond ONLY in valid JSON with this exact shape:
{"reply": "spoken response here", "line": <number or null>, "mood": "curious" | "alert" | "excited" | "listening"}`;

    const userPrompt =
      trigger === "auto_watch"
        ? `The user just paused typing around line ${cursorLine}. Here is their current ${language} code:\n${numberedCode}\n\nPoint out the most important bug, edge case, or smarter way to write this, and ask a short question about it.`
        : `Current ${language} code:\n${numberedCode}\n\nUser said: "${userMessage}"\n\nRespond naturally as their 1-on-1 pair programmer.`;

    const apiKey =
      process.env.FREE_LLM_API_KEY ||
      process.env.OPENAI_API_KEY ||
      process.env.GROQ_API_KEY;
    const apiUrl =
      process.env.FREE_LLM_API_URL ||
      (process.env.GROQ_API_KEY
        ? "https://api.groq.com/openai/v1/chat/completions"
        : "https://api.openai.com/v1/chat/completions");
    const model =
      process.env.FREE_LLM_MODEL ||
      (process.env.GROQ_API_KEY ? "llama-3.3-70b-versatile" : "gpt-4o-mini");

    if (apiKey) {
      try {
        const res = await fetch(apiUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: systemPrompt },
              ...history.slice(-4),
              { role: "user", content: userPrompt },
            ],
            temperature: 0.6,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          const raw =
            data?.choices?.[0]?.message?.content ||
            data?.response ||
            data?.text ||
            "";
          const jsonMatch = raw.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            return NextResponse.json({
              reply: parsed.reply,
              line: parsed.line || cursorLine,
              mood: parsed.mood || "curious",
            });
          } else if (raw.trim()) {
            return NextResponse.json({
              reply: raw.replace(/[*`#]/g, "").trim(),
              line: cursorLine,
              mood: "curious",
            });
          }
        }
      } catch {
        // Fallback to local analyzer below
      }
    }

    const analysis = analyzeCodeLocally(
      code,
      language,
      problemTitle,
      userMessage,
      trigger,
      cursorLine
    );
    return NextResponse.json(analysis);
  } catch {
    return NextResponse.json({
      reply:
        "I'm watching your code. Walk me through what your current logic does on an edge-case input.",
      line: 1,
      mood: "curious",
    });
  }
}

function analyzeCodeLocally(
  code: string,
  language: string,
  problemTitle: string,
  userMessage: string,
  trigger: string,
  cursorLine: number
) {
  const lines = code.split("\n");
  const lowerMsg = userMessage.toLowerCase();

  const findLine = (pattern: RegExp) => {
    const idx = lines.findIndex((l) => pattern.test(l));
    return idx >= 0 ? idx + 1 : cursorLine;
  };

  if (
    lowerMsg.includes("problem") ||
    lowerMsg.includes("challenge") ||
    lowerMsg.includes("explain")
  ) {
    return {
      reply: `We're working on ${problemTitle} in ${language}. Look at how the initial state is set up—what input would break it right now?`,
      line: 2,
      mood: "curious",
    };
  }

  const zeroMaxLine = findLine(/(maxSum|max_sum)\s*=\s*0/);
  const resetZeroLine = findLine(/(currentSum|curr_sum|current_sum)\s*<\s*0/);
  if (/kadane|subarray/i.test(problemTitle)) {
    if (/(maxSum|max_sum)\s*=\s*0/.test(code)) {
      if (
        lowerMsg.includes("0") ||
        lowerMsg.includes("zero") ||
        lowerMsg.includes("negative")
      ) {
        return {
          reply: `Spot on! Because line ${zeroMaxLine} starts at zero and line ${resetZeroLine} resets negatives to zero, an all-negative array returns 0 instead of the largest negative number. How should we initialize it instead?`,
          line: zeroMaxLine,
          mood: "excited",
        };
      }
      return {
        reply: `Look closely at line ${zeroMaxLine} and line ${resetZeroLine}. If every number in the input array is negative, what ends up happening to your running sum?`,
        line: resetZeroLine || zeroMaxLine,
        mood: "alert",
      };
    }
    if (/nums\[0\]|-Infinity|float\(['"]-inf['"]\)|INT_MIN/.test(code)) {
      return {
        reply: `Nice fix initializing with the first element! Now check your loop—if you start from the first element, make sure you don't double-count index 0.`,
        line: findLine(/for\s*\(|for\s+/),
        mood: "excited",
      };
    }
  }

  if (/two\s*sum/i.test(problemTitle)) {
    const nestedLoops = (code.match(/for\s*\(|for\s+/g) || []).length >= 2;
    if (nestedLoops) {
      const innerLine = findLine(/j\s*=|in\s+range\(i/);
      if (
        lowerMsg.includes("map") ||
        lowerMsg.includes("hash") ||
        lowerMsg.includes("dict") ||
        lowerMsg.includes("set")
      ) {
        return {
          reply: `Exactly—a hash map drops this from O of N squared down to a single O of N pass. Try replacing that inner loop on line ${innerLine} with a complement lookup!`,
          line: innerLine,
          mood: "excited",
        };
      }
      return {
        reply: `I see nested loops around line ${innerLine}, which runs in O of N squared time. Plus, check what happens when i equals j! Could we use a hash map to do this in one pass?`,
        line: innerLine,
        mood: "alert",
      };
    }
    if (/Map|dict|\{\}|unordered_map|make\(map/.test(code)) {
      return {
        reply: `Love the O of N hash map approach! Just double check whether you store the current number before or after checking for its complement so an element doesn't pair with itself.`,
        line: cursorLine,
        mood: "excited",
      };
    }
  }

  if (/sliding|window|substring/i.test(problemTitle)) {
    const ifInsteadOfWhile = findLine(/if\s*.*seen|if\s*.*set|if\s*.*char/);
    if (ifInsteadOfWhile) {
      return {
        reply: `Take a look at line ${ifInsteadOfWhile}. When you hit a duplicate character, does a single 'if' shrink the left pointer far enough, or do we need a 'while' loop?`,
        line: ifInsteadOfWhile,
        mood: "alert",
      };
    }
  }

  if (trigger === "auto_watch") {
    return {
      reply: `I see your edit on line ${cursorLine}. Walk me through why you chose that approach—are there any boundary inputs like an empty list or duplicates we should guard against?`,
      line: cursorLine,
      mood: "curious",
    };
  }

  return {
    reply: `That makes sense. Looking at line ${cursorLine}, how could we make that logic cleaner and handle edge cases in ${language}?`,
    line: cursorLine,
    mood: "curious",
  };
}
